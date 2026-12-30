import { badRequest, conflict } from "../errors/AppError";
import {
  optInt, optString, reqEnum, reqInt, reqString, requireBody,
} from "../validation/helpers";

export const MOVEMENT_TYPES = ["IN", "OUT"] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export interface ItemInput { sku: string; name: string; unit: string; minStock: number }
export interface ItemPatch { name?: string; unit?: string; minStock?: number }
export interface MovementInput { type: MovementType; quantity: number; reason: string | null }

export function validateItemInput(body: unknown): ItemInput {
  const data = requireBody(body);
  const unit = optString(data, "unit", 20);
  return {
    sku: reqString(data, "sku", 60),
    name: reqString(data, "name", 160),
    unit: unit ?? "un",
    minStock: optInt(data, "minStock", 0, { min: 0 }),
  };
}

export function validateItemPatch(body: unknown): ItemPatch {
  const data = requireBody(body);
  const patch: ItemPatch = {};
  if (data.name !== undefined) patch.name = reqString(data, "name", 160);
  if (data.unit !== undefined) patch.unit = reqString(data, "unit", 20);
  if (data.minStock !== undefined) patch.minStock = reqInt(data, "minStock", { min: 0 });
  if (Object.keys(patch).length === 0) {
    throw badRequest("Informe ao menos um campo para atualizar: name, unit ou minStock.");
  }
  return patch;
}

export function validateMovementInput(body: unknown): MovementInput {
  const data = requireBody(body);
  return {
    type: reqEnum(data, "type", MOVEMENT_TYPES),
    quantity: reqInt(data, "quantity", { min: 1 }),
    reason: optString(data, "reason", 255),
  };
}

/**
 * Regra central do dominio: aplica a movimentacao ao saldo atual.
 * Saida que deixaria o saldo negativo e recusada (409) e nada muda.
 */
export function applyMovement(
  currentStock: number, type: MovementType, quantity: number,
): number {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw conflict("A quantidade da movimentacao deve ser um inteiro maior que zero.");
  }
  const next = type === "IN" ? currentStock + quantity : currentStock - quantity;
  if (next < 0) {
    throw conflict(
      `Saldo insuficiente: saldo atual ${currentStock}, saida solicitada ${quantity}.`,
    );
  }
  return next;
}

export function isLowStock(currentStock: number, minStock: number): boolean {
  return currentStock <= minStock;
}
