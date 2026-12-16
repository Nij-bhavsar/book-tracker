const covers = ["one", "two", "three", "four", "five", "six"];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

export function showLoading(isLoading) {
  document.querySelector("#bookGrid").setAttribute("aria-busy", String(isLoading));
}

export function showBookSkeletons(count = 6) {
  const grid = document.querySelector("#bookGrid");
  grid.innerHTML = `
    <div class="grid-loading" role="status">
      <span class="loading-spinner" aria-hidden="true"></span>
      <span class="grid-loading-copy"><strong>Loading your books</strong><span>Fetching your library...</span></span>
    </div>
    ${Array.from({ length: count }, () => `
    <article class="panel book skeleton-book" aria-hidden="true">
      <div class="skeleton-cover skeleton-shimmer"></div>
      <div class="book-info skeleton-info">
        <div class="skeleton-line skeleton-title skeleton-shimmer"></div>
        <div class="skeleton-line skeleton-author skeleton-shimmer"></div>
        <div class="skeleton-bottom"><div class="skeleton-line skeleton-rating skeleton-shimmer"></div><div class="skeleton-line skeleton-actions skeleton-shimmer"></div></div>
      </div>
    </article>`).join("")}`;
}

export function showServerError(message = "") {
  const error = document.querySelector("#errorNotice");
  error.textContent = message;
  error.hidden = !message;
}

export function showFormError(message = "") {
  const error = document.querySelector("#formError");
  error.textContent = message;
  error.hidden = !message;
}

function updateStats(books) {
  const finished = books.filter((book) => book.status === "finished");
  const ratings = finished
    .map((book) => Number(book.rating))
    .filter((rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5);
  const average = ratings.length
    ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
    : 0;
  document.querySelector("#totalCount").textContent = books.length;
  document.querySelector("#toReadCount").textContent = books.filter((book) => book.status === "to-read").length;
  document.querySelector("#readingCount").textContent = books.filter((book) => book.status === "reading").length;
  document.querySelector("#finishedCount").textContent = finished.length;
  document.querySelector("#averageRating").innerHTML = `${average.toFixed(1)} <span>/ 5</span>`;
  const rounded = Math.round(average);
  const stars = document.querySelector("#averageStars");
  stars.textContent = `${"★".repeat(rounded)}${"☆".repeat(5 - rounded)}`;
  stars.setAttribute("aria-label", ratings.length ? `Average ${average.toFixed(1)} out of 5` : "No ratings yet");
}

export function renderBooks(books, activeFilter = "all", sortBy = "recent", showEmptyState = true) {
  let visible = books.filter((book) => activeFilter === "all" || book.status === activeFilter);
  const indexedBooks = visible.map((book, index) => ({ book, index }));
  const dateSort = sortBy === "recent" || sortBy === "oldest";
  const direction = sortBy === "recent" || sortBy === "rating-desc" || sortBy === "title-desc" ? -1 : 1;
  visible = indexedBooks.sort((a, b) => {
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

  document.querySelector("#visibleCount").textContent = `${visible.length} ${visible.length === 1 ? "book" : "books"}`;
  const grid = document.querySelector("#bookGrid");
  if (visible.length === 0) {
    // Empty state differs depending on whether the library itself is empty or filtered.
    grid.innerHTML = !showEmptyState ? "" : books.length
      ? `<div class="empty"><strong>No books here yet</strong>Try another filter or add a book to your library.</div>`
      : `<div class="empty"><strong>Your library is ready</strong>Add your first book to start tracking your reading.</div>`;
    updateStats(books);
    return;
  }

  grid.innerHTML = visible.map((book, index) => {
    const statusLabel = book.status === "to-read" ? "To read" : book.status === "reading" ? "Reading" : "Finished";
    const score = Number(book.rating) || 0;
    const rating = score
      ? `<span class="stars" aria-label="${score} out of 5 stars">${"★".repeat(score)}${"☆".repeat(5 - score)}</span>`
      : "Not rated";
    return `<article class="panel book">
      <div class="cover ${covers[index % covers.length]}" aria-hidden="true">${escapeHtml(book.title)}</div>
      <div class="book-info">
        <div class="book-top"><div><div class="book-title">${escapeHtml(book.title)}</div><div class="author">${escapeHtml(book.author)}</div></div><span class="status ${escapeHtml(book.status)}">${statusLabel}</span></div>
        <div class="book-bottom"><div class="rating">${rating}</div><div class="actions"><button class="icon-btn" type="button" title="Edit book" aria-label="Edit ${escapeHtml(book.title)}" data-edit="${escapeHtml(book.id)}">✎</button><button class="icon-btn" type="button" title="Delete book" aria-label="Delete ${escapeHtml(book.title)}" data-delete="${escapeHtml(book.id)}">⌫</button></div></div>
      </div></article>`;
  }).join("");
  updateStats(books);
}
