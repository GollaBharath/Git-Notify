const express = require("express");
const config = require("./config");
const githubHandler = require("./handlers/github");
const giteaHandler = require("./handlers/gitea");

const app = express();

// ── Middleware ───────────────────────────────────────────
// Parse JSON and keep raw body for HMAC signature verification
app.use(
    express.json({
        verify: (req, _res, buf) => {
            req.rawBody = buf.toString("utf-8");
        },
    })
);

// ── Routes ──────────────────────────────────────────────
app.get("/health", (_req, res) => {
    res.json({ status: "ok", uptime: process.uptime() });
});

app.post("/webhook/github", githubHandler);
app.post("/webhook/gitea", giteaHandler);

// ── Catch-all ───────────────────────────────────────────
app.use((_req, res) => {
    res.status(404).json({ error: "not found" });
});

// ── Error handler ───────────────────────────────────────
app.use((err, _req, res, _next) => {
    console.error("💥  Unhandled error:", err);
    res.status(500).json({ error: "internal server error" });
});

// ── Start ───────────────────────────────────────────────
app.listen(config.port, () => {
    console.log(`
  ┌──────────────────────────────────────────────┐
  │              🔔  Git-Notify                  │
  │                                              │
  │   GitHub  →  POST /webhook/github            │
  │   Gitea   →  POST /webhook/gitea             │
  │   Health  →  GET  /health                    │
  │                                              │
  │   Listening on port ${String(config.port).padEnd(25)}│
  └──────────────────────────────────────────────┘
  `);
});
