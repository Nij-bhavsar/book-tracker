import assert from "node:assert/strict";
import test, { after, before } from "node:test";

class MockElement {
  innerHTML = "";
  textContent = "";
  hidden = false;
  attributes = {};

  setAttribute(name, value) {
    this.attributes[name] = value;
  }
}

const selectors = [
  "#visibleCount", "#bookGrid", "#totalCount", "#toReadCount", "#readingCount",
  "#finishedCount", "#averageRating", "#averageStars", "#addBtn", "#sortSelect", "#retryBtn",
  "#errorNotice", "#errorMessage", "#formError",
];
let originalDocument;
let elements;
let tabs;
let ui;

before(async () => {
  originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  elements = new Map(selectors.map((selector) => [selector, new MockElement()]));
  tabs = [new MockElement(), new MockElement()];
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelector: (selector) => elements.get(selector) ?? null,
      querySelectorAll: (selector) => selector === ".tab" ? tabs : [],
    },
  });
  ui = await import("../src/js/ui.js");
});

after(() => {
  if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
  else delete globalThis.document;
});

test("renders the selected status and full-library statistics", () => {
  const books = [
    { id: "1", title: "Read book", author: "A", status: "reading", rating: 0 },
    { id: "2", title: "Finished", author: "B", status: "finished", rating: 4 },
  ];
  ui.renderBooks(books, "reading", "recent");
  assert.match(elements.get("#bookGrid").innerHTML, /Read book/);
  assert.doesNotMatch(elements.get("#bookGrid").innerHTML, />Finished</);
  assert.equal(elements.get("#visibleCount").textContent, "1 book");
  assert.equal(elements.get("#totalCount").textContent, 2);
  assert.equal(elements.get("#readingCount").textContent, 1);
  assert.equal(elements.get("#finishedCount").textContent, 1);
  assert.match(elements.get("#averageRating").innerHTML, /^4\.0/);
});

test("renders distinct empty-library and no-results messages", () => {
  ui.renderBooks([], "all");
  assert.match(elements.get("#bookGrid").innerHTML, /Your library is ready/);
  ui.renderBooks([{ id: "1", title: "A", author: "B", status: "reading", rating: 0 }], "finished");
  assert.match(elements.get("#bookGrid").innerHTML, /No books here yet/);
});

test("escapes book content before rendering it as HTML", () => {
  ui.renderBooks([{ id: "1", title: "<script>alert(1)</script>", author: "A & B", status: "to-read", rating: 0 }]);
  const markup = elements.get("#bookGrid").innerHTML;
  assert.doesNotMatch(markup, /<script>/);
  assert.match(markup, /&lt;script&gt;/);
  assert.match(markup, /A &amp; B/);
});

test("shows accessible grid loading status and skeleton cards", () => {
  ui.showLoading(true);
  ui.showBookSkeletons(2);
  assert.equal(elements.get("#bookGrid").attributes["aria-busy"], "true");
  assert.equal(elements.get("#addBtn").disabled, true);
  assert.equal(elements.get("#sortSelect").disabled, true);
  assert.equal(elements.get("#retryBtn").disabled, true);
  assert.ok(tabs.every((tab) => tab.disabled));
  assert.match(elements.get("#bookGrid").innerHTML, /role="status"/);
  assert.equal((elements.get("#bookGrid").innerHTML.match(/skeleton-book/g) ?? []).length, 2);
  ui.showLoading(false);
  assert.equal(elements.get("#bookGrid").attributes["aria-busy"], "false");
  assert.equal(elements.get("#addBtn").disabled, false);
  assert.equal(elements.get("#retryBtn").disabled, false);
  assert.ok(tabs.every((tab) => !tab.disabled));
});

test("shows and clears server and form errors accessibly", () => {
  ui.showServerError("Server unavailable");
  assert.equal(elements.get("#errorMessage").textContent, "Server unavailable");
  assert.equal(elements.get("#errorNotice").hidden, false);
  ui.showServerError();
  assert.equal(elements.get("#errorNotice").hidden, true);
  ui.showFormError("Enter a title");
  assert.equal(elements.get("#formError").textContent, "Enter a title");
  assert.equal(elements.get("#formError").hidden, false);
});
