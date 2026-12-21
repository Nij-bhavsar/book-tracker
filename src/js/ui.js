import { ALLOWED_GENRES, getBookStats, getVisibleBooks } from "./books.js";
import { getCoverImageUrl } from "./covers.js";

const covers = ["one", "two", "three", "four", "five", "six"];
const DEFAULT_COVER_URL = "./src/assets/defaultposter.webp";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function formatCardDate(value) {
  if (!value) return "";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(date);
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

export function clearFieldErrors() {
  document.querySelectorAll(".field.has-error").forEach((field) => field.classList.remove("has-error"));
  document.querySelectorAll(".field-error").forEach((message) => message.remove());
  document.querySelectorAll("#bookForm [aria-invalid='true']").forEach((control) => control.removeAttribute("aria-invalid"));
  document.querySelectorAll("#bookForm [aria-describedby]").forEach((control) => control.removeAttribute("aria-describedby"));
}

export function showFieldErrors(errors = {}) {
  clearFieldErrors();
  for (const [name, message] of Object.entries(errors)) {
    const control = document.querySelector(`#bookForm [name="${CSS.escape(name)}"]`);
    const field = control?.closest(".field");
    if (!control || !field) continue;
    const error = document.createElement("span");
    error.className = "field-error";
    error.id = `${control.id}Error`;
    error.textContent = String(message);
    const visibleControl = field.querySelector(".custom-select-trigger") || control;
    visibleControl.setAttribute("aria-invalid", "true");
    visibleControl.setAttribute("aria-describedby", error.id);
    field.classList.add("has-error");
    field.append(error);
  }
}

export function showUndoToast(title, onUndo) {
  const region = document.querySelector("#toastRegion");
  region.replaceChildren();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  const message = document.createElement("span");
  message.textContent = `${title} was deleted`;
  const undoButton = document.createElement("button");
  undoButton.type = "button";
  undoButton.className = "toast-undo";
  undoButton.textContent = "Undo";
  undoButton.addEventListener("click", onUndo, { once: true });
  toast.append(message, undoButton);
  region.append(toast);
  return () => toast.remove();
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
  const readingSummary = document.querySelector("#readingSummary");
  readingSummary.textContent = `Your library has ${stats.total} ${stats.total === 1 ? "book" : "books"}: ${stats.reading} in progress, ${stats.toRead} waiting to read, and ${stats.finished} finished.`;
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

export function renderGenreFilters(books, activeGenre = "all") {
  const container = document.querySelector("#genreFilters");
  const genresInUse = new Set(books.map((book) => book.genre).filter((genre) => ALLOWED_GENRES.includes(genre)));
  const genres = ["all", ...ALLOWED_GENRES.filter((genre) => genresInUse.has(genre))];
  container.replaceChildren();
  for (const genre of genres) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `genre-chip${genre === activeGenre ? " active" : ""}`;
    button.dataset.genre = genre;
    button.setAttribute("aria-pressed", String(genre === activeGenre));
    button.textContent = genre === "all" ? "All genres" : genre;
    container.append(button);
  }
}

export function renderBooks(books, activeFilter = "all", sortBy = "recent", showEmptyState = true, searchQuery = "", activeGenre = "all") {
  const visible = getVisibleBooks(books, activeFilter, sortBy, searchQuery, activeGenre);

  document.querySelector("#visibleCount").textContent = `${visible.length} ${visible.length === 1 ? "book" : "books"}`;
  const grid = document.querySelector("#bookGrid");
  if (visible.length === 0) {
    const filtered = Boolean(searchQuery.trim() || activeGenre !== "all" || activeFilter !== "all");
    const emptyIcon = `<svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 5.5v16M8 7h8"/></svg>`;
    grid.innerHTML = !showEmptyState ? "" : books.length || searchQuery.trim()
      ? `<div class="empty">${emptyIcon}<strong>${filtered ? "No matches for your search" : "No books yet"}</strong><span>${filtered ? "Try changing your search or filters." : "Add a book to start tracking your reading."}</span>${filtered ? `<button class="secondary" type="button" data-empty-action="clear">Clear filters</button>` : `<button class="primary" type="button" data-empty-action="add">+ Add a book</button>`}</div>`
      : `<div class="empty">${emptyIcon}<strong>No books yet</strong><span>Add your first book to start tracking your reading.</span><button class="primary" type="button" data-empty-action="add">+ Add a book</button></div>`;
    renderStats(books);
    return;
  }

  grid.innerHTML = visible.map((book, index) => {
    const statusLabel = book.status === "to-read" ? "To read" : book.status === "reading" ? "Reading" : "Finished";
    const score = Number(book.rating) || 0;
    const rating = book.status !== "finished" ? "" : score
      ? `<span class="stars" aria-label="${score} out of 5 stars">${"★".repeat(score)}${"☆".repeat(5 - score)}</span>`
      : "Not rated";
    const coverUrl = getCoverImageUrl(book);
    const hasRemoteCover = Boolean(book.isbn || book.coverId);
    const coverAlt = hasRemoteCover ? `Cover of ${book.title}` : `Default cover for ${book.title}`;
    const fallbackAttrs = hasRemoteCover
      ? `data-fallback-src="${DEFAULT_COVER_URL}" data-book-title="${escapeHtml(book.title)}"`
      : "";
    const totalPages = Number(book.totalPages) || 1;
    const currentPage = book.status === "finished" ? totalPages : Math.min(Number(book.currentPage) || 0, totalPages);
    const progress = book.status === "to-read" ? null : book.status === "finished" ? 100 : Math.round((currentPage / totalPages) * 100);
    const progressMarkup = progress === null ? "" : `<div class="book-progress" role="progressbar" aria-label="Reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><div class="progress-copy"><span>Page ${currentPage} of ${totalPages}</span><span>${progress}%</span></div><div class="progress-track"><span style="width:${progress}%"></span></div></div>`;
    const startedDate = formatCardDate(book.startDate);
    const finishedDate = formatCardDate(book.finishDate);
    const addedDate = formatCardDate(book.createdAt);
    const dateText = book.status === "reading"
      ? (startedDate ? `Started ${startedDate}` : "")
      : book.status === "finished"
        ? [startedDate && `Started ${startedDate}`, finishedDate && `Finished ${finishedDate}`].filter(Boolean).join(" \u00b7 ")
        : (addedDate ? `Added ${addedDate}` : "");
    const dateMarkup = dateText ? `<p class="book-date">${escapeHtml(dateText)}</p>` : "";
    const notesMarkup = book.notes ? `<p class="book-notes">${escapeHtml(book.notes)}</p>` : "";
    return `<article class="panel book">
      <div class="cover ${covers[index % covers.length]}"><img class="cover-image" src="${escapeHtml(coverUrl)}" alt="${escapeHtml(coverAlt)}" loading="lazy" ${fallbackAttrs}></div>
      <div class="book-info">
        <div class="book-top"><div><div class="book-title">${escapeHtml(book.title)}</div><div class="author">${escapeHtml(book.author)}</div><span class="genre-tag">${escapeHtml(book.genre || "Other")}</span></div><span class="status ${escapeHtml(book.status)}">${statusLabel}</span></div>
        ${progressMarkup}${dateMarkup}${notesMarkup}
        <div class="book-bottom"><div class="rating">${rating}</div><div class="actions"><button class="icon-btn edit-btn" type="button" title="Edit book" aria-label="Edit ${escapeHtml(book.title)}" data-edit="${escapeHtml(book.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button><button class="icon-btn delete-btn" type="button" title="Delete book" aria-label="Delete ${escapeHtml(book.title)}" data-delete="${escapeHtml(book.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button></div></div>
      </div></article>`;
  }).join("");
  renderStats(books);
}
