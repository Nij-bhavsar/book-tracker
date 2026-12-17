import { getBookStats, getVisibleBooks } from "./books.js";
import { getCoverImageUrl } from "./covers.js";

const covers = ["one", "two", "three", "four", "five", "six"];
const DEFAULT_COVER_URL = "./src/assets/defaultposter.webp";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

export function showLoading(isLoading) {
  document.querySelector("#bookGrid").setAttribute("aria-busy", String(isLoading));
  document.querySelector("#addBtn").disabled = isLoading;
  document.querySelector("#sortSelect").disabled = isLoading;
  document.querySelector("#retryBtn").disabled = isLoading;
  document.querySelectorAll(".tab").forEach((tab) => { tab.disabled = isLoading; });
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
  document.querySelector("#errorMessage").textContent = message;
  error.hidden = !message;
}

export function showFormError(message = "") {
  const error = document.querySelector("#formError");
  error.textContent = message;
  error.hidden = !message;
}

export function handleCoverImageError(event) {
  const image = event.target;
  if (!image?.dataset?.fallbackSrc) return;
  image.src = image.dataset.fallbackSrc;
  image.alt = `Default cover for ${image.dataset.bookTitle || "book"}`;
  delete image.dataset.fallbackSrc;
}

function renderStats(books) {
  const stats = getBookStats(books);
  document.querySelector("#totalCount").textContent = stats.total;
  document.querySelector("#toReadCount").textContent = stats.toRead;
  document.querySelector("#readingCount").textContent = stats.reading;
  document.querySelector("#finishedCount").textContent = stats.finished;
  document.querySelector("#averageRating").innerHTML = `${stats.averageRating.toFixed(1)} <span>/ 5</span>`;
  const rounded = Math.round(stats.averageRating);
  const stars = document.querySelector("#averageStars");
  stars.textContent = `${"★".repeat(rounded)}${"☆".repeat(5 - rounded)}`;
  stars.setAttribute("aria-label", stats.ratedFinishedCount ? `Average ${stats.averageRating.toFixed(1)} out of 5` : "No ratings yet");
}

export function renderBooks(books, activeFilter = "all", sortBy = "recent", showEmptyState = true) {
  const visible = getVisibleBooks(books, activeFilter, sortBy);

  document.querySelector("#visibleCount").textContent = `${visible.length} ${visible.length === 1 ? "book" : "books"}`;
  const grid = document.querySelector("#bookGrid");
  if (visible.length === 0) {
    // Empty state differs depending on whether the library itself is empty or filtered.
    grid.innerHTML = !showEmptyState ? "" : books.length
      ? `<div class="empty"><strong>No books here yet</strong>Try another filter or add a book to your library.</div>`
      : `<div class="empty"><strong>Your library is ready</strong>Add your first book to start tracking your reading.</div>`;
    renderStats(books);
    return;
  }

  grid.innerHTML = visible.map((book, index) => {
    const statusLabel = book.status === "to-read" ? "To read" : book.status === "reading" ? "Reading" : "Finished";
    const score = Number(book.rating) || 0;
    const rating = score
      ? `<span class="stars" aria-label="${score} out of 5 stars">${"★".repeat(score)}${"☆".repeat(5 - score)}</span>`
      : "Not rated";
    const coverUrl = getCoverImageUrl(book);
    const hasRemoteCover = Boolean(book.isbn || book.coverId);
    const coverAlt = hasRemoteCover ? `Cover of ${book.title}` : `Default cover for ${book.title}`;
    const fallbackAttrs = hasRemoteCover
      ? `data-fallback-src="${DEFAULT_COVER_URL}" data-book-title="${escapeHtml(book.title)}"`
      : "";
    return `<article class="panel book">
      <div class="cover ${covers[index % covers.length]}"><img class="cover-image" src="${coverUrl}" alt="${escapeHtml(coverAlt)}" loading="lazy" ${fallbackAttrs}></div>
      <div class="book-info">
        <div class="book-top"><div><div class="book-title">${escapeHtml(book.title)}</div><div class="author">${escapeHtml(book.author)}</div></div><span class="status ${escapeHtml(book.status)}">${statusLabel}</span></div>
        <div class="book-bottom"><div class="rating">${rating}</div><div class="actions"><button class="icon-btn edit-btn" type="button" title="Edit book" aria-label="Edit ${escapeHtml(book.title)}" data-edit="${escapeHtml(book.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button><button class="icon-btn delete-btn" type="button" title="Delete book" aria-label="Delete ${escapeHtml(book.title)}" data-delete="${escapeHtml(book.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button></div></div>
      </div></article>`;
  }).join("");
  renderStats(books);
}
