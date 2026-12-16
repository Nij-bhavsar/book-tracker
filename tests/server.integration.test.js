import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";

let serverProcess;
let databasePath;
let apiUrl;

before(async () => {
  databasePath = join(tmpdir(), `book-tracker-test-${randomUUID()}.json`);
  await writeFile(databasePath, JSON.stringify({ books: [] }), { flag: "wx" });

  const portProbe = createServer();
  await new Promise((resolveListen, reject) => {
    portProbe.once("error", reject);
    portProbe.listen(0, "127.0.0.1", resolveListen);
  });
  const { port } = portProbe.address();
  await new Promise((resolveClose, reject) => portProbe.close((error) => error ? reject(error) : resolveClose()));
  apiUrl = `http://127.0.0.1:${port}/books`;

  const cliPath = resolve("node_modules/json-server/lib/cli/bin.js");
  serverProcess = spawn(process.execPath, [cliPath, databasePath, "--host", "127.0.0.1", "--port", String(port)], {
    stdio: "ignore",
    windowsHide: true,
  });

  let ready = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (serverProcess.exitCode !== null) throw new Error("Disposable JSON Server exited before it was ready.");
    try {
      const response = await fetch(apiUrl);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      // The server needs a short time to bind its port.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 100));
  }
  assert.equal(ready, true, "Disposable JSON Server should start");
});

after(async () => {
  if (serverProcess && serverProcess.exitCode === null) {
    const exited = once(serverProcess, "exit");
    serverProcess.kill();
    await Promise.race([exited, new Promise((resolveDelay) => setTimeout(resolveDelay, 2000))]);
  }
  if (databasePath) await unlink(databasePath).catch(() => {});
});

test("JSON Server supports GET, POST, PUT, and DELETE on an isolated database", async () => {
  const initial = await fetch(apiUrl);
  assert.deepEqual(await initial.json(), []);

  const created = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "New book", author: "Writer", status: "to-read", rating: 0, createdAt: "2026-01-01T00:00:00.000Z" }),
  });
  assert.equal(created.status, 201);
  const createdBook = await created.json();
  assert.ok(createdBook.id);

  const updated = await fetch(`${apiUrl}/${createdBook.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Edited book", author: "Writer", status: "finished", rating: 5, createdAt: createdBook.createdAt }),
  });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).title, "Edited book");

  const afterUpdate = await fetch(apiUrl);
  assert.equal((await afterUpdate.json()).length, 1);
  const deleted = await fetch(`${apiUrl}/${createdBook.id}`, { method: "DELETE" });
  assert.equal(deleted.status, 200);
  assert.deepEqual(await (await fetch(apiUrl)).json(), []);
});
