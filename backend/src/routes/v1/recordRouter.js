import express from "express";
import { recordController } from "../../controllers/recordController.js";
import { recordValidation } from "../../validations/recordValidation.js";
import { authMiddleware, authorize } from "../../middlewares/authMiddleware.js";

const Router = express.Router();

Router.use(authMiddleware, authorize("customer"));
Router.get("/lookup", recordController.lookup);
Router.post("/batch-check", recordValidation.batchCheck, recordController.batchCheck);
Router.get("/", recordController.list);
Router.get("/:id", recordController.detail);
Router.post("/", recordValidation.create, recordController.create);
Router.post("/:id/renew", recordValidation.renew, recordController.renew);
Router.patch("/:id", recordValidation.update, recordController.update);
Router.delete("/:id", recordController.remove);

export const recordRouter = Router;
