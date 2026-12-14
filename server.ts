import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { poolsFromEnv, tryPool, poolReady } from "./src/ai-server-core";

dotenv.config();

// IntelliSheet-AI server steps. Keys live only in the server environment:
// LITEROUTER_KEYS and UNOROUTER_KEYS (comma-separated, up to 5 each), and
// optional model names LITEROUTER_MODEL and UNOROUTER_MODEL. The browser
// only ever calls POST /api/ai and only ever sees the name IntelliSheet-AI.
const aiPools = poolsFromEnv(process.env);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // One engine entry point for the browser. Tries each server pool in turn,
  // rotating keys inside a pool. If no pool has a ready key, answers 503 so
  // the browser moves to its last step. Keys never leave the server.
  app.post("/api/ai", async (req, res) => {
    const { prompt, systemInstruction } = req.body || {};
    if (!prompt || typeof prompt !== "string") return res.status(400).json({ error: "Missing prompt" });
    const debug = req.query.debug === "1" || req.body?.debug === true;
    const trace: any[] = [];
    for (const pool of aiPools) {
      if (!poolReady(pool)) { trace.push({ pool: pool.name, skipped: "cooling down" }); continue; }
      const out = await tryPool(pool, prompt, systemInstruction ? String(systemInstruction) : undefined);
      trace.push({ pool: pool.name, ok: out.ok, status: out.status, triedKeys: out.triedKeys });
      if (out.ok) {
        return res.json(debug ? { text: out.text, trace } : { text: out.text });
      }
    }
    if (aiPools.length === 0) return res.status(404).json({ error: "No server step is set up" });
    return res.status(503).json(debug ? { error: "busy", trace } : { error: "busy" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
