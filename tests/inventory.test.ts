import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyMovement, isLowStock, validateItemInput, validateMovementInput,
} from "../src/domain/inventory";
import { AppError } from "../src/errors/AppError";

describe("applyMovement", () => {
  it("entrada soma ao saldo", () => {
    assert.equal(applyMovement(10, "IN", 5), 15);
  });
  it("saida subtrai do saldo", () => {
    assert.equal(applyMovement(10, "OUT", 4), 6);
  });
  it("saida igual ao saldo zera o estoque", () => {
    assert.equal(applyMovement(10, "OUT", 10), 0);
  });
  it("saida maior que o saldo e recusada com 409", () => {
    assert.throws(
      () => applyMovement(3, "OUT", 4),
      (err: unknown) => err instanceof AppError && err.status === 409,
    );
  });
  it("quantidade zero ou negativa e recusada", () => {
    assert.throws(() => applyMovement(10, "IN", 0), AppError);
    assert.throws(() => applyMovement(10, "OUT", -1), AppError);
  });
});

describe("isLowStock", () => {
  it("alerta quando saldo esta abaixo do minimo", () => {
    assert.equal(isLowStock(4, 10), true);
  });
  it("alerta quando saldo e igual ao minimo", () => {
    assert.equal(isLowStock(10, 10), true);
  });
  it("nao alerta acima do minimo", () => {
    assert.equal(isLowStock(11, 10), false);
  });
});

describe("validacao de entrada", () => {
  it("item valido recebe unidade padrao e minStock padrao", () => {
    const item = validateItemInput({ sku: "ABC-1", name: "Item de exemplo" });
    assert.deepEqual(item, { sku: "ABC-1", name: "Item de exemplo", unit: "un", minStock: 0 });
  });
  it("item sem sku e recusado", () => {
    assert.throws(() => validateItemInput({ name: "Sem SKU" }), AppError);
  });
  it("minStock negativo e recusado", () => {
    assert.throws(
      () => validateItemInput({ sku: "A", name: "B", minStock: -1 }), AppError,
    );
  });
  it("movimentacao com tipo invalido e recusada", () => {
    assert.throws(() => validateMovementInput({ type: "AJUSTE", quantity: 1 }), AppError);
  });
  it("movimentacao com quantidade fracionaria e recusada", () => {
    assert.throws(() => validateMovementInput({ type: "IN", quantity: 1.5 }), AppError);
  });
});
