import { createBook, deleteBook, getBooks, updateBook } from "./api.js";
import { renderBooks, showBookSkeletons, showFormError, showLoading, showServerError } from "./ui.js";

let books = [];
let activeFilter = "all";
let editingId = null;
const SORT_PREFERENCE_KEY = "book-tracker-sort";
const sortSelect = document.querySelector("#sortSelect");
const sortOptions = new Set(["recent", "oldest", "title-asc", "title-desc", "rating-desc", "rating-asc"]);

function loadSortPreference() {
  try {
    const preference = localStorage.getItem(SORT_PREFERENCE_KEY);
    if (preference === "default") return "recent";
    if (preference === "rating") return "rating-desc";
    return sortOptions.has(preference) ? preference : "recent";
  } catch {
    return "recent";
  }
}

sortSelect.value = loadSortPreference();

const modal = document.querySelector("#modalBackdrop");
const form = document.querySelector("#bookForm");
const statusInput = document.querySelector("#statusInput");
const ratingInput = document.querySelector("#ratingInput");

function refreshBooks() {
  renderBooks(books, activeFilter, sortSelect.value);
}

function openModal(book = null) {
  editingId = book ? book.id : null;
  document.querySelector("#modalTitle").textContent = book ? "Edit book" : "Add a book";
  document.querySelector("#saveBtn").textContent = book ? "Save changes" : "Save book";
  document.querySelector("#titleInput").value = book?.title || "";
  document.querySelector("#authorInput").value = book?.author || "";
  statusInput.value = book?.status || "to-read";
  ratingInput.value = String(book?.rating || 0);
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
}

document.querySelector("#addBtn").addEventListener("click", () => openModal());
document.querySelector("#closeModal").addEventListener("click", closeModal);
document.querySelector("#cancelBtn").addEventListener("click", closeModal);
statusInput.addEventListener("change", updateRatingAvailability);
modal.addEventListener("click", (event) => { if (event.target === modal) closeModal(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !modal.hidden) closeModal(); });

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = statusInput.value;
  const rating = status === "finished" ? Number(ratingInput.value) : 0;
  const title = document.querySelector("#titleInput").value.trim();
  const author = document.querySelector("#authorInput").value.trim();

  if (!title || !author) {
    showFormError("Enter both a book title and an author.");
    (!title ? document.querySelector("#titleInput") : document.querySelector("#authorInput")).focus();
    return;
  }

  if (status === "finished" && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    showFormError("Choose a rating from 1 to 5 for a finished book.");
    ratingInput.focus();
    return;
  }

  const data = {
    title,
    author,
    status,
    rating,
  };
  const saveButton = document.querySelector("#saveBtn");
  const wasEditing = editingId !== null;
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";
  showFormError();
  try {
    if (wasEditing) {
      const updated = await updateBook(editingId, data);
      books = books.map((book) => String(book.id) === String(editingId) ? updated : book);
    } else {
      // POST the validated form data, then display the record returned by JSON Server.
      const createdBook = await createBook({ ...data, createdAt: new Date().toISOString() });
      books.unshift(createdBook);
    }
    closeModal();
    showServerError();
    refreshBooks();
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
      books = books.filter((item) => String(item.id) !== String(book.id));
      showServerError();
      refreshBooks();
    } catch {
      showServerError("Could not delete that book. Check that the server is running and try again.");
    }
  }
});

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
  try {
    localStorage.setItem(SORT_PREFERENCE_KEY, sortSelect.value);
  } catch {
    // Sorting still works when browser storage is unavailable.
  }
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
    showServerError("Unable to connect to the server. Start JSON Server with `npm run server`, then try again.");
  } else {
    refreshBooks();
  }
  showLoading(false);
}

loadBooks();
