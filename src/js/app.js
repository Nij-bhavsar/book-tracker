import { createBook, deleteBook, getBooks, updateBook } from "./api.js";
import {
  addBookToList,
  createBookRecord,
  removeBookFromList,
  replaceBookInList,
  updateBookRecord,
  validateBookDetails,
} from "./books.js";
import { findCoverId } from "./covers.js";
import { focusCustomSelect, initCustomSelects, syncCustomSelect } from "./custom-select.js";
import { loadSortPreference, saveSortPreference } from "./storage.js";
import { handleCoverImageError, renderBooks, showBookSkeletons, showFormError, showLoading, showServerError } from "./ui.js";

let books = [];
let activeFilter = "all";
let editingId = null;
initCustomSelects();
const sortSelect = document.querySelector("#sortSelect");
sortSelect.value = loadSortPreference();
syncCustomSelect(sortSelect);

const modal = document.querySelector("#modalBackdrop");
const form = document.querySelector("#bookForm");
const statusInput = document.querySelector("#statusInput");
const ratingInput = document.querySelector("#ratingInput");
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
  renderBooks(books, activeFilter, sortSelect.value);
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
  document.querySelector("#modalTitle").textContent = book ? "Edit book" : "Add a book";
  document.querySelector("#saveBtn").textContent = book ? "Save changes" : "Save book";
  document.querySelector("#titleInput").value = book?.title || "";
  document.querySelector("#authorInput").value = book?.author || "";
  statusInput.value = book?.status || "to-read";
  syncCustomSelect(statusInput);
  ratingInput.value = String(book?.rating || 0);
  syncCustomSelect(ratingInput);
  showFormError();
  updateRatingAvailability();
  modal.hidden = false;
  document.querySelector("#titleInput").focus();
}

function closeModal() {
  modal.hidden = true;
  form.reset();
  editingId = null;
  updateRatingAvailability();
}

function updateRatingAvailability() {
  const finished = statusInput.value === "finished";
  ratingInput.disabled = !finished;
  if (!finished) ratingInput.value = "0";
  syncCustomSelect(ratingInput);
}

document.querySelector("#addBtn").addEventListener("click", () => openModal());
document.querySelector("#closeModal").addEventListener("click", closeModal);
document.querySelector("#cancelBtn").addEventListener("click", closeModal);
statusInput.addEventListener("change", updateRatingAvailability);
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
  const rating = status === "finished" ? Number(ratingInput.value) : 0;
  const title = document.querySelector("#titleInput").value.trim();
  const author = document.querySelector("#authorInput").value.trim();
  const formData = { title, author, status, rating };
  const validationError = validateBookDetails(formData);
  if (validationError) {
    showFormError(validationError);
    if (!title) document.querySelector("#titleInput").focus();
    else if (!author) document.querySelector("#authorInput").focus();
    else focusCustomSelect(ratingInput);
    return;
  }

  const saveButton = document.querySelector("#saveBtn");
  const wasEditing = editingId !== null;
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";
  showFormError();
  try {
    if (wasEditing) {
      const existingBook = books.find((book) => String(book.id) === String(editingId));
      const updated = await updateBook(editingId, updateBookRecord(formData, existingBook));
      books = replaceBookInList(books, editingId, updated);
    } else {
      // POST the validated form data, then display the record returned by JSON Server.
      const createdBook = await createBook(createBookRecord(formData));
      books = addBookToList(books, createdBook);
    }
    closeModal();
    showServerError();
    refreshBooks();
    void resolveMissingBookCovers();
  } catch {
    showFormError("Could not save the book. Check that the server is running and try again.");
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = wasEditing ? "Save changes" : "Save book";
  }
});

document.querySelector("#bookGrid").addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");
  if (editButton) {
    const book = books.find((item) => String(item.id) === editButton.dataset.edit);
    if (book) openModal(book);
  }
  if (deleteButton) {
    const book = books.find((item) => String(item.id) === deleteButton.dataset.delete);
    if (!book || !window.confirm(`Delete "${book.title}" from your library?`)) return;
    try {
      await deleteBook(book.id);
      books = removeBookFromList(books, book.id);
      showServerError();
      refreshBooks();
    } catch {
      showServerError("Could not delete that book. Check that the server is running and try again.");
    }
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
    books = result;
  } catch {
    books = [];
    loadFailed = true;
  }

  const remainingMs = minimumLoadingMs - (performance.now() - startedAt);
  if (remainingMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, remainingMs));
  }

  if (loadFailed) {
    renderBooks(books, activeFilter, sortSelect.value, false);
    showServerError("Unable to load books from the configured service. It may be waking up; wait a moment and retry.");
  } else {
    refreshBooks();
    void resolveMissingBookCovers();
  }
  showLoading(false);
}

loadBooks();
