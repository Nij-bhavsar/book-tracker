import assert from "node:assert/strict";
import test from "node:test";
import {
  addBookToList,
  createBookRecord,
  getBookStats,
  getVisibleBooks,
  removeBookFromList,
  replaceBookInList,
  updateBookRecord,
  validateBookDetails,
} from "../src/js/books.js";

const sampleBooks = [
  { id: "a", title: "Zebra", author: "Writer A", status: "finished", rating: 5, createdAt: "2025-02-01T00:00:00.000Z" },
  { id: "b", title: "apple", author: "Writer B", status: "reading", rating: 0, createdAt: "2025-01-01T00:00:00.000Z" },
  { id: "c", title: "Middle", author: "Writer C", status: "to-read", rating: 0 },
  { id: "d", title: "No Rating", author: "Writer D", status: "finished", rating: 0 },
];

test("validates required details, status, and finished-book ratings", () => {
  assert.equal(validateBookDetails({ title: " A ", author: " B ", status: "reading", rating: 0 }), "");
  assert.match(validateBookDetails({ title: "  ", author: "B", status: "reading", rating: 0 }), /title and an author/);
  assert.match(validateBookDetails({ title: "A", author: "B", status: "paused", rating: 0 }), /valid reading status/);
  assert.match(validateBookDetails({ title: "A", author: "B", status: "finished", rating: 0 }), /rating from 1 to 5/);
  assert.match(validateBookDetails({ title: "A", author: "B", status: "finished", rating: 6 }), /rating from 1 to 5/);
});

test("prepares new and edited records without losing creation time", () => {
  const created = createBookRecord({ title: "  Book  ", author: " Writer ", status: "finished", rating: "4" });
  assert.deepEqual({ title: created.title, author: created.author, status: created.status, rating: created.rating }, {
    title: "Book", author: "Writer", status: "finished", rating: 4,
  });
  assert.ok(Number.isFinite(Date.parse(created.createdAt)));

  const updated = updateBookRecord({ title: "Updated", author: "Writer", status: "reading", rating: 0 }, created);
  assert.equal(updated.createdAt, created.createdAt);
  assert.equal(updated.rating, 0);
});

test("list helpers return updated copies", () => {
  const original = [sampleBooks[0]];
  const added = addBookToList(original, sampleBooks[1]);
  assert.equal(original.length, 1);
  assert.deepEqual(added.map((book) => book.id), ["b", "a"]);
  assert.equal(replaceBookInList(added, "a", { ...sampleBooks[0], title: "Changed" })[1].title, "Changed");
  assert.deepEqual(removeBookFromList(added, "b").map((book) => book.id), ["a"]);
});

test("calculates counts from the full list and averages rated finished books only", () => {
  assert.deepEqual(getBookStats(sampleBooks), {
    total: 4,
    toRead: 1,
    reading: 1,
    finished: 2,
    averageRating: 5,
    ratedFinishedCount: 1,
  });
});

test("filters by every status and sorts with legacy records and ties", () => {
  assert.equal(getVisibleBooks(sampleBooks, "all").length, 4);
  assert.deepEqual(getVisibleBooks(sampleBooks, "to-read").map((book) => book.id), ["c"]);
  assert.deepEqual(getVisibleBooks(sampleBooks, "reading").map((book) => book.id), ["b"]);
  assert.deepEqual(getVisibleBooks(sampleBooks, "finished").map((book) => book.id), ["a", "d"]);
  assert.deepEqual(getVisibleBooks(sampleBooks, "all", "recent").map((book) => book.id), ["a", "b", "c", "d"]);
  assert.deepEqual(getVisibleBooks(sampleBooks, "all", "oldest").map((book) => book.id), ["c", "d", "b", "a"]);
  assert.deepEqual(getVisibleBooks(sampleBooks, "all", "title-asc").map((book) => book.title), ["apple", "Middle", "No Rating", "Zebra"]);
  assert.deepEqual(getVisibleBooks(sampleBooks, "all", "title-desc").map((book) => book.title), ["Zebra", "No Rating", "Middle", "apple"]);
  assert.deepEqual(getVisibleBooks(sampleBooks, "all", "rating-desc").map((book) => book.id), ["a", "b", "c", "d"]);
  assert.deepEqual(getVisibleBooks(sampleBooks, "all", "rating-asc").map((book) => book.id), ["b", "c", "d", "a"]);
});
