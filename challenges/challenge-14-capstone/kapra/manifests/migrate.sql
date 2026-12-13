-- Kapra's catalogue: the table of challenge 7 and chapter 8.5. Use this file as it is.
-- Safe to run twice: IF NOT EXISTS, and ON CONFLICT DO NOTHING, so a second run leaves six rows.
CREATE TABLE IF NOT EXISTS products (
  sku text PRIMARY KEY,
  name text NOT NULL,
  price integer NOT NULL
);
INSERT INTO products (sku, name, price) VALUES
  ('KP-001', 'Eid tote', 2400),
  ('KP-002', 'Ajrak scarf', 1800),
  ('KP-003', 'Block print cushion', 2100),
  ('KP-004', 'Truck art coaster set', 900),
  ('KP-005', 'Hand-loomed khes throw', 4200),
  ('KP-006', 'Multani blue tile tray', 1500)
ON CONFLICT (sku) DO NOTHING;
