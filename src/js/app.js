import { createBook, deleteBook, getBooks, updateBook } from "./api.js";
import {
  addBookToList,
  createBookRecord,
  normalizeBookRecord,
  removeBookFromList,
  restoreBookAt,
  replaceBookInList,
  updateBookRecord,
  validateBookPayload,
} from "./books.js";
import { findCoverId } from "./covers.js";
import { focusCustomSelect, initCustomSelects, syncCustomSelect } from "./custom-select.js";
import { loadSortPreference, saveSortPreference } from "./storage.js";
import { clearFieldErrors, handleCoverImageError, renderBooks, renderGenreFilters, showBookSkeletons, showFieldErrors, showFormError, showLoading, showServerError, showUndoToast } from "./ui.js";

let books = [];
let activeFilter = "all";
let activeGenre = "all";
let searchQuery = "";
let editingId = null;
let editingBook = null;
let pendingDelete = null;
let currentFormStatus = "to-read";
initCustomSelects();
const sortSelect = document.querySelector("#sortSelect");
sortSelect.value = loadSortPreference();
syncCustomSelect(sortSelect);

const modal = document.querySelector("#modalBackdrop");
const form = document.querySelector("#bookForm");
const statusInput = document.querySelector("#statusInput");
const ratingInput = document.querySelector("#ratingInput");
const genreInput = document.querySelector("#genreInput");
const totalPagesInput = document.querySelector("#totalPagesInput");
const currentPageInput = document.querySelector("#currentPageInput");
const startDateInput = document.querySelector("#startDateInput");
const finishDateInput = document.querySelector("#finishDateInput");
const notesInput = document.querySelector("#notesInput");
const searchInput = document.querySelector("#searchInput");
const profileButton = document.querySelector("#profileButton");
const profileMenu = document.querySelector("#profileMenu");

function setProfileMenuOpen(isOpen) {
  profileMenu.hidden = !isOpen;
  profileButton.setAttribute("aria-expanded", String(isOpen));
}

profileButton.addEventListener("click", () => setProfileMenuOpen(profileMenu.hidden));
document.addEventListener("click", (event) => {
  if (!event.target.closest(".profile-wrap")) setProfileMenuOpen(false);
});

function refreshBooks() {
  if (activeGenre !== "all" && !books.some((book) => book.genre === activeGenre)) activeGenre = "all";
  renderGenreFilters(books, activeGenre);
  renderBooks(books, activeFilter, sortSelect.value, true, searchQuery, activeGenre);
}

async function resolveMissingBookCovers() {
  const unresolved = books.filter((book) => !book.isbn && !book.coverId);
  const matches = await Promise.all(unresolved.map(async (book) => ({ book, coverId: await findCoverId(book) })));
  let foundCover = false;
  for (const { book, coverId } of matches) {
    if (!coverId) continue;
    book.coverId = coverId;
    foundCover = true;
  }
  if (foundCover) refreshBooks();
}

function openModal(book = null) {
  editingId = book ? book.id : null;
  editingBook = book ? { ...book } : null;
  document.querySelector("#modalTitle").textContent = book ? "Edit book" : "Add a book";
  document.querySelector("#saveBtn").textContent = book ? "Save changes" : "Save book";
  document.querySelector("#titleInput").value = book?.title || "";
  document.querySelector("#authorInput").value = book?.author || "";
  statusInput.value = book?.status || "to-read";
  syncCustomSelect(statusInput);
  ratingInput.value = String(book?.rating || 0);
  syncCustomSelect(ratingInput);
  genreInput.value = book?.genre || "Other";
  syncCustomSelect(genreInput);
  totalPagesInput.value = String(book?.totalPages ?? "");
  currentPageInput.value = String(book?.currentPage ?? 0);
  startDateInput.value = book?.startDate || "";
  finishDateInput.value = book?.finishDate || "";
  notesInput.value = book?.notes || "";
  currentFormStatus = statusInput.value;
  clearFieldErrors();
  showFormError();
  updateRatingAvailability();
  updateStatusDates();
  modal.hidden = false;
  document.querySelector("#titleInput").focus();
}

function closeModal() {
  modal.hidden = true;
  form.reset();
  editingId = null;
  editingBook = null;
  clearFieldErrors();
  updateRatingAvailability();
}

function updateRatingAvailability() {
  const finished = statusInput.value === "finished";
  ratingInput.disabled = !finished;
  if (!finished) ratingInput.value = "0";
  syncCustomSelect(ratingInput);
}

function getToday() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function updateStatusDates(statusChanged = false) {
  const status = statusInput.value;
  let startDate = startDateInput.value;
  let finishDate = finishDateInput.value;

  if (statusChanged && status === "reading" && currentFormStatus !== "reading" && !startDate) startDate = getToday();
  if (status === "finished") {
    if (statusChanged && currentFormStatus !== "finished") {
      startDate ||= getToday();
      finishDate = getToday();
    }
    if (totalPagesInput.value) currentPageInput.value = totalPagesInput.value;
  } else {
    finishDate = "";
  }

  startDateInput.value = startDate;
  finishDateInput.value = finishDate;
  currentPageInput.readOnly = status === "finished";
  currentPageInput.max = totalPagesInput.value || "10000";
  currentFormStatus = status;
}

function focusFirstInvalidField(errors) {
  const firstName = Object.keys(errors)[0];
  const control = firstName ? form.elements.namedItem(firstName) : null;
  if (!control) return;
  if (control.tagName === "SELECT") focusCustomSelect(control);
  else control.focus();
}

