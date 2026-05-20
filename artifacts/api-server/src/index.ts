import { createServer } from "http";
import app from "./app";
import { setupGameServer } from "./gameServer";

// Default to 3004 for VPS deployment; Replit always sets PORT explicitly.
const rawPort = process.env["PORT"] ?? "3004";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const server = createServer(app);
setupGameServer(server);

server.listen(port, "0.0.0.0", () => {
  console.log(`[TURBO RACE] Server listening on port ${port}`);
});
