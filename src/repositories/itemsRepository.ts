import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { pool } from "../db/pool";
import type { ItemInput, ItemPatch, MovementType } from "../domain/inventory";
import { isLowStock } from "../domain/inventory";

export interface Item {
  id: number; sku: string; name: string; unit: string;
  minStock: number; currentStock: number; lowStock: boolean;
  createdAt: string; updatedAt: string;
}

export interface StockMovement {
  id: number; itemId: number; type: MovementType; quantity: number;
  reason: string | null; resultingStock: number; createdAt: string;
}

interface ItemRow extends RowDataPacket {
  id: number; sku: string; name: string; unit: string;
  min_stock: number; current_stock: number;
  created_at: Date; updated_at: Date;
}

interface MovementRow extends RowDataPacket {
  id: number; item_id: number; type: MovementType; quantity: number;
  reason: string | null; resulting_stock: number; created_at: Date;
}

function toItem(row: ItemRow): Item {
  return {
    id: row.id, sku: row.sku, name: row.name, unit: row.unit,
    minStock: row.min_stock, currentStock: row.current_stock,
    lowStock: isLowStock(row.current_stock, row.min_stock),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function toMovement(row: MovementRow): StockMovement {
  return {
    id: row.id, itemId: row.item_id, type: row.type, quantity: row.quantity,
    reason: row.reason, resultingStock: row.resulting_stock,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

const ITEM_COLUMNS =
  "id, sku, name, unit, min_stock, current_stock, created_at, updated_at";

export async function insertItem(input: ItemInput): Promise<Item> {
  const [result] = await pool.execute<ResultSetHeader>(
    "INSERT INTO items (sku, name, unit, min_stock) VALUES (?, ?, ?, ?)",
    [input.sku, input.name, input.unit, input.minStock],
  );
  const item = await findItemById(result.insertId);
  if (!item) throw new Error("Item recém-criado não encontrado.");
  return item;
}

export async function listItems(search?: string): Promise<Item[]> {
  if (search) {
    const like = `%${search}%`;
    const [rows] = await pool.execute<ItemRow[]>(
      `SELECT ${ITEM_COLUMNS} FROM items WHERE sku LIKE ? OR name LIKE ? ORDER BY name`,
      [like, like],
    );
    return rows.map(toItem);
  }
  const [rows] = await pool.execute<ItemRow[]>(
    `SELECT ${ITEM_COLUMNS} FROM items ORDER BY name`,
  );
  return rows.map(toItem);
}

export async function findItemById(id: number): Promise<Item | null> {
  const [rows] = await pool.execute<ItemRow[]>(
    `SELECT ${ITEM_COLUMNS} FROM items WHERE id = ?`, [id],
  );
  return rows[0] ? toItem(rows[0]) : null;
}

export async function updateItem(id: number, patch: ItemPatch): Promise<Item | null> {
  const fields: string[] = [];
  const values: (string | number)[] = [];
  if (patch.name !== undefined) { fields.push("name = ?"); values.push(patch.name); }
  if (patch.unit !== undefined) { fields.push("unit = ?"); values.push(patch.unit); }
  if (patch.minStock !== undefined) { fields.push("min_stock = ?"); values.push(patch.minStock); }
  values.push(id);
  await pool.execute(`UPDATE items SET ${fields.join(", ")} WHERE id = ?`, values);
  return findItemById(id);
}

export async function listLowStockItems(): Promise<Item[]> {
  const [rows] = await pool.execute<ItemRow[]>(
    `SELECT ${ITEM_COLUMNS} FROM items
     WHERE current_stock <= min_stock ORDER BY current_stock - min_stock, name`,
  );
  return rows.map(toItem);
}

export async function listMovements(itemId: number): Promise<StockMovement[]> {
  const [rows] = await pool.execute<MovementRow[]>(
    `SELECT id, item_id, type, quantity, reason, resulting_stock, created_at
     FROM stock_movements WHERE item_id = ? ORDER BY created_at DESC, id DESC`,
    [itemId],
  );
  return rows.map(toMovement);
}

/** Le o item travando a linha (usado dentro da transacao de movimentacao). */
export async function findItemForUpdate(
  conn: PoolConnection, id: number,
): Promise<Item | null> {
  const [rows] = await conn.execute<ItemRow[]>(
    `SELECT ${ITEM_COLUMNS} FROM items WHERE id = ? FOR UPDATE`, [id],
  );
  return rows[0] ? toItem(rows[0]) : null;
}

export async function applyMovementInTransaction(
  conn: PoolConnection, itemId: number, type: MovementType,
  quantity: number, reason: string | null, resultingStock: number,
): Promise<StockMovement> {
  await conn.execute("UPDATE items SET current_stock = ? WHERE id = ?", [resultingStock, itemId]);
  const [result] = await conn.execute<ResultSetHeader>(
    `INSERT INTO stock_movements (item_id, type, quantity, reason, resulting_stock)
     VALUES (?, ?, ?, ?, ?)`,
    [itemId, type, quantity, reason, resultingStock],
  );
  const [rows] = await conn.execute<MovementRow[]>(
    `SELECT id, item_id, type, quantity, reason, resulting_stock, created_at
     FROM stock_movements WHERE id = ?`,
    [result.insertId],
  );
  return toMovement(rows[0]);
}
