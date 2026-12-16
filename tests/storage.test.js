import assert from "node:assert/strict";
import test, { afterEach, beforeEach } from "node:test";
import { loadSortPreference, saveSortPreference } from "../src/js/storage.js";

let values;
let originalStorage;

beforeEach(() => {
  values = new Map();
  originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
    },
  });
});

afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
  else delete globalThis.localStorage;
});

test("loads defaults and migrates old preference values", () => {
  assert.equal(loadSortPreference(), "recent");
  values.set("book-tracker-sort", "default");
  assert.equal(loadSortPreference(), "recent");
  values.set("book-tracker-sort", "rating");
  assert.equal(loadSortPreference(), "rating-desc");
});

test("saves and restores valid sort preferences, ignoring unknown values", () => {
  saveSortPreference("title-asc");
  assert.equal(loadSortPreference(), "title-asc");
  saveSortPreference("not-a-sort");
  assert.equal(loadSortPreference(), "title-asc");
  values.set("book-tracker-sort", "broken-value");
  assert.equal(loadSortPreference(), "recent");
});

test("falls back when browser storage throws", () => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem() { throw new Error("storage disabled"); },
      setItem() { throw new Error("storage disabled"); },
    },
  });
  assert.equal(loadSortPreference(), "recent");
  assert.doesNotThrow(() => saveSortPreference("rating-asc"));
});
