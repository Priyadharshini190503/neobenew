import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import fileRoutes from "./routes/fileRoutes.js";
import financialReportRoutes from "./routes/financialReportRoutes.js";
import leaderRoutes from "./routes/leaderRoutes.js";
import policyRoutes from "./routes/policyRoutes.js";
import { connectDatabase } from "./config/database.js";
import { validateRuntimeEnv } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorMiddleware.js";
import { getOrCreateAdmin } from "./services/adminService.js";

const app = express();
let bootstrapPromise;

const corsOptions = {
  origin(origin, callback) {
    if (!origin || origin === process.env.FRONTEND_ORIGIN) {
      callback(null, true);
      return;
    }

    callback(null, true);
  },
  credentials: true,
};

const bootstrap = async () => {
  validateRuntimeEnv();
  await connectDatabase();
  await getOrCreateAdmin();
  console.log("Backend bootstrap completed");
};

const ensureBootstrap = () => {
  if (!bootstrapPromise) {
    bootstrapPromise = bootstrap().catch((error) => {
      console.error("Bootstrap failed", {
        message: error.message,
        stack: error.stack,
      });
      bootstrapPromise = undefined;
      throw error;
    });
  }

  return bootstrapPromise;
};

app.use((req, res, next) => {
  const startedAt = Date.now();

  res.on("finish", () => {
    const ms = Date.now() - startedAt;
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`);
  });

  next();
});

app.use(cors(corsOptions));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Neo policy API is working",
  });
});

app.get("/arvesta-cms/health", (_req, res) => {
  res.json({
    success: true,
    message: "Neo policy API is running",
    environment: process.env.NODE_ENV || "development",
  });
});

app.use("/arvesta-cms/files", fileRoutes);

app.use(async (_req, _res, next) => {
  try {
    await ensureBootstrap();
    next();
  } catch (error) {
    next(error);
  }
});

app.use("/arvesta-cms/auth", authRoutes);
app.use("/arvesta-cms/financial-reports", financialReportRoutes);
app.use("/arvesta-cms/leaders", leaderRoutes);
app.use("/arvesta-cms/policies", policyRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

ensureBootstrap().catch(() => {});

export default app;
