// Admin page: metrics, logs and live settings.
// It has no password, so it listens on this machine only (127.0.0.1) unless ADMIN_HOST says otherwise.
const express = require("express");
const path = require("path");
const fs = require("fs");
const { state, VALID_VOICES, MAX_PERSONA_CHARS } = require("./state");

const PORT = Number(process.env.ADMIN_PORT) || 3999;
const HOST = process.env.ADMIN_HOST || "127.0.0.1";
const METRICS_FILE = path.join(__dirname, "metrics.json");
const MAX_LOGS = 500;
const MAX_LINKS = 100;
const startedAt = Date.now();

const freshMetrics = () => ({ totalPlays: 0, linksPlayed: [], chatMessages: 0, ttsRequests: 0 });

let metrics = freshMetrics();
try {
  if (fs.existsSync(METRICS_FILE)) {
    metrics = { ...freshMetrics(), ...JSON.parse(fs.readFileSync(METRICS_FILE, "utf8")) };
  }
} catch (e) {
  console.log("Could not read metrics.json, starting fresh:", e.message);
}

let logs = [];

function saveMetrics() {
  fs.writeFile(METRICS_FILE, JSON.stringify(metrics, null, 2), (err) => {
    if (err) console.error("Could not save metrics:", err.message);
  });
}

function addLog(level, message) {
  const entry = { timestamp: new Date().toISOString(), level: level === "error" ? "error" : "info", message: String(message) };
  (entry.level === "error" ? console.error : console.log)(`[${entry.level}] ${entry.message}`);
  logs.push(entry);
  if (logs.length > MAX_LOGS) logs.shift();
}

function incrementMetric(metric, data = {}) {
  if (metric === "play") {
    metrics.totalPlays++;
    metrics.linksPlayed.push({ url: data.url, title: data.title, timestamp: new Date().toISOString() });
    if (metrics.linksPlayed.length > MAX_LINKS) metrics.linksPlayed.shift();
  } else if (metric === "chat") {
    metrics.chatMessages++;
  } else if (metric === "tts") {
    metrics.ttsRequests++;
  }
  saveMetrics();
}

const app = express();
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/metrics", (req, res) => {
  res.json({ ...metrics, uptime: Date.now() - startedAt });
});

app.get("/api/logs", (req, res) => {
  res.json({ logs: logs.slice(-100) });
});

app.get("/api/config", (req, res) => {
  res.json({ systemPrompt: state.systemPrompt, currentVoice: state.voice });
});

app.post("/api/config", (req, res) => {
  const { systemPrompt, currentVoice } = req.body || {};
  if (systemPrompt !== undefined) {
    if (typeof systemPrompt !== "string" || !systemPrompt.trim() || systemPrompt.length > MAX_PERSONA_CHARS) {
      return res.status(400).json({ error: `System prompt must be 1-${MAX_PERSONA_CHARS} characters.` });
    }
  }
  if (currentVoice !== undefined && !VALID_VOICES.includes(currentVoice)) {
    return res.status(400).json({ error: `Voice must be one of: ${VALID_VOICES.join(", ")}` });
  }
  if (systemPrompt !== undefined) state.systemPrompt = systemPrompt.trim();
  if (currentVoice !== undefined) state.voice = currentVoice;
  addLog("info", "Settings changed on the admin page");
  res.json({ success: true, systemPrompt: state.systemPrompt, currentVoice: state.voice });
});

app.post("/api/clear-logs", (req, res) => {
  logs = [];
  res.json({ success: true });
});

app.post("/api/reset-metrics", (req, res) => {
  metrics = freshMetrics();
  saveMetrics();
  res.json({ success: true });
});

function startAdmin() {
  const server = app.listen(PORT, HOST, () => {
    addLog("info", `Admin page at http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
  });
  // A busy port should not stop the bot itself.
  server.on("error", (err) => addLog("error", `Admin page not started: ${err.message}`));
  return server;
}

module.exports = { app, startAdmin, addLog, incrementMetric };
