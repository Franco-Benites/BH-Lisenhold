-- Attempts are short lived and confer no access. Both forms share one
-- reservation namespace. T036 releases digests after the provider window.
CREATE TABLE sign_in_attempts (
    attempt_id uuid PRIMARY KEY,
    pre_authentication_binding bytea NOT NULL CHECK (octet_length(pre_authentication_binding) > 0),
    role text NOT NULL CHECK (role IN ('admin', 'unit')),
    subject uuid,
    generation bigint CHECK (generation > 0),
    expected_widget_action text NOT NULL CHECK (expected_widget_action = role || '_sign_in'),
    token_digest bytea UNIQUE CHECK (octet_length(token_digest) > 0),
    token_reserved_at timestamptz CHECK (isfinite(token_reserved_at)),
    reserved_until timestamptz,
    -- Keep the nanoseconds below PostgreSQL's microsecond resolution.
    verified_at timestamptz CHECK (isfinite(verified_at)),
    verified_at_subus_ns smallint NOT NULL DEFAULT 0 CHECK (verified_at_subus_ns BETWEEN 0 AND 999),
    state text NOT NULL CHECK (state IN ('pending', 'verified', 'challenge', 'success', 'denied', 'unavailable', 'expired')),
    created_at timestamptz NOT NULL CHECK (isfinite(created_at)),
    created_at_subus_ns smallint NOT NULL DEFAULT 0 CHECK (created_at_subus_ns BETWEEN 0 AND 999),
    expires_at timestamptz NOT NULL CHECK (isfinite(expires_at)),
    expires_at_subus_ns smallint NOT NULL DEFAULT 0 CHECK (expires_at_subus_ns BETWEEN 0 AND 999),
    CHECK ((expires_at, expires_at_subus_ns) > (created_at, created_at_subus_ns)),
    CHECK (verified_at IS NOT NULL OR verified_at_subus_ns = 0),
    CHECK ((verified_at, verified_at_subus_ns) >= (created_at, created_at_subus_ns)),
    CHECK (state <> 'pending' OR verified_at IS NULL),
    CHECK (state <> 'challenge' OR (role = 'admin' AND subject IS NOT NULL AND generation IS NOT NULL)),
    CHECK (state <> 'challenge' OR verified_at IS NULL OR
        (expires_at, expires_at_subus_ns) <= (verified_at + interval '5 minutes', verified_at_subus_ns)),
    CHECK ((token_digest IS NULL) = (reserved_until IS NULL)),
    CHECK (token_digest IS NULL OR token_reserved_at IS NOT NULL)
);
CREATE INDEX attempt_expiry ON sign_in_attempts (expires_at);
CREATE INDEX reservation_expiry ON sign_in_attempts (reserved_until) WHERE token_digest IS NOT NULL;

-- Admission can follow creation. Keep the replay window independent of the
-- attempt state and of the later factor challenge deadline. Preserve
-- token_reserved_at after an expired digest is released so a still-live
-- verified or challenge attempt retains proof of prior widget admission.
CREATE FUNCTION guard_widget_reservation() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
    IF TG_OP <> 'INSERT' AND OLD.token_digest IS NOT NULL THEN
        IF TG_OP = 'UPDATE' AND NEW.token_digest IS NOT DISTINCT FROM OLD.token_digest THEN
            NEW.reserved_until := OLD.reserved_until;
            NEW.token_reserved_at := OLD.token_reserved_at;
            RETURN NEW;
        END IF;
        IF OLD.reserved_until > clock_timestamp() THEN
            RAISE EXCEPTION 'Widget digest is still reserved' USING ERRCODE = '23514';
        END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    IF NEW.token_digest IS NOT NULL THEN
        NEW.reserved_until := clock_timestamp() + interval '5 minutes';
        NEW.token_reserved_at := clock_timestamp();
    ELSE
        NEW.reserved_until := NULL;
        IF TG_OP = 'UPDATE' THEN
            NEW.token_reserved_at := OLD.token_reserved_at;
        ELSE
            NEW.token_reserved_at := NULL;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER reserve_widget_digest BEFORE INSERT OR UPDATE OR DELETE ON sign_in_attempts
    FOR EACH ROW EXECUTE FUNCTION guard_widget_reservation();
CREATE TRIGGER prevent_reservation_truncation BEFORE TRUNCATE ON sign_in_attempts
    FOR EACH STATEMENT EXECUTE FUNCTION reject_unit_identity_change();

-- Keep historical references stable while requiring current credentials and
-- a linked device for every unrevoked unit session at commit.
ALTER TABLE device_links ADD UNIQUE (device_link_id, active_stay_id);
ALTER TABLE stays ADD UNIQUE (stay_id, start_version);

