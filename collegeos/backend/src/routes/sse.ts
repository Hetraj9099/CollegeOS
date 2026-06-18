import { Router } from "express";
import type { Request, Response } from "express";
import { sseBus } from "../utils/sse-bus.js";

export const sseRoutes = Router();

/**
 * GET /api/events
 * Server-Sent Events endpoint. Keeps the connection alive and pushes
 * typed events to the client whenever data changes on the server.
 */
sseRoutes.get("/", (req: Request, res: Response) => {
  // Set SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // Disable Nginx buffering if behind proxy
  res.flushHeaders();

  // Send an initial "connected" event so the client knows it's live
  res.write(`data: ${JSON.stringify({ type: "connected" })}\n\n`);

  // Register this client
  sseBus.addClient(res);

  // Send a keepalive ping every 25 seconds to prevent proxy/firewall timeouts
  const keepalive = setInterval(() => {
    try {
      res.write(": keepalive\n\n");
    } catch {
      clearInterval(keepalive);
    }
  }, 25_000);

  // Clean up on client disconnect
  req.on("close", () => {
    clearInterval(keepalive);
    sseBus.removeClient(res);
  });
});
