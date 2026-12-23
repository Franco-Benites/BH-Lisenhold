-- Identity references stable registry keys before the full property registry is installed.
CREATE TABLE rental_units (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
