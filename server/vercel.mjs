import { createServer } from "node:http";
import mongoose from "mongoose";
import { createAdapter } from "@socket.io/mongo-adapter";
import app from "./src/app.js";
import { initIO } from "./src/socket/socket.js";

let initialization;

async function initialize() {
  const { MONGODB_URI, MONGODB_DB_NAME, ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET } = process.env;
  if (!MONGODB_URI || !MONGODB_DB_NAME?.trim() ||
      (ACCESS_TOKEN_SECRET?.length ?? 0) < 32 ||
      (REFRESH_TOKEN_SECRET?.length ?? 0) < 32 ||
      ACCESS_TOKEN_SECRET === REFRESH_TOKEN_SECRET) {
    throw new Error("Orbit database and token settings are required.");
  }

  await mongoose.connect(MONGODB_URI, {
    dbName: MONGODB_DB_NAME.trim(),
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 5000,
  });
  const events = mongoose.connection.db.collection("socket_events");
  await events.createIndex({ createdAt: 1 }, { expireAfterSeconds: 600 });
  io.adapter(createAdapter(events, { addCreatedAtField: true }));
}

function ensureInitialized() {
  initialization ??= initialize().catch((error) => {
    initialization = undefined;
    console.error("Orbit initialization failed", error.codeName ?? error.name);
    throw error;
  });
  return initialization;
}

const server = createServer(async (req, res) => {
  try {
    await ensureInitialized();
  } catch {
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "Orbit is temporarily unavailable" }));
    return;
  }
  app(req, res);
});

const io = initIO(server, {
  path: "/api/orbit/socket.io",
  transports: ["websocket"],
});
io.engine.use((_req, _res, next) => {
  ensureInitialized().then(() => next(), () => next(new Error("Orbit is temporarily unavailable")));
});

export default server;
