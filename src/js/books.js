const VALID_STATUSES = new Set(["to-read", "reading", "finished"]);
export const ALLOWED_GENRES = Object.freeze([
  "Fiction", "Nonfiction", "Literary Fiction", "Contemporary Fiction", "Historical Fiction", "Classics",
  "Mystery", "Crime", "True Crime", "Thriller", "Suspense", "Romance", "Fantasy", "Epic Fantasy", "Science Fiction",
  "Speculative Fiction", "Magical Realism", "Dystopian", "Horror", "Paranormal", "Adventure", "Western", "War",
  "Urban Fiction", "LGBTQ+", "Humor & Satire", "Short Stories", "Poetry", "Drama",
  "Young Adult", "Children's", "Middle Grade", "Graphic Novel", "Comics", "Manga",
  "Mythology & Folklore", "African Literature", "Asian Literature", "Indigenous Literature", "Memoir", "Biography",
  "Autobiography", "History", "Philosophy", "Religion & Spirituality", "Self-help",
  "Personal Development", "Productivity", "Psychology", "Sociology", "Politics", "Science",
  "Nature & Environment", "Technology", "Business", "Economics", "Finance", "Education",
  "Travel", "Food & Cooking", "Art & Photography", "Architecture & Design", "Health & Fitness", "Medical",
  "Sports", "Parenting & Family", "Crafts & Hobbies", "Language & Linguistics", "Anthology", "Essays", "Reference", "Other",
]);

const DEFAULT_GENRE = "Other";

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function normalizeIsbn(value = "") {
  return String(value ?? "").replace(/[\s-]/g, "").toUpperCase();
}

export function normalizeBookRecord(book = {}) {
  const totalValue = Number(book.totalPages);
  const totalPages = Number.isInteger(totalValue) && totalValue >= 1 && totalValue <= 10000 ? totalValue : 1;
  const status = VALID_STATUSES.has(book.status) ? book.status : "to-read";
  const currentValue = Number(book.currentPage);
  const currentPage = status === "finished"
    ? totalPages
    : Number.isInteger(currentValue) && currentValue >= 0 && currentValue <= totalPages ? currentValue : 0;
  const migratedGenre = book.genre === "Self-Help" ? "Self-help" : book.genre;
  const genre = ALLOWED_GENRES.includes(migratedGenre) ? migratedGenre : DEFAULT_GENRE;
  const ratingValue = Number(book.rating);

  return {
    ...book,
    title: String(book.title ?? "").trim(),
    author: String(book.author ?? "").trim(),
    status,
    rating: status === "finished" && Number.isInteger(ratingValue) && ratingValue >= 1 && ratingValue <= 5 ? ratingValue : 0,
    genre,
    currentPage,
    totalPages,
    startDate: typeof book.startDate === "string" ? book.startDate : "",
    finishDate: typeof book.finishDate === "string" ? book.finishDate : "",
    notes: typeof book.notes === "string" ? book.notes : "",
  };
}

export function validateBookPayload({ title, author, status, rating, totalPages, currentPage, notes, genre, startDate = "", finishDate = "" } = {}) {
  const errors = {};
  const titleValue = typeof title === "string" ? title.trim() : "";
  const authorValue = typeof author === "string" ? author.trim() : "";
  const totalValue = String(totalPages ?? "").trim();
  const currentValue = String(currentPage ?? "").trim();
  const total = Number(totalValue);
  const current = Number(currentValue);

  if (!titleValue) errors.title = "Enter a book title.";
  else if (titleValue.length > 200) errors.title = "Title must be 200 characters or fewer.";

  if (!authorValue) errors.author = "Enter an author.";
  else if (authorValue.length > 120) errors.author = "Author must be 120 characters or fewer.";

  if (!VALID_STATUSES.has(status)) errors.status = "Choose a valid reading status.";

  if (status === "finished") {
    if (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5) {
      errors.rating = "Choose a rating from 1 to 5 for a finished book.";
    }
  } else if (rating !== undefined && rating !== null && rating !== "" && Number(rating) !== 0) {
    errors.rating = "Only finished books can have a rating.";
  }

  if (!totalValue || !Number.isInteger(total) || total < 1 || total > 10000) {
    errors.totalPages = "Enter a whole number from 1 to 10,000.";
  }
  if (!currentValue || !Number.isInteger(current) || current < 0 || current > total) {
    errors.currentPage = "Enter a whole number from 0 to the total page count.";
  }
  if (notes !== undefined && notes !== null && (typeof notes !== "string" || notes.length > 2000)) errors.notes = "Notes must be 2,000 characters or fewer.";
  if (!ALLOWED_GENRES.includes(genre)) errors.genre = "Choose a genre from the list.";

  const validDate = (value) => {
    if (!value) return true;
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };
  if (!validDate(startDate)) errors.startDate = "Choose a valid start date.";
  if (!validDate(finishDate)) errors.finishDate = "Choose a valid finish date.";

  return errors;
}

export function validateBookDetails(details) {
  return Object.values(validateBookPayload(details))[0] || "";
}

export function applyStatusDateRules(book, previousBook = null) {
  const updated = { ...book };
  const today = localDateString();

  if (updated.status === "finished") {
    updated.startDate = updated.startDate || previousBook?.startDate || today;
    updated.finishDate = previousBook?.status !== "finished"
      ? today
      : updated.finishDate || previousBook?.finishDate || today;
    updated.currentPage = Number(updated.totalPages);
  } else {
    updated.finishDate = "";
    if (updated.status === "reading" && previousBook?.status !== "reading" && !updated.startDate) {
      updated.startDate = today;
    }
  }
  return updated;
}

export function createBookRecord(data) {
  const record = applyStatusDateRules({
    title: String(data.title).trim(),
    author: String(data.author).trim(),
    status: data.status,
    rating: data.status === "finished" ? Number(data.rating) : 0,
    genre: data.genre,
    currentPage: Number(data.currentPage),
    totalPages: Number(data.totalPages),
    startDate: data.startDate || "",
    finishDate: data.finishDate || "",
    notes: data.notes || "",
    createdAt: new Date().toISOString(),
  });
  return record;
}

export function updateBookRecord(data, previousBook) {
  const updated = applyStatusDateRules({
    title: String(data.title).trim(),
    author: String(data.author).trim(),
    status: data.status,
    rating: data.status === "finished" ? Number(data.rating) : 0,
    genre: data.genre,
    currentPage: Number(data.currentPage),
    totalPages: Number(data.totalPages),
    startDate: data.startDate || "",
    finishDate: data.finishDate || "",
    notes: data.notes || "",
  }, previousBook);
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

export function restoreBookAt(books, book, index) {
  const restored = [...books];
  restored.splice(Math.max(0, Math.min(index, restored.length)), 0, book);
  return restored;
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

export function getVisibleBooks(books, activeFilter = "all", sortBy = "recent", searchQuery = "", activeGenre = "all") {
  const query = String(searchQuery ?? "").trim().toLocaleLowerCase();
  const indexedBooks = books
    .filter((book) => activeFilter === "all" || book.status === activeFilter)
    .filter((book) => activeGenre === "all" || book.genre === activeGenre)
    .filter((book) => !query
      || String(book.title ?? "").trim().toLocaleLowerCase().includes(query)
      || String(book.author ?? "").trim().toLocaleLowerCase().includes(query))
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
