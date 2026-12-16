const API_URL = "http://localhost:3000/books";
const covers = ["one", "two", "three", "four", "five", "six"];
let books = [];
let activeFilter = "all";
let editingId = null;

const grid = document.querySelector("#bookGrid");
const modal = document.querySelector("#modalBackdrop");
const form = document.querySelector("#bookForm");
const statusInput = document.querySelector("#statusInput");
const ratingInput = document.querySelector("#ratingInput");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function setError(message = "") {
  const error = document.querySelector("#errorNotice");
  error.textContent = message;
  error.hidden = !message;
}

function updateStats() {
  const finished = books.filter((book) => book.status === "finished");
  const average = finished.length
    ? finished.reduce((sum, book) => sum + (Number(book.rating) || 0), 0) / finished.length
    : 0;
  document.querySelector("#totalCount").textContent = books.length;
  document.querySelector("#toReadCount").textContent = books.filter((book) => book.status === "to-read").length;
  document.querySelector("#readingCount").textContent = books.filter((book) => book.status === "reading").length;
  document.querySelector("#finishedCount").textContent = finished.length;
  document.querySelector("#averageRating").innerHTML = `${average.toFixed(1)} <span>/ 5</span>`;
  const rounded = Math.round(average);
  document.querySelector("#averageStars").textContent = `${"★".repeat(rounded)}${"☆".repeat(5 - rounded)}`;
  document.querySelector("#averageStars").setAttribute("aria-label", finished.length ? `Average ${average.toFixed(1)} out of 5` : "No ratings yet");
}

function renderBooks() {
  let visible = books.filter((book) => activeFilter === "all" || book.status === activeFilter);
  if (document.querySelector("#sortSelect").value === "rating") {
    visible = [...visible].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
  }
  document.querySelector("#visibleCount").textContent = `${visible.length} ${visible.length === 1 ? "book" : "books"}`;
  grid.innerHTML = visible.length ? visible.map((book, index) => {
    const statusLabel = book.status === "to-read" ? "To read" : book.status === "reading" ? "Reading" : "Finished";
    const score = Number(book.rating) || 0;
    const rating = score
      ? `<span class="stars" aria-label="${score} out of 5 stars">${"★".repeat(score)}${"☆".repeat(5 - score)}</span>`
      : "Not rated";
    const cover = covers[index % covers.length];
    return `<article class="panel book">
      <div class="cover ${cover}" aria-hidden="true">${escapeHtml(book.title)}</div>
      <div class="book-info">
        <div class="book-top"><div><div class="book-title">${escapeHtml(book.title)}</div><div class="author">${escapeHtml(book.author)}</div></div><span class="status ${escapeHtml(book.status)}">${statusLabel}</span></div>
        <div class="book-bottom"><div class="rating">${rating}</div><div class="actions"><button class="icon-btn" type="button" title="Edit book" aria-label="Edit ${escapeHtml(book.title)}" data-edit="${escapeHtml(book.id)}">✎</button><button class="icon-btn" type="button" title="Delete book" aria-label="Delete ${escapeHtml(book.title)}" data-delete="${escapeHtml(book.id)}">⌫</button></div></div>
      </div></article>`;
  }).join("") : `<div class="empty"><strong>${books.length ? "No books here yet" : "Your library is ready"}</strong>${books.length ? "Try another filter or add a book to your library." : "Add your first book to start tracking your reading."}</div>`;
  updateStats();
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.status === 204 ? null : response.json();
}

function openModal(book = null) {
  editingId = book ? book.id : null;
  document.querySelector("#modalTitle").textContent = book ? "Edit book" : "Add a book";
  document.querySelector("#saveBtn").textContent = book ? "Save changes" : "Save book";
  document.querySelector("#titleInput").value = book?.title || "";
  document.querySelector("#authorInput").value = book?.author || "";
  statusInput.value = book?.status || "to-read";
  ratingInput.value = String(book?.rating || 0);
  document.querySelector("#formError").hidden = true;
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
  const formError = document.querySelector("#formError");
  if (status === "finished" && rating < 1) {
    formError.textContent = "Choose a rating from 1 to 5 for a finished book.";
    formError.hidden = false;
    return;
  }

  const data = {
    title: document.querySelector("#titleInput").value.trim(),
    author: document.querySelector("#authorInput").value.trim(),
    status,
    rating,
  };
  const saveButton = document.querySelector("#saveBtn");
  saveButton.disabled = true;
  saveButton.textContent = "Saving…";
  formError.hidden = true;
  try {
    if (editingId !== null) {
      const updated = await request(`${API_URL}/${encodeURIComponent(editingId)}`, { method: "PATCH", body: JSON.stringify(data) });
      books = books.map((book) => String(book.id) === String(editingId) ? updated : book);
    } else {
      const created = await request(API_URL, { method: "POST", body: JSON.stringify(data) });
      books.unshift(created);
    }
    closeModal();
    setError();
    renderBooks();
  } catch {
    formError.textContent = "Could not save the book. Check that the server is running and try again.";
    formError.hidden = false;
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = editingId !== null ? "Save changes" : "Save book";
  }
});

grid.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");
  if (editButton) {
    const book = books.find((item) => String(item.id) === editButton.dataset.edit);
    if (book) openModal(book);
  }
  if (deleteButton) {
    const book = books.find((item) => String(item.id) === deleteButton.dataset.delete);
    if (!book || !window.confirm(`Delete “${book.title}” from your library?`)) return;
    try {
      await request(`${API_URL}/${encodeURIComponent(book.id)}`, { method: "DELETE" });
      books = books.filter((item) => String(item.id) !== String(book.id));
      setError();
      renderBooks();
    } catch {
      setError("Could not delete that book. Check that the server is running and try again.");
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
  renderBooks();
}));
document.querySelector("#sortSelect").addEventListener("change", renderBooks);

async function loadBooks() {
  try {
    books = await request(API_URL);
    if (!Array.isArray(books)) throw new Error("Unexpected server response");
    renderBooks();
  } catch {
    setError("Unable to connect to the server. Start JSON Server with `npm run server`, then try again.");
    renderBooks();
  } finally {
    document.querySelector("#loadingNotice").hidden = true;
  }
}

loadBooks();
