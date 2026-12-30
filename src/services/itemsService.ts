import { pool } from "../db/pool";
import {
  applyMovement, validateItemInput, validateItemPatch, validateMovementInput,
} from "../domain/inventory";
import { conflict, notFound } from "../errors/AppError";
import * as repo from "../repositories/itemsRepository";

function isDuplicateEntry(err: unknown): boolean {
  return typeof err === "object" && err !== null &&
    (err as { code?: string }).code === "ER_DUP_ENTRY";
}

export async function createItem(body: unknown) {
  const input = validateItemInput(body);
  try {
    return await repo.insertItem(input);
  } catch (err) {
    if (isDuplicateEntry(err)) throw conflict(`Já existe um item com o SKU "${input.sku}".`);
    throw err;
  }
}

export function listItems(search?: string) {
  return repo.listItems(search);
}

export async function getItem(id: number) {
  const item = await repo.findItemById(id);
  if (!item) throw notFound(`Item ${id} não encontrado.`);
  return item;
}

export async function patchItem(id: number, body: unknown) {
  const patch = validateItemPatch(body);
  await getItem(id);
  const updated = await repo.updateItem(id, patch);
  if (!updated) throw notFound(`Item ${id} não encontrado.`);
  return updated;
}

export async function listMovements(itemId: number) {
  await getItem(itemId);
  return repo.listMovements(itemId);
}

export function listLowStock() {
  return repo.listLowStockItems();
}

/**
 * Registra a movimentacao em transacao: trava a linha do item, valida a
 * regra do saldo, atualiza o saldo e grava o histórico. Se qualquer passo
 * falhar, nada e gravado (rollback).
 */
export async function registerMovement(itemId: number, body: unknown) {
  const input = validateMovementInput(body);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const item = await repo.findItemForUpdate(conn, itemId);
    if (!item) throw notFound(`Item ${itemId} não encontrado.`);
    const resultingStock = applyMovement(item.currentStock, input.type, input.quantity);
    const movement = await repo.applyMovementInTransaction(
      conn, itemId, input.type, input.quantity, input.reason, resultingStock,
    );
    await conn.commit();
    return { item: await getItem(itemId), movement };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
