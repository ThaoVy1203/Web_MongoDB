import { assistantRouter } from "./assistantRouter.js";
import { warrantyRouter } from "./warrantyRouter.js";
import express from "express";
import { StatusCodes } from "http-status-codes";
import { IS_DB_CONNECTED } from "../../config/mongodb.js";
import { authRouter } from "./authRouter.js";
import { recordRouter } from "./recordRouter.js";
import { analyticsController } from "../../controllers/analyticsController.js";

const Router = express.Router();

Router.get("/status", (_req, res) => {
  res.status(StatusCodes.OK).json({
    success: true,
    message: "WarrantyOps APIs V1 ready!",
    dbConnected: IS_DB_CONNECTED(),
  });
});

Router.post("/ai/device-insights", analyticsController.deviceInsights);

Router.use("/assistant", assistantRouter);
Router.use("/warranty", warrantyRouter);
Router.use("/auth", authRouter);
Router.use("/records", recordRouter);

export const APIs_V1 = {
  Router,
};
