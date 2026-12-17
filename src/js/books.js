const VALID_STATUSES = new Set(["to-read", "reading", "finished"]);

export function normalizeIsbn(value = "") {
  return String(value ?? "").replace(/[\s-]/g, "").toUpperCase();
}

export function validateBookDetails({ title, author, status, rating }) {
  if (!String(title ?? "").trim() || !String(author ?? "").trim()) {
    return "Enter both a book title and an author.";
  }
  if (!VALID_STATUSES.has(status)) {
    return "Choose a valid reading status.";
  }
  if (status === "finished" && (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5)) {
    return "Choose a rating from 1 to 5 for a finished book.";
  }
  return "";
}

export function createBookRecord({ title, author, status, rating }) {
  return {
    title: title.trim(),
    author: author.trim(),
    status,
    rating: status === "finished" ? Number(rating) : 0,
    createdAt: new Date().toISOString(),
  };
}

export function updateBookRecord({ title, author, status, rating }, previousBook) {
  const updated = {
    title: title.trim(),
    author: author.trim(),
    status,
    rating: status === "finished" ? Number(rating) : 0,
  };
  if (previousBook?.createdAt) updated.createdAt = previousBook.createdAt;
  if (previousBook?.isbn) updated.isbn = normalizeIsbn(previousBook.isbn);
  if (previousBook?.coverId) updated.coverId = previousBook.coverId;
  return updated;
}

export function addBookToList(books, newBook) {
  return [newBook, ...books];
}

export function replaceBookInList(books, id, updatedBook) {
  return books.map((book) => String(book.id) === String(id) ? updatedBook : book);
}

export function removeBookFromList(books, id) {
  return books.filter((book) => String(book.id) !== String(id));
}

export function getBookStats(books) {
  const finished = books.filter((book) => book.status === "finished");
  const ratings = finished
    .map((book) => Number(book.rating))
    .filter((rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5);

  return {
    total: books.length,
    toRead: books.filter((book) => book.status === "to-read").length,
    reading: books.filter((book) => book.status === "reading").length,
    finished: finished.length,
    averageRating: ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : 0,
    ratedFinishedCount: ratings.length,
  };
}

export function getVisibleBooks(books, activeFilter = "all", sortBy = "recent") {
  const indexedBooks = books
    .filter((book) => activeFilter === "all" || book.status === activeFilter)
    .map((book, index) => ({ book, index }));
  const dateSort = sortBy === "recent" || sortBy === "oldest";
  const direction = sortBy === "recent" || sortBy === "rating-desc" || sortBy === "title-desc" ? -1 : 1;

  return indexedBooks.sort((a, b) => {
    if (dateSort) {
      const dateA = Date.parse(a.book.createdAt);
      const dateB = Date.parse(b.book.createdAt);
      const hasDateA = Number.isFinite(dateA);
      const hasDateB = Number.isFinite(dateB);
      if (hasDateA && hasDateB && dateA !== dateB) return (dateA - dateB) * direction;
      if (hasDateA !== hasDateB) {
        // Treat legacy records without timestamps as older than newly added books.
        const aFirst = sortBy === "recent" ? hasDateA : !hasDateA;
        return aFirst ? -1 : 1;
      }
    } else if (sortBy === "title-asc" || sortBy === "title-desc") {
      const titleOrder = String(a.book.title ?? "").localeCompare(String(b.book.title ?? ""), undefined, { sensitivity: "base" });
      if (titleOrder !== 0) return titleOrder * direction;
    } else if (sortBy === "rating-asc" || sortBy === "rating-desc") {
      const ratingOrder = (Number(a.book.rating) || 0) - (Number(b.book.rating) || 0);
      if (ratingOrder !== 0) return ratingOrder * direction;
    }
    return a.index - b.index;
  }).map(({ book }) => book);
}
