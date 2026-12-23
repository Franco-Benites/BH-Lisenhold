-- Public listings reference immutable approved snapshots. Draft records never appear here.
CREATE TABLE catalog_listings (
 id uuid PRIMARY KEY,
 unit_id uuid NOT NULL UNIQUE REFERENCES rental_units(id),
 public_id text NOT NULL UNIQUE CHECK (length(public_id) BETWEEN 16 AND 128),
 published_revision integer NOT NULL CHECK (published_revision > 0)
);
CREATE TABLE catalog_listing_revisions (
 listing_id uuid NOT NULL REFERENCES catalog_listings(id),
 revision integer NOT NULL CHECK (revision > 0),
 public_fields jsonb NOT NULL CHECK (jsonb_typeof(public_fields) = 'object' AND octet_length(public_fields::text) <= 65536),
 published_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (listing_id, revision)
);
ALTER TABLE catalog_listings ADD CONSTRAINT catalog_current_revision_fk
 FOREIGN KEY (id, published_revision) REFERENCES catalog_listing_revisions(listing_id, revision)
 DEFERRABLE INITIALLY DEFERRED;

CREATE FUNCTION catalog_reject_revision_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'published catalog revisions are immutable' USING ERRCODE = '23514';
END
$$;
CREATE TRIGGER catalog_revision_immutable BEFORE UPDATE OR DELETE ON catalog_listing_revisions
 FOR EACH ROW EXECUTE FUNCTION catalog_reject_revision_change();

CREATE TABLE catalog_media_assets (
 id uuid PRIMARY KEY, unit_id uuid REFERENCES rental_units(id), property_id uuid REFERENCES properties(id),
 kind text NOT NULL CHECK(kind IN ('photo','video')), content_type text NOT NULL CHECK(content_type IN ('image/jpeg','image/png','video/mp4')),
 content bytea NOT NULL CHECK(octet_length(content) BETWEEN 1 AND 25000000),
 CHECK ((unit_id IS NULL) <> (property_id IS NULL)), CHECK(property_id IS NULL OR kind='photo')
);
CREATE TABLE catalog_listing_media (
 listing_id uuid NOT NULL, revision integer NOT NULL, position integer NOT NULL CHECK(position>=0),
 asset_id uuid NOT NULL REFERENCES catalog_media_assets(id), public_media_id uuid NOT NULL DEFAULT gen_random_uuid(),
 PRIMARY KEY(listing_id,revision,position), UNIQUE(listing_id,revision,asset_id), UNIQUE(public_media_id),
 FOREIGN KEY(listing_id,revision) REFERENCES catalog_listing_revisions(listing_id,revision)
);
CREATE TRIGGER catalog_asset_immutable BEFORE UPDATE OR DELETE ON catalog_media_assets
 FOR EACH ROW EXECUTE FUNCTION catalog_reject_revision_change();
CREATE TRIGGER catalog_media_membership_immutable BEFORE UPDATE OR DELETE ON catalog_listing_media
 FOR EACH ROW EXECUTE FUNCTION catalog_reject_revision_change();
