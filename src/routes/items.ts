import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import * as service from "../services/itemsService";
import { parseId, queryString } from "../validation/helpers";

export const itemsRouter = Router();

itemsRouter.post("/", asyncHandler(async (req, res) => {
  res.status(201).json(await service.createItem(req.body));
}));

itemsRouter.get("/", asyncHandler(async (req, res) => {
  res.json(await service.listItems(queryString(req.query.search)));
}));

itemsRouter.get("/:id", asyncHandler(async (req, res) => {
  res.json(await service.getItem(parseId(req.params.id)));
}));

itemsRouter.patch("/:id", asyncHandler(async (req, res) => {
  res.json(await service.patchItem(parseId(req.params.id), req.body));
}));

itemsRouter.post("/:id/movements", asyncHandler(async (req, res) => {
  const result = await service.registerMovement(parseId(req.params.id), req.body);
  res.status(201).json(result);
}));

itemsRouter.get("/:id/movements", asyncHandler(async (req, res) => {
  res.json(await service.listMovements(parseId(req.params.id)));
}));
