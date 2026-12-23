CREATE TABLE property_code_counter (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), last_number bigint NOT NULL CHECK (last_number >= 0));
INSERT INTO property_code_counter (last_number) VALUES (0);
CREATE TABLE properties (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), property_code text NOT NULL UNIQUE,
 name text NOT NULL CHECK (length(btrim(name)) > 0),
 latitude numeric NOT NULL CHECK (latitude BETWEEN -90 AND 90), longitude numeric NOT NULL CHECK (longitude BETWEEN -180 AND 180),
 street_address text NOT NULL CHECK (length(btrim(street_address)) > 0), district text NOT NULL CHECK (length(btrim(district)) > 0),
 province text NOT NULL CHECK (length(btrim(province)) > 0), department text NOT NULL CHECK (length(btrim(department)) > 0), reference text
);
ALTER TABLE rental_units ADD COLUMN property_id uuid NOT NULL REFERENCES properties(id),
 ADD COLUMN unit_number integer NOT NULL CHECK (unit_number > 0), ADD COLUMN name text NOT NULL DEFAULT '',
 ADD COLUMN bedroom_count integer CHECK (bedroom_count >= 0),
 ADD CONSTRAINT rental_units_property_number_key UNIQUE (property_id,unit_number);
CREATE FUNCTION preserve_registry_identity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME = 'properties' THEN
  IF OLD.property_code IS DISTINCT FROM NEW.property_code THEN RAISE EXCEPTION 'property code is immutable' USING ERRCODE='23514'; END IF;
 ELSIF TG_TABLE_NAME = 'rental_units' THEN
  IF OLD.property_id IS DISTINCT FROM NEW.property_id OR OLD.unit_number IS DISTINCT FROM NEW.unit_number THEN RAISE EXCEPTION 'unit identity is immutable' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER preserve_property_code BEFORE UPDATE ON properties FOR EACH ROW EXECUTE FUNCTION preserve_registry_identity();
CREATE TRIGGER preserve_unit_number BEFORE UPDATE ON rental_units FOR EACH ROW EXECUTE FUNCTION preserve_registry_identity();
