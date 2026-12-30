import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { itemsRouter } from "./routes/items";
import { alertsRouter } from "./routes/alerts";

export function createApp() {
  const app = express();
  app.use(express.json());

  // Health check simples (não consulta o banco).
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "inventory-control-api", timestamp: new Date().toISOString() });
  });

  app.use("/items", itemsRouter);
  app.use("/alerts", alertsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
