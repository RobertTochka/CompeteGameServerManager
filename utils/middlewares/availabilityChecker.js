import { updater } from "../../index.js";

export function checkServerStatus(req, res, next) {
  if (!updater.isUpdateAvailable) {
    next();
  } else {
    if (!updater.isServerEmpty) next();
    else res.status(503).json({ error: "Сервер временно недоступен" });
  }
}