CREATE TABLE sessions (
    session_id uuid PRIMARY KEY,
    token_digest bytea NOT NULL UNIQUE CHECK (octet_length(token_digest) > 0),
    csrf_binding bytea NOT NULL CHECK (octet_length(csrf_binding) > 0),
    role text NOT NULL CHECK (role IN ('admin', 'unit')),
    admin_id uuid REFERENCES administrators (admin_id),
    account_id uuid,
    stay_id uuid,
    credential_version bigint CHECK (credential_version > 0),
    device_link_id uuid,
    issued_at timestamptz NOT NULL CHECK (isfinite(issued_at)),
    last_action_at timestamptz CHECK (isfinite(last_action_at) AND last_action_at >= issued_at),
    revoked_at timestamptz CHECK (isfinite(revoked_at) AND revoked_at >= issued_at),
    revocation_reason text CHECK (revocation_reason COLLATE pg_catalog.pg_c_utf8 ~ '[^[:space:]]'),
    CHECK ((revoked_at IS NULL) = (revocation_reason IS NULL)),
    CHECK (revoked_at >= last_action_at),
    CHECK (
        (role = 'admin' AND admin_id IS NOT NULL AND last_action_at IS NOT NULL
            AND account_id IS NULL AND stay_id IS NULL AND device_link_id IS NULL AND credential_version IS NULL)
        OR
        (role = 'unit' AND admin_id IS NULL AND last_action_at IS NULL
            AND account_id IS NOT NULL AND stay_id IS NOT NULL AND device_link_id IS NOT NULL AND credential_version IS NOT NULL)
    ),
    UNIQUE (session_id, admin_id, issued_at),
    FOREIGN KEY (account_id, stay_id, device_link_id) REFERENCES device_links (account_id, stay_id, device_link_id),
    FOREIGN KEY (stay_id, credential_version) REFERENCES stays (stay_id, start_version),
    live_stay_id uuid GENERATED ALWAYS AS (CASE WHEN revoked_at IS NULL THEN stay_id END) STORED,
    FOREIGN KEY (device_link_id, live_stay_id) REFERENCES device_links (device_link_id, active_stay_id)
        DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX live_device_sessions ON sessions (account_id, stay_id, device_link_id)
    WHERE role = 'unit' AND revoked_at IS NULL;

-- Cookie renewal extends browser storage only. New token or CSRF bindings
-- require a new session. Activity and revocation remain mutable until sign-out.
CREATE TRIGGER preserve_session BEFORE UPDATE ON sessions
    FOR EACH ROW WHEN (
        OLD.revoked_at IS NOT NULL OR NEW.last_action_at < OLD.last_action_at OR
        OLD.token_digest IS DISTINCT FROM NEW.token_digest OR
        OLD.csrf_binding IS DISTINCT FROM NEW.csrf_binding OR
        ROW(OLD.session_id, OLD.role, OLD.admin_id, OLD.account_id, OLD.stay_id, OLD.device_link_id,
            OLD.credential_version, OLD.issued_at) IS DISTINCT FROM
        ROW(NEW.session_id, NEW.role, NEW.admin_id, NEW.account_id, NEW.stay_id, NEW.device_link_id,
            NEW.credential_version, NEW.issued_at)
    ) EXECUTE FUNCTION reject_unit_identity_change();

-- A fresh owner sign-in issues at most one proof. Its original session and
-- factor generation remain identifiable even after sign-out or rotation.
CREATE TABLE replacement_authorizations (
    proof_digest bytea PRIMARY KEY CHECK (octet_length(proof_digest) > 0),
    admin_id uuid NOT NULL,
    session_id uuid NOT NULL UNIQUE,
    generation bigint NOT NULL CHECK (generation > 0),
    issued_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at = issued_at + interval '5 minutes'),
    used_at timestamptz CHECK (used_at >= issued_at AND used_at < expires_at),
    FOREIGN KEY (session_id, admin_id, issued_at) REFERENCES sessions (session_id, admin_id, issued_at)
);
CREATE INDEX replacement_expiry ON replacement_authorizations (expires_at);

CREATE FUNCTION check_replacement_proof() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE
    eligible boolean;
