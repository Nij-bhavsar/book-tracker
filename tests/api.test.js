import assert from "node:assert/strict";
import test, { afterEach, beforeEach } from "node:test";
import { createBook, deleteBook, getBooks, updateBook } from "../src/js/api.js";

let originalFetch;
let originalLocation;

beforeEach(() => {
  originalFetch = globalThis.fetch;
  originalLocation = Object.getOwnPropertyDescriptor(globalThis, "location");
  Object.defineProperty(globalThis, "location", {
    configurable: true,
    value: { hostname: "localhost", search: "?api=http://localhost:3000/books" },
  });
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalLocation) Object.defineProperty(globalThis, "location", originalLocation);
  else delete globalThis.location;
});

function respond(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

test("GET requests the local books endpoint and parses its JSON", async () => {
  const expected = [{ id: "1", title: "Test" }];
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "http://localhost:3000/books");
    assert.equal(options.method, undefined);
    return respond(expected);
  };
  assert.deepEqual(await getBooks(), expected);
});

test("POST sends the book as JSON", async () => {
  const book = { title: "Added", author: "Writer", status: "to-read", rating: 0 };
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "http://localhost:3000/books");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), book);
    assert.equal(options.headers["Content-Type"], "application/json");
    return respond({ ...book, id: "new-id" });
  };
  assert.equal((await createBook(book)).id, "new-id");
});

test("PUT encodes the id and sends the full edited book", async () => {
  const book = { title: "Edited", author: "Writer", status: "reading", rating: 0 };
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "http://localhost:3000/books/id%2Fwith%20space");
    assert.equal(options.method, "PUT");
    assert.deepEqual(JSON.parse(options.body), book);
    return respond({ ...book, id: "id/with space" });
  };
  assert.equal((await updateBook("id/with space", book)).title, "Edited");
});

test("DELETE uses the encoded book endpoint and accepts 204 responses", async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "http://localhost:3000/books/book-1");
    assert.equal(options.method, "DELETE");
    return respond(null, 204);
  };
  assert.equal(await deleteBook("book-1"), null);
});

test("rejects unsuccessful HTTP responses", async () => {
  globalThis.fetch = async () => respond({ message: "not found" }, 404);
  await assert.rejects(getBooks(), /status 404/);
});

test("retries transient server errors when loading books", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return calls === 1 ? respond({ message: "starting" }, 503) : respond([]);
  };
  assert.deepEqual(await getBooks(), []);
  assert.equal(calls, 2);
});

test("uses the deployed service by default, including on localhost", async () => {
  Object.defineProperty(globalThis, "location", { configurable: true, value: { hostname: "localhost", search: "" } });
  globalThis.fetch = async (url) => {
    assert.equal(url, "https://book-tracker-jupn.onrender.com/books");
    return respond([]);
  };
  assert.deepEqual(await getBooks(), []);
});
