-- Dados FICTICIOS, apenas para experimentar a API localmente.
INSERT INTO items (sku, name, unit, min_stock, current_stock) VALUES
  ('PAR-M6-001', 'Parafuso M6 (ficticio)', 'un', 50, 180),
  ('LUV-NIT-M', 'Luva nitrilica M (ficticio)', 'cx', 10, 8),
  ('OLEO-ISO68', 'Oleo ISO 68 1L (ficticio)', 'un', 6, 20)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO stock_movements (item_id, type, quantity, reason, resulting_stock)
SELECT id, 'IN', 180, 'Saldo inicial ficticio', 180 FROM items WHERE sku = 'PAR-M6-001';
INSERT INTO stock_movements (item_id, type, quantity, reason, resulting_stock)
SELECT id, 'IN', 8, 'Saldo inicial ficticio', 8 FROM items WHERE sku = 'LUV-NIT-M';
INSERT INTO stock_movements (item_id, type, quantity, reason, resulting_stock)
SELECT id, 'IN', 20, 'Saldo inicial ficticio', 20 FROM items WHERE sku = 'OLEO-ISO68';