BEGIN
    -- Keep the session's unique slot occupied even after consumption.
    IF TG_OP = 'DELETE' THEN
        IF OLD.expires_at > clock_timestamp() THEN
            RAISE EXCEPTION 'Replacement authorization is still reserved' USING ERRCODE = '23514';
        END IF;
        RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' AND (OLD.used_at IS NOT NULL OR NEW.used_at IS NULL OR
        ROW(OLD.proof_digest, OLD.admin_id, OLD.session_id, OLD.generation, OLD.issued_at, OLD.expires_at)
        IS DISTINCT FROM
        ROW(NEW.proof_digest, NEW.admin_id, NEW.session_id, NEW.generation, NEW.issued_at, NEW.expires_at)) THEN
        RAISE EXCEPTION 'Invalid proof transition' USING ERRCODE = '23514';
    END IF;
    EXECUTE format('SELECT true FROM %1$I.administrators a JOIN %1$I.sessions s USING (admin_id)
        WHERE a.admin_id = $1 AND a.active_generation = $2 AND s.session_id = $3
            AND s.revoked_at IS NULL FOR SHARE OF a, s', TG_TABLE_SCHEMA)
        INTO eligible USING NEW.admin_id, NEW.generation, NEW.session_id;
    IF eligible IS NOT TRUE OR clock_timestamp() >= NEW.expires_at THEN
        RAISE EXCEPTION 'Stale replacement authorization' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER validate_replacement_proof BEFORE INSERT OR UPDATE OR DELETE ON replacement_authorizations
    FOR EACH ROW EXECUTE FUNCTION check_replacement_proof();
CREATE TRIGGER prevent_proof_truncation BEFORE TRUNCATE ON replacement_authorizations
    FOR EACH STATEMENT EXECUTE FUNCTION reject_unit_identity_change();

-- An attempt may expire or be throttled before verification. Its event
-- retains the opaque attempt ID independently of temporary attempt rows.
CREATE TABLE unit_sign_in_events (
    event_id uuid PRIMARY KEY,
    attempt_id uuid NOT NULL UNIQUE,
    account_id uuid NOT NULL REFERENCES unit_accounts (account_id),
    stay_id uuid,
    occurred_at timestamptz NOT NULL CHECK (isfinite(occurred_at)),
    source_ip inet NOT NULL CHECK (masklen(source_ip) = CASE family(source_ip) WHEN 4 THEN 32 ELSE 128 END),
    outcome text NOT NULL CHECK (outcome IN ('success', 'denied', 'vacant', 'verification_failed',
        'verification_unavailable', 'overloaded', 'throttled')),
    CHECK (outcome <> 'success' OR stay_id IS NOT NULL),
    CHECK (outcome <> 'vacant' OR stay_id IS NULL),
    FOREIGN KEY (account_id, stay_id) REFERENCES stays (account_id, stay_id)
);
CREATE INDEX unit_event_order ON unit_sign_in_events (account_id, occurred_at DESC, event_id DESC);
CREATE INDEX stay_event_order ON unit_sign_in_events (account_id, stay_id, occurred_at DESC, event_id DESC);
CREATE TRIGGER preserve_unit_events BEFORE UPDATE OR DELETE ON unit_sign_in_events
    FOR EACH ROW EXECUTE FUNCTION reject_unit_identity_change();
CREATE TRIGGER prevent_event_truncation BEFORE TRUNCATE ON unit_sign_in_events
    FOR EACH STATEMENT EXECUTE FUNCTION reject_unit_identity_change();

-- Independent samples preserve simultaneous admissions. T036 serializes
-- each key and computes rolling windows using the configured limits.
CREATE TABLE ip_admissions (
    admission_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_ip inet NOT NULL CHECK (masklen(source_ip) = CASE family(source_ip) WHEN 4 THEN 32 ELSE 128 END),
    admitted_at timestamptz NOT NULL CHECK (isfinite(admitted_at)),
    expires_at timestamptz NOT NULL CHECK (isfinite(expires_at) AND expires_at > admitted_at)
);
CREATE INDEX ip_window ON ip_admissions (source_ip, expires_at);
CREATE INDEX ip_expiry ON ip_admissions (expires_at);

-- Opaque keys also cover unknown identifiers. Both factor methods use
-- the same stage and therefore share one penalty.
CREATE TABLE account_limit_samples (
    sample_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject_digest bytea NOT NULL CHECK (octet_length(subject_digest) > 0),
    stage text NOT NULL CHECK (stage IN ('password', 'factor')),
    state text NOT NULL CHECK (state IN ('in_flight', 'failed')),
    recorded_at timestamptz NOT NULL CHECK (isfinite(recorded_at)),
    expires_at timestamptz NOT NULL CHECK (isfinite(expires_at) AND expires_at > recorded_at)
);
CREATE INDEX account_window ON account_limit_samples (subject_digest, stage, expires_at);
CREATE INDEX sample_expiry ON account_limit_samples (expires_at);

CREATE TABLE account_blocks (
    subject_digest bytea NOT NULL CHECK (octet_length(subject_digest) > 0),
    stage text NOT NULL CHECK (stage IN ('password', 'factor')),
    blocked_until timestamptz NOT NULL CHECK (isfinite(blocked_until)),
    PRIMARY KEY (subject_digest, stage)
);
CREATE INDEX block_expiry ON account_blocks (blocked_until);
