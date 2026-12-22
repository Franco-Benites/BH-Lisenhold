CREATE TABLE unit_accounts (
    account_id uuid PRIMARY KEY,
    unit_id uuid NOT NULL UNIQUE REFERENCES rental_units (id),
    -- Classify Unicode whitespace consistently without changing username uniqueness.
    username text NOT NULL UNIQUE CHECK (username COLLATE pg_catalog.pg_c_utf8 ~ '[^[:space:]]'),
    credential_version bigint NOT NULL DEFAULT 0 CHECK (credential_version >= 0),
    created_at timestamptz NOT NULL,
    -- Version zero has no credential to reference.
    assigned_version bigint GENERATED ALWAYS AS (nullif(credential_version, 0)) STORED,
    UNIQUE (account_id, credential_version)
);

-- The verifier encodes Argon2id parameters, salt and digest. Only the current
-- row holds the encrypted envelope (key version, nonce, ciphertext and tag).
CREATE TABLE unit_credentials (
    account_id uuid PRIMARY KEY,
    version bigint NOT NULL CHECK (version > 0),
    password_verifier text NOT NULL CHECK (password_verifier COLLATE pg_catalog.pg_c_utf8 ~ '[^[:space:]]'),
    encrypted_password bytea NOT NULL CHECK (octet_length(encrypted_password) > 0),
    assigned_at timestamptz NOT NULL CHECK (isfinite(assigned_at)),
    UNIQUE (account_id, version),
    FOREIGN KEY (account_id, version) REFERENCES unit_accounts (account_id, credential_version)
        DEFERRABLE INITIALLY DEFERRED
);

-- Both write orders are valid, but a positive version must have a matching row at commit.
ALTER TABLE unit_accounts ADD CONSTRAINT account_requires_current_credential
    FOREIGN KEY (account_id, assigned_version) REFERENCES unit_credentials (account_id, version)
    DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE retired_unit_verifiers (
    account_id uuid NOT NULL REFERENCES unit_accounts (account_id),
    version bigint NOT NULL CHECK (version > 0),
    password_verifier text NOT NULL CHECK (password_verifier COLLATE pg_catalog.pg_c_utf8 ~ '[^[:space:]]'),
    PRIMARY KEY (account_id, version)
);

CREATE FUNCTION reject_unit_identity_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Invalid change to %', TG_TABLE_NAME USING ERRCODE = '23514';
END;
$$;

-- Provision without a password or with the first credential, never a gap.
CREATE TRIGGER require_initial_unit_version BEFORE INSERT ON unit_accounts
    FOR EACH ROW WHEN (NEW.credential_version > 1)
    EXECUTE FUNCTION reject_unit_identity_change();

CREATE TRIGGER preserve_unit_account BEFORE UPDATE ON unit_accounts
    FOR EACH ROW WHEN (
        OLD.account_id IS DISTINCT FROM NEW.account_id OR
        OLD.unit_id IS DISTINCT FROM NEW.unit_id OR
        OLD.username IS DISTINCT FROM NEW.username OR
        NEW.credential_version < OLD.credential_version OR
        NEW.credential_version - OLD.credential_version > 1
    ) EXECUTE FUNCTION reject_unit_identity_change();

CREATE TRIGGER preserve_unit_registration BEFORE DELETE ON unit_accounts
    FOR EACH ROW EXECUTE FUNCTION reject_unit_identity_change();

CREATE TRIGGER require_new_credential_version BEFORE UPDATE ON unit_credentials
    FOR EACH ROW WHEN (OLD.account_id IS DISTINCT FROM NEW.account_id OR NEW.version <= OLD.version)
    EXECUTE FUNCTION reject_unit_identity_change();

CREATE TRIGGER preserve_retired_verifiers BEFORE UPDATE OR DELETE ON retired_unit_verifiers
    FOR EACH ROW EXECUTE FUNCTION reject_unit_identity_change();

CREATE TRIGGER prevent_history_truncation BEFORE TRUNCATE ON retired_unit_verifiers
    FOR EACH STATEMENT EXECUTE FUNCTION reject_unit_identity_change();

-- Check the final state, not the caller's ordering of archive and replacement.
-- Resolve both tables in the triggering schema even if the caller changes search_path.
CREATE FUNCTION check_unit_retirement() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE
    valid boolean;
BEGIN
    IF TG_TABLE_NAME = 'unit_accounts' THEN
        -- Two increments before commit could otherwise skip an assignment
        -- and leave an unused version available for a fabricated verifier.
        IF TG_OP = 'UPDATE' AND NEW.credential_version = OLD.credential_version THEN
            RETURN NULL;
        END IF;
        EXECUTE format('SELECT EXISTS (SELECT FROM %I.unit_credentials
            WHERE account_id = $1 AND version = $2)', TG_TABLE_SCHEMA)
            INTO valid USING NEW.account_id, NEW.credential_version;
        IF NOT valid THEN
            RAISE EXCEPTION 'Missing credential for assigned version' USING ERRCODE = '23503';
        END IF;
    ELSIF TG_OP = 'INSERT' THEN
        EXECUTE format('SELECT EXISTS (SELECT FROM %I.unit_accounts
            WHERE account_id = $1 AND credential_version > $2)', TG_TABLE_SCHEMA)
            INTO valid USING NEW.account_id, NEW.version;
        IF NOT valid THEN
            RAISE EXCEPTION 'Only past credential versions may be retired' USING ERRCODE = '23514';
        END IF;
    ELSE
        EXECUTE format('SELECT EXISTS (SELECT FROM %I.retired_unit_verifiers
            WHERE account_id = $1 AND version = $2 AND password_verifier = $3)', TG_TABLE_SCHEMA)
            INTO valid USING OLD.account_id, OLD.version, OLD.password_verifier;
        IF NOT valid THEN
            RAISE EXCEPTION 'Missing outgoing unit verifier' USING ERRCODE = '23503';
        END IF;
        -- Only the direct successor can prove this replacement, even after
        -- DELETE and INSERT or an early flush of the account checks.
        EXECUTE format('SELECT EXISTS (SELECT FROM %I.unit_credentials
            WHERE account_id = $1 AND version - 1 = $2 AND password_verifier <> $3
                AND encrypted_password <> $4 AND assigned_at > $5)', TG_TABLE_SCHEMA)
            INTO valid USING OLD.account_id, OLD.version, OLD.password_verifier,
                OLD.encrypted_password, OLD.assigned_at;
        IF NOT valid THEN
            RAISE EXCEPTION 'Incomplete credential replacement' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NULL;
END;
$$;

-- The deferred foreign keys validate only the final row pair. Each positive
-- version must itself reach that boundary before it can be retired.
CREATE CONSTRAINT TRIGGER require_assigned_unit_version AFTER INSERT OR UPDATE OF credential_version ON unit_accounts
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.credential_version > 0)
    EXECUTE FUNCTION check_unit_retirement();

CREATE CONSTRAINT TRIGGER require_retired_version AFTER INSERT ON retired_unit_verifiers
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_unit_retirement();

CREATE CONSTRAINT TRIGGER require_outgoing_verifier AFTER UPDATE OR DELETE ON unit_credentials
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_unit_retirement();
