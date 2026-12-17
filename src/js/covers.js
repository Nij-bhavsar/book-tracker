import { normalizeIsbn } from "./books.js";

const searchCache = new Map();

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function getCoverImageUrl(book) {
  const isbn = normalizeIsbn(book.isbn);
  if (isbn) {
    return `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn)}-M.jpg?default=false`;
  }
  if (book.coverId) {
    return `https://covers.openlibrary.org/b/id/${encodeURIComponent(book.coverId)}-M.jpg?default=false`;
  }
  return "./src/assets/defaultposter.webp";
}

export function findCoverId(book) {
  if (!book.title || !book.author) return Promise.resolve(null);
  const cacheKey = `${normalizeText(book.title)}|${normalizeText(book.author)}`;
  if (searchCache.has(cacheKey)) return searchCache.get(cacheKey);

  const search = (async () => {
    try {
      const params = new URLSearchParams({
        title: book.title,
        author: book.author,
        fields: "title,author_name,cover_i",
        limit: "10",
      });
      const response = await fetch(`https://openlibrary.org/search.json?${params}`);
      if (!response.ok) return null;
      const data = await response.json();
      const titleKey = normalizeText(book.title);
      const authorKey = normalizeText(book.author);
      const match = data.docs?.find((doc) => {
        if (!doc.cover_i || normalizeText(doc.title) !== titleKey) return false;
        return doc.author_name?.some((name) => normalizeText(name) === authorKey);
      });
      return match?.cover_i ?? null;
    } catch {
      return null;
    }
  })();

  searchCache.set(cacheKey, search);
  return search;
}
