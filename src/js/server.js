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
server.use(jsonServer.defaults());
server.use(router);

const port = Number(process.env.PORT) || 3000;
const listener = server.listen(port, "0.0.0.0", () => {
  console.log(`Book Tracker API listening on port ${port}; data file: ${databasePath}`);
});

process.on("SIGTERM", () => listener.close(() => process.exit(0)));
