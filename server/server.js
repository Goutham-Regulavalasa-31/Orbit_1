import "dotenv/config";
import { existsSync } from "node:fs";
import app from "./src/app.js";
import connectDB from "./src/config/db.js";

// CRITICAL FIX 1: Import the socket initialization function
import { initIO } from "./src/socket/socket.js";

const PORT = process.env.PORT ?? 5000;

if (process.env.NODE_ENV === "production") {
  const missing = ["MONGODB_URI", "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET"]
    .filter((key) => !process.env[key]?.trim());
  if (missing.length) throw new Error(`Missing configuration: ${missing.join(", ")}`);
  const { ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET } = process.env;
  if (ACCESS_TOKEN_SECRET.length < 32 || REFRESH_TOKEN_SECRET.length < 32 ||
      ACCESS_TOKEN_SECRET === REFRESH_TOKEN_SECRET) {
    throw new Error("Configure two distinct token secrets of at least 32 characters.");
  }
  if (!existsSync(new URL("../client/dist/index.html", import.meta.url))) {
    throw new Error("Build the frontend before starting Orbit in production.");
  }
}

// ── Boot sequence: connect DB first, then start HTTP server ──────────────
connectDB()
  .then(() => {
    const server = app.listen(PORT, () => {
      console.log(
        `🚀  Orbit API server running → http://localhost:${PORT}`
      );
      console.log(`📋  Environment: ${process.env.NODE_ENV ?? "development"}`);
    });

    // CRITICAL FIX 2: Actually turn the WebSocket engine on!
    initIO(server);

    // Graceful shutdown
    const shutdown = (signal) => {
      console.log(`\n⚠️  Received ${signal}. Shutting down gracefully...`);
      server.close(() => {
        console.log("✅  HTTP server closed.");
        process.exit(0);
      });
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  })
  .catch((err) => {
    console.error("❌  Failed to start server:", err.message);
    process.exit(1);
  });

// ── Process-level safety nets ─────────────────────────────────────────────
process.on("unhandledRejection", (reason, promise) => {
  console.error("⚠️  Unhandled Rejection at:", promise, "| reason:", reason);
  process.exit(1);
});

process.on("uncaughtException", (err) => {
  console.error("⚠️  Uncaught Exception:", err.message);
  process.exit(1);
});
