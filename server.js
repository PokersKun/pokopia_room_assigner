const express = require("express");
const { WebSocketServer } = require("ws");
const fs = require("fs");
const path = require("path");
const http = require("http");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const PSK = "pokers";
const DATA_DIR = path.join(__dirname, "cloud_data");

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(express.static(__dirname, { index: "index.html" }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Track connected clients per pid
const rooms = {}; // pid -> Set<ws>

function generatePid() {
  return crypto.randomBytes(4).toString("hex"); // 8 hex chars
}

function dataPath(pid) {
  // Sanitize pid to prevent path traversal
  const safe = pid.replace(/[^a-f0-9]/gi, "").slice(0, 8);
  return path.join(DATA_DIR, `${safe}.json`);
}

function readData(pid) {
  const fp = dataPath(pid);
  if (!fs.existsSync(fp)) return null;
  return JSON.parse(fs.readFileSync(fp, "utf-8"));
}

function writeData(pid, data) {
  fs.writeFileSync(dataPath(pid), JSON.stringify(data), "utf-8");
}

// REST: create new cloud file
app.post("/api/cloud/create", (req, res) => {
  const { psk, data } = req.body;
  if (psk !== PSK) return res.status(403).json({ error: "invalid psk" });
  const pid = generatePid();
  writeData(pid, data || {});
  res.json({ pid });
});

// REST: get cloud data
app.get("/api/cloud/:pid", (req, res) => {
  const { psk } = req.query;
  if (psk !== PSK) return res.status(403).json({ error: "invalid psk" });
  const data = readData(req.params.pid);
  if (!data) return res.status(404).json({ error: "not found" });
  res.json(data);
});

// REST: update cloud data
app.put("/api/cloud/:pid", (req, res) => {
  const { psk } = req.query;
  if (psk !== PSK) return res.status(403).json({ error: "invalid psk" });
  const { data } = req.body;
  if (!data) return res.status(400).json({ error: "missing data" });
  writeData(req.params.pid, data);
  res.json({ ok: true });
});

// WebSocket
wss.on("connection", (ws, req) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const psk = url.searchParams.get("psk");
  const pid = url.searchParams.get("pid");

  if (psk !== PSK || !pid) {
    ws.close(4001, "unauthorized");
    return;
  }

  // Join room
  if (!rooms[pid]) rooms[pid] = new Set();
  rooms[pid].add(ws);

  ws.pid = pid;

  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === "sync") {
      // Save to disk and broadcast to other clients
      writeData(pid, msg.data);
      const broadcast = JSON.stringify({ type: "sync", data: msg.data });
      for (const client of rooms[pid] || []) {
        if (client !== ws && client.readyState === 1) {
          client.send(broadcast);
        }
      }
    }
  });

  ws.on("close", () => {
    if (rooms[pid]) {
      rooms[pid].delete(ws);
      if (rooms[pid].size === 0) delete rooms[pid];
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
