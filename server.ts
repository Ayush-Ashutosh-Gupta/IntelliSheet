import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { poolsFromEnv, tryPool, poolReady, tryVisionPool, visionModelFromEnv, VISION_READ_PROMPT } from "./src/ai-server-core";
import { webSearch, readWebPage } from "./src/web-tools";

dotenv.config();

// IntelliSheet-AI server step. Keys live only in the server environment:
// UNOROUTER_KEYS (comma list) or numbered UnoRouter_1 to UnoRouter_5 (in
// order), and an optional model override. The browser only ever calls
// POST /api/ai and only ever sees the name IntelliSheet-AI.
const aiPools = poolsFromEnv(process.env);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "15mb" }));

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

  // Read text from an uploaded image (photo of a question, notes, worksheet).
  // The browser sends a resized JPEG data URL; keys stay on the server.
  app.post("/api/read-image", async (req, res) => {
    const image = typeof req.body?.image === "string" ? req.body.image : "";
    if (!/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(image) || image.length < 80) {
      return res.status(400).json({ error: "Missing image" });
    }
    if (aiPools.length === 0) return res.status(404).json({ error: "No server step is set up" });
    const model = visionModelFromEnv(process.env);
    for (const pool of aiPools) {
      if (!poolReady(pool)) continue;
      const out = await tryVisionPool(pool, image, model, VISION_READ_PROMPT);
      if (out.ok && out.text && out.text.trim()) return res.json({ text: out.text });
    }
    return res.status(503).json({ error: "busy" });
  });

  // Universal syllabus finder: web search and real page reading.
  app.get("/api/web/search", async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    if (!q.trim()) return res.json({ results: [] });
    try {
      const results = await webSearch(q);
      return res.json({ results });
    } catch {
      return res.json({ results: [] });
    }
  });

  app.get("/api/web/read", async (req, res) => {
    const url = typeof req.query.url === "string" ? req.query.url : "";
    const out = await readWebPage(url);
    if ("error" in out) return res.status(out.status).json({ error: out.error });
    return res.json(out);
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
