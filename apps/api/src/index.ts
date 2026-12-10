import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { checkDatabaseConnection } from "./db/index.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/health", async (_req, res) => {
  const dbConnected = await checkDatabaseConnection().catch(() => false);

  const status = dbConnected ? "ok" : "degraded";
  res.status(dbConnected ? 200 : 503).json({
    status,
    api: true,
    database: dbConnected,
  });
});

app.listen(PORT, () => {
  console.log(`ViralLens API running at http://localhost:${PORT}`);
});
