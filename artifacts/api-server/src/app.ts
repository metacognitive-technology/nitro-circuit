import express, { type Express } from "express";
import cors from "cors";
import path from "path";
import router from "./routes";

const app: Express = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

// Serve the built Vite frontend in production.
// STATIC_DIR env var overrides; default is ./public relative to CWD (i.e.
// the dist/ folder the server.cjs bundle lives in on the VPS).
if (process.env.NODE_ENV === "production") {
  const staticDir = path.resolve(
    process.env.STATIC_DIR ?? "public",
  );
  app.use(express.static(staticDir));
  // SPA fallback — return index.html for any non-API path (regex for Express 5 compat)
  app.get(/.*/, (_req, res) => {
    res.sendFile(path.join(staticDir, "index.html"));
  });
}

export default app;
