import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import * as service from "../services/itemsService";

export const alertsRouter = Router();

alertsRouter.get("/low-stock", asyncHandler(async (_req, res) => {
  const items = await service.listLowStock();
  res.json({ count: items.length, items });
}));