document.querySelector("#addBtn").addEventListener("click", () => openModal());
document.querySelector("#closeModal").addEventListener("click", closeModal);
document.querySelector("#cancelBtn").addEventListener("click", closeModal);
statusInput.addEventListener("change", () => {
  updateRatingAvailability();
  updateStatusDates(true);
});
totalPagesInput.addEventListener("input", updateStatusDates);
searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value;
  refreshBooks();
});
document.querySelector("#genreFilters").addEventListener("click", (event) => {
  const button = event.target.closest("[data-genre]");
  if (!button) return;
  activeGenre = button.dataset.genre;
  refreshBooks();
});
modal.addEventListener("click", (event) => { if (event.target === modal) closeModal(); });
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!modal.hidden) closeModal();
  if (!profileMenu.hidden) {
    setProfileMenuOpen(false);
    profileButton.focus();
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = statusInput.value;
  const formData = {
    title: document.querySelector("#titleInput").value,
    author: document.querySelector("#authorInput").value,
    status,
    rating: status === "finished" ? Number(ratingInput.value) : 0,
    genre: genreInput.value,
    currentPage: Number(currentPageInput.value),
    totalPages: Number(totalPagesInput.value),
    startDate: startDateInput.value,
    finishDate: finishDateInput.value,
    notes: notesInput.value,
  };
  const validationErrors = validateBookPayload(formData);
  if (Object.keys(validationErrors).length) {
    showFormError();
    showFieldErrors(validationErrors);
    focusFirstInvalidField(validationErrors);
    return;
  }

  const saveButton = document.querySelector("#saveBtn");
  const wasEditing = editingId !== null;
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";
  showFormError();
  clearFieldErrors();
  try {
    if (wasEditing) {
      const existingBook = books.find((book) => String(book.id) === String(editingId));
      const updated = await updateBook(editingId, updateBookRecord(formData, existingBook));
      books = replaceBookInList(books, editingId, normalizeBookRecord(updated));
    } else {
      // POST the validated form data, then display the record returned by JSON Server.
      const createdBook = await createBook(createBookRecord(formData));
      books = addBookToList(books, normalizeBookRecord(createdBook));
    }
    closeModal();
    showServerError();
    refreshBooks();
    void resolveMissingBookCovers();
  } catch (error) {
    if (error.status === 400 && error.errors) {
      showFieldErrors(error.errors);
      focusFirstInvalidField(error.errors);
    } else {
      showFormError("Could not save the book. Check that the server is running and try again.");
    }
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = wasEditing ? "Save changes" : "Save book";
  }
});

function undoPendingDelete(pending) {
  if (pendingDelete !== pending) return;
  clearTimeout(pending.timer);
  pendingDelete = null;
  pending.dismissToast();
  books = restoreBookAt(books, pending.book, pending.index);
  showServerError();
  refreshBooks();
}

async function commitPendingDelete(pending) {
  if (pendingDelete !== pending) return;
  clearTimeout(pending.timer);
  pendingDelete = null;
  pending.dismissToast();
  try {
    await deleteBook(pending.book.id);
    showServerError();
  } catch {
    books = restoreBookAt(books, pending.book, pending.index);
    refreshBooks();
    showServerError("Could not delete that book. It has been restored to your library.");
  }
}

document.querySelector("#bookGrid").addEventListener("click", async (event) => {
  const emptyAction = event.target.closest("[data-empty-action]");
  if (emptyAction) {
    if (emptyAction.dataset.emptyAction === "add") {
      openModal();
    } else {
      activeFilter = "all";
      activeGenre = "all";
      searchQuery = "";
      searchInput.value = "";
      document.querySelectorAll(".tab").forEach((tab) => {
        const active = tab.dataset.filter === "all";
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-pressed", String(active));
      });
      refreshBooks();
    }
    return;
  }
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");
  if (editButton) {
    const book = books.find((item) => String(item.id) === editButton.dataset.edit);
    if (book) openModal(book);
  }
  if (deleteButton) {
    const book = books.find((item) => String(item.id) === deleteButton.dataset.delete);
    if (!book) return;
    if (pendingDelete) await commitPendingDelete(pendingDelete);
    const pending = { book, index: books.indexOf(book), timer: null, dismissToast: null };
    books = removeBookFromList(books, book.id);
    refreshBooks();
    pendingDelete = pending;
    pending.dismissToast = showUndoToast(book.title, () => undoPendingDelete(pending));
    pending.timer = setTimeout(() => { void commitPendingDelete(pending); }, 6000);
  }
});
document.querySelector("#bookGrid").addEventListener("error", handleCoverImageError, true);

document.querySelector("#retryBtn").addEventListener("click", loadBooks);

document.querySelectorAll(".tab").forEach((button) => button.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach((tab) => {
    const active = tab === button;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-pressed", String(active));
  });
  activeFilter = button.dataset.filter;
  refreshBooks();
}));
document.querySelectorAll(".tab").forEach((button) => button.setAttribute("aria-pressed", String(button.classList.contains("active"))));
sortSelect.addEventListener("change", () => {
  saveSortPreference(sortSelect.value);
  refreshBooks();
});

async function loadBooks() {
  const minimumLoadingMs = 400;
  const startedAt = performance.now();
  let loadFailed = false;
  showLoading(true);
  showBookSkeletons();
  showServerError();
  try {
    const result = await getBooks();
    if (!Array.isArray(result)) throw new Error("The server returned an invalid book list.");
    books = result.map(normalizeBookRecord);
  } catch {
    books = [];
    loadFailed = true;
  }

  const remainingMs = minimumLoadingMs - (performance.now() - startedAt);
  if (remainingMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, remainingMs));
  }

  if (loadFailed) {
    renderBooks(books, activeFilter, sortSelect.value, false, searchQuery, activeGenre);
    showServerError("Unable to load books from the configured service. It may be waking up; wait a moment and retry.");
  } else {
    refreshBooks();
    void resolveMissingBookCovers();
  }
  showLoading(false);
}

loadBooks();
