import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

let dataDirectory;
let port;
let apiUrl;
let serverProcess;

async function getAvailablePort() {
  const probe = createServer();
  await new Promise((resolveListen, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolveListen);
  });
  const address = probe.address();
  await new Promise((resolveClose, reject) => probe.close((error) => error ? reject(error) : resolveClose()));
  return address.port;
}

async function startPersistentServer() {
  serverProcess = spawn(process.execPath, [resolve("src/server.js")], {
    env: { ...process.env, BOOK_TRACKER_DATA_DIR: dataDirectory, PORT: String(port), RENDER: "false" },
    stdio: "ignore",
    windowsHide: true,
  });
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (serverProcess.exitCode !== null || serverProcess.signalCode !== null) {
      throw new Error("Persistent JSON Server exited before it was ready.");
    }
    try {
      const response = await fetch(apiUrl);
      if (response.ok) return;
    } catch {
      // Wait for the server to bind its port.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 100));
  }
  throw new Error("Persistent JSON Server did not become ready.");
}

async function stopPersistentServer() {
  if (!serverProcess || serverProcess.exitCode !== null || serverProcess.signalCode !== null) return;
  const exited = once(serverProcess, "exit");
  serverProcess.kill();
  await exited;
}

before(async () => {
  dataDirectory = await mkdtemp(join(tmpdir(), "book-tracker-persist-"));
  await writeFile(join(dataDirectory, "db.json"), JSON.stringify({ books: [] }));
  port = await getAvailablePort();
  apiUrl = `http://127.0.0.1:${port}/books`;
  await startPersistentServer();
});

after(async () => {
  await stopPersistentServer();
  if (dataDirectory) await rm(dataDirectory, { recursive: true, force: true });
});

test("book data survives a JSON Server process restart when its database is on the persistent directory", async () => {
  const created = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Keep me", author: "Writer", status: "to-read", rating: 0 }),
  });
  assert.equal(created.status, 201);
  const savedBook = await created.json();

  await stopPersistentServer();
  await startPersistentServer();

  const restored = await fetch(apiUrl);
  assert.deepEqual(await restored.json(), [savedBook]);
});
