import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware
  app.use(express.json());

  // API Routes
  app.post("/api/generate", async (req, res) => {
    try {
      const { prompt, systemInstruction, useSearch } = req.body;
      const config: any = {
        systemInstruction: systemInstruction || "You are an expert academic assistant. Provide high-quality, accurate, and well-formatted educational content in Markdown.",
      };
      if (useSearch) {
        config.tools = [{ googleSearch: {} }];
      }
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config,
      });

      if (!response.text) {
        return res.status(500).json({ error: "No output generated" });
      }
      res.json({ text: response.text });
    } catch (error: any) {
      console.error("AI Generation Error:", error);
      const isQuota = error?.status === 429 || 
                      error?.code === 429 || 
                      error?.message?.includes("429") || 
                      error?.message?.includes("quota") || 
                      error?.message?.includes("RESOURCE_EXHAUSTED") ||
                      (error?.details && JSON.stringify(error.details).includes("RESOURCE_EXHAUSTED"));

      const errorMessage = isQuota
        ? "Gemini API rate limit or quota exceeded (429). Please wait a moment before trying again."
        : (error.message || "Failed to generate content.");

      res.status(isQuota ? 429 : 500).json({ 
        error: errorMessage,
        isQuotaExceeded: isQuota
      });
    }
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
