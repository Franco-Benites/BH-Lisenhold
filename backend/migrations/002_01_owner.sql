-- Activate the owner, authenticator and recovery set in one transaction.
CREATE TABLE administrators (
    admin_id uuid PRIMARY KEY,
    singleton_key boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton_key),
    email text NOT NULL CHECK (btrim(email) <> ''),
    password_verifier text NOT NULL CHECK (btrim(password_verifier) <> ''),
    active_generation bigint NOT NULL CHECK (active_generation > 0),
    activated_at timestamptz NOT NULL
);

CREATE TABLE authenticators (
    admin_id uuid PRIMARY KEY REFERENCES administrators (admin_id),
    generation bigint NOT NULL CHECK (generation > 0),
    encrypted_seed bytea NOT NULL CHECK (octet_length(encrypted_seed) > 0),
    last_accepted_step bigint NOT NULL CHECK (last_accepted_step >= 0),
    activated_at timestamptz NOT NULL,
    UNIQUE (admin_id, generation)
);

ALTER TABLE administrators ADD CONSTRAINT owner_active_factor
    FOREIGN KEY (admin_id, active_generation) REFERENCES authenticators (admin_id, generation)
    DEFERRABLE INITIALLY DEFERRED;

-- Initial setup reserves a subject before the owner exists. Only a pending
-- replacement must reference the current generation. Consumed records keep
-- their original generation after rotation, but never their seed.
CREATE TABLE enrollments (
    enrollment_id uuid PRIMARY KEY,
    purpose text NOT NULL CHECK (purpose IN ('initial', 'replacement')),
    subject uuid NOT NULL,
    expected_generation bigint NOT NULL,
    pending_encrypted_seed bytea,
    proof_binding bytea NOT NULL CHECK (octet_length(proof_binding) > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    -- Keep the nanoseconds below PostgreSQL's microsecond resolution.
    created_at_subus_ns smallint NOT NULL DEFAULT 0 CHECK (created_at_subus_ns BETWEEN 0 AND 999),
    expires_at timestamptz NOT NULL,
    expires_at_subus_ns smallint NOT NULL DEFAULT 0 CHECK (expires_at_subus_ns BETWEEN 0 AND 999),
    state text NOT NULL DEFAULT 'pending'
        CHECK (state IN ('pending', 'consumed', 'expired', 'cancelled')),
    pending_generation bigint GENERATED ALWAYS AS (
        CASE WHEN purpose = 'replacement' AND state = 'pending' THEN expected_generation END
    ) STORED,
    CHECK ((purpose = 'initial' AND expected_generation = 0)
        OR (purpose = 'replacement' AND expected_generation > 0)),
    CHECK ((expires_at, expires_at_subus_ns) > (created_at, created_at_subus_ns)
        AND (expires_at, expires_at_subus_ns) <= (created_at + interval '5 minutes', created_at_subus_ns)),
    CHECK ((state = 'pending' AND pending_encrypted_seed IS NOT NULL AND octet_length(pending_encrypted_seed) > 0)
        OR (state <> 'pending' AND pending_encrypted_seed IS NULL)),
    FOREIGN KEY (subject, pending_generation) REFERENCES authenticators (admin_id, generation)
        DEFERRABLE INITIALLY DEFERRED
);

CREATE UNIQUE INDEX one_pending_enrollment_per_subject ON enrollments (subject)
    WHERE state = 'pending';
CREATE UNIQUE INDEX one_pending_initial_setup ON enrollments (purpose)
    WHERE purpose = 'initial' AND state = 'pending';

-- Each active factor requires slot 1. Every slot requires its successor
-- in the same set, so at commit all ten must exist. The primary key rules
-- out a second set for that generation. Spending a code only sets used_at.
CREATE TABLE recovery_codes (
    admin_id uuid NOT NULL,
    generation bigint NOT NULL,
    set_id uuid NOT NULL,
    slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 10),
    salt bytea NOT NULL CHECK (octet_length(salt) > 0),
    digest bytea NOT NULL CHECK (octet_length(digest) > 0),
    used_at timestamptz,
    next_slot smallint GENERATED ALWAYS AS (slot % 10 + 1) STORED,
    PRIMARY KEY (admin_id, generation, slot),
    UNIQUE (set_id, slot),
    FOREIGN KEY (admin_id, generation) REFERENCES authenticators (admin_id, generation)
        DEFERRABLE INITIALLY DEFERRED,
    FOREIGN KEY (set_id, next_slot) REFERENCES recovery_codes (set_id, slot)
        DEFERRABLE INITIALLY DEFERRED
);

ALTER TABLE authenticators
    ADD COLUMN first_slot smallint GENERATED ALWAYS AS (1) STORED,
    ADD CONSTRAINT factor_requires_recovery_set
        FOREIGN KEY (admin_id, generation, first_slot)
        REFERENCES recovery_codes (admin_id, generation, slot)
        DEFERRABLE INITIALLY DEFERRED;
