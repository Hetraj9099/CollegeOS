import type { Response } from "express";

export type SseEventType =
  | "semesters:changed"
  | "grades:changed"
  | "tasks:changed"
  | "calendar:changed"
  | "study:changed";

/**
 * Simple in-process pub/sub bus for Server-Sent Events.
 * Holds all currently connected SSE Response objects and broadcasts typed events.
 */
export const sseBus = {
  clients: new Set<Response>(),

  /**
   * Broadcast a typed event to all connected SSE clients.
   */
  emit(type: SseEventType, data?: unknown) {
    const payload = `data: ${JSON.stringify({ type, data: data ?? null })}\n\n`;
    for (const client of this.clients) {
      try {
        client.write(payload);
      } catch {
        // Client disconnected between set iteration — safe to skip
        this.clients.delete(client);
      }
    }
  },

  /**
   * Register a new SSE client connection.
   */
  addClient(res: Response) {
    this.clients.add(res);
  },

  /**
   * Remove a disconnected SSE client.
   */
  removeClient(res: Response) {
    this.clients.delete(res);
  }
};
