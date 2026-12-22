-- Occupancy dates use the portfolio calendar (America/Lima). Confirmation
-- instants are independent of the dates selected by the owner.
CREATE TABLE stays (
    stay_id uuid PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES unit_accounts (account_id),
    start_version bigint NOT NULL CHECK (start_version > 0),
    occupant_name text NOT NULL CHECK (
        occupant_name <> '' AND occupant_name COLLATE pg_catalog.pg_c_utf8 !~ '^[[:space:]]|[[:space:]]$'
    ),
    move_in_date date NOT NULL CHECK (isfinite(move_in_date)),
    move_out_date date CHECK (isfinite(move_out_date) AND move_out_date >= move_in_date),
    started_at timestamptz NOT NULL CHECK (isfinite(started_at)),
    closed_at timestamptz CHECK (isfinite(closed_at) AND closed_at >= started_at),
    CHECK ((move_out_date IS NULL) = (closed_at IS NULL)),
    UNIQUE (account_id, start_version),
    UNIQUE (account_id, stay_id),

    -- A stay uses its original credential until closure. The two references
    -- switch together at commit, regardless of the order of writes.
    current_version bigint GENERATED ALWAYS AS (CASE WHEN closed_at IS NULL THEN start_version END) STORED,
    retired_version bigint GENERATED ALWAYS AS (CASE WHEN closed_at IS NOT NULL THEN start_version END) STORED,
    FOREIGN KEY (account_id, current_version) REFERENCES unit_accounts (account_id, credential_version)
        DEFERRABLE INITIALLY DEFERRED,
    FOREIGN KEY (account_id, retired_version) REFERENCES retired_unit_verifiers (account_id, version)
        DEFERRABLE INITIALLY DEFERRED,

    -- A foreign key cannot target a partial index. Only active devices use this key.
    open_stay_id uuid GENERATED ALWAYS AS (CASE WHEN closed_at IS NULL THEN stay_id END) STORED UNIQUE
);

CREATE UNIQUE INDEX one_open_stay_per_account ON stays (account_id) WHERE closed_at IS NULL;

-- Only the first closure may change a stay. Preserve the identity and
-- arrival details used by historical records, including same-day handovers.
CREATE TRIGGER preserve_stay BEFORE UPDATE ON stays
    FOR EACH ROW WHEN (
        OLD.closed_at IS NOT NULL OR
        OLD.stay_id IS DISTINCT FROM NEW.stay_id OR
        OLD.account_id IS DISTINCT FROM NEW.account_id OR
        OLD.start_version IS DISTINCT FROM NEW.start_version OR
        OLD.occupant_name IS DISTINCT FROM NEW.occupant_name OR
        OLD.move_in_date IS DISTINCT FROM NEW.move_in_date OR
        OLD.started_at IS DISTINCT FROM NEW.started_at
    ) EXECUTE FUNCTION reject_unit_identity_change();

CREATE TRIGGER retain_stays BEFORE DELETE ON stays
    FOR EACH ROW EXECUTE FUNCTION reject_unit_identity_change();

CREATE TABLE device_links (
    device_link_id uuid PRIMARY KEY,
    account_id uuid NOT NULL,
    stay_id uuid NOT NULL,
    client_handle_digest bytea NOT NULL CHECK (octet_length(client_handle_digest) > 0),
    display_label text NOT NULL CHECK (display_label COLLATE pg_catalog.pg_c_utf8 ~ '[^[:space:]]'),
    linked_at timestamptz NOT NULL CHECK (isfinite(linked_at)),
    unlinked_at timestamptz CHECK (isfinite(unlinked_at) AND unlinked_at >= linked_at),
    FOREIGN KEY (account_id, stay_id) REFERENCES stays (account_id, stay_id),
    UNIQUE (account_id, stay_id, device_link_id),

    -- Unlinking and closing may happen in either order within the transaction.
    active_stay_id uuid GENERATED ALWAYS AS (CASE WHEN unlinked_at IS NULL THEN stay_id END) STORED,
    FOREIGN KEY (active_stay_id) REFERENCES stays (open_stay_id) DEFERRABLE INITIALLY DEFERRED
);

CREATE UNIQUE INDEX one_live_handle_per_stay ON device_links (stay_id, client_handle_digest)
    WHERE unlinked_at IS NULL;

-- The active-link foreign key stops applying once an unlink is recorded.
-- Check both sides because a stay may close after an earlier unlink.
CREATE FUNCTION check_stay_unlink_time() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE
    late boolean;
BEGIN
    IF TG_TABLE_NAME = 'stays' THEN
        EXECUTE format('SELECT EXISTS (SELECT FROM %I.device_links
            WHERE account_id = $1 AND stay_id = $2 AND unlinked_at > $3)', TG_TABLE_SCHEMA)
            INTO late USING NEW.account_id, NEW.stay_id, NEW.closed_at;
    ELSE
        -- If the stay is still open at validation, serialize this unlink with
        -- a concurrent closure. A row lock alone can leave a repeatable-read
        -- closer with a snapshot that predates the unlink.
        EXECUTE format('UPDATE %I.stays SET closed_at = NULL
            WHERE stay_id = $1 AND closed_at IS NULL', TG_TABLE_SCHEMA)
            USING NEW.stay_id;
        EXECUTE format('SELECT closed_at < $2 FROM %I.stays WHERE stay_id = $1', TG_TABLE_SCHEMA)
            INTO late USING NEW.stay_id, NEW.unlinked_at;
    END IF;
    IF late THEN
        RAISE EXCEPTION 'Device unlink follows stay closure' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER check_stay_closure AFTER UPDATE OF closed_at ON stays
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.closed_at IS NOT NULL)
    EXECUTE FUNCTION check_stay_unlink_time();

CREATE CONSTRAINT TRIGGER check_device_unlink AFTER INSERT OR UPDATE OF unlinked_at ON device_links
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.unlinked_at IS NOT NULL)
    EXECUTE FUNCTION check_stay_unlink_time();

CREATE TRIGGER preserve_device_link BEFORE UPDATE ON device_links
    FOR EACH ROW WHEN (
        OLD.unlinked_at IS NOT NULL OR
        OLD.device_link_id IS DISTINCT FROM NEW.device_link_id OR
        OLD.account_id IS DISTINCT FROM NEW.account_id OR
        OLD.stay_id IS DISTINCT FROM NEW.stay_id OR
        OLD.client_handle_digest IS DISTINCT FROM NEW.client_handle_digest OR
        OLD.linked_at IS DISTINCT FROM NEW.linked_at
    ) EXECUTE FUNCTION reject_unit_identity_change();

-- Closure records when the link ended. Deleting it would bypass that record.
CREATE TRIGGER retain_device_links BEFORE DELETE ON device_links
    FOR EACH ROW EXECUTE FUNCTION reject_unit_identity_change();

CREATE TRIGGER retain_link_history BEFORE TRUNCATE ON device_links
    FOR EACH STATEMENT EXECUTE FUNCTION reject_unit_identity_change();
