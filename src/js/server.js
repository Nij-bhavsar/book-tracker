import { constants } from "node:fs";
import { access, copyFile, mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import jsonServer from "json-server";

const configuredDataDirectory = process.env.BOOK_TRACKER_DATA_DIR;
if (process.env.RENDER === "true" && !configuredDataDirectory) {
  console.error("Persistent storage is not configured. Set BOOK_TRACKER_DATA_DIR to your Render disk mount path (for example, /var/data).");
  process.exit(1);
}

// Keep local runtime data outside the repository so branch merges and pulls do
// not replace books with the tracked starter db.json file.
const dataDirectory = resolve(configuredDataDirectory || ".data");
const databasePath = join(dataDirectory, "db.json");
const seedDatabasePath = resolve(process.cwd(), "db.json");

await mkdir(dataDirectory, { recursive: true });
try {
  await access(databasePath);
} catch {
  try {
    await copyFile(seedDatabasePath, databasePath, constants.COPYFILE_EXCL);
    console.log(`Initialized persistent book data from ${seedDatabasePath}`);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
}

const server = jsonServer.create();
const router = jsonServer.router(databasePath);
function normalizeOrigin(value) {
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

const allowedOrigins = new Set([
  "https://book-tracker-sand-xi.vercel.app",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  ...(process.env.FRONTEND_ORIGIN || "").split(","),
].map(normalizeOrigin).filter(Boolean));

server.use((request, response, next) => {
  const origin = request.headers.origin;
  const originAllowed = !origin || allowedOrigins.has(normalizeOrigin(origin));

  if (origin && originAllowed) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Vary", "Origin");
  }

  if (request.method === "OPTIONS") {
    if (!originAllowed) return response.sendStatus(403);
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return response.status(204).end();
  }

  return next();
});

server.use(jsonServer.defaults({ noCors: true }));
server.use(router);

const port = Number(process.env.PORT) || 3000;
const listener = server.listen(port, "0.0.0.0", () => {
  console.log(`Book Tracker API listening on port ${port}; data file: ${databasePath}`);
});

process.on("SIGTERM", () => listener.close(() => process.exit(0)));
