const API_URL = "https://book-tracker-jupn.onrender.com/books";

/**
 * Fetch API overview: fetch() sends the HTTP request and returns a Promise.
 * Await it, check response.ok (HTTP errors do not reject fetch), then parse JSON.
 */
async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return response.status === 204 ? null : response.json();
}

// GET: fetch all books from the JSON Server API.
export function getBooks() {
  return request(API_URL);
}

export function createBook(book) {
  return request(API_URL, { method: "POST", body: JSON.stringify(book) });
}

export function updateBook(id, book) {
  return request(`${API_URL}/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(book),
  });
}

export function deleteBook(id) {
  return request(`${API_URL}/${encodeURIComponent(id)}`, { method: "DELETE" });
}
