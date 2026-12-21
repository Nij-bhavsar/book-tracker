const DEPLOYED_API_URL = "https://book-tracker-api-1.onrender.com/books";

function getApiUrl() {
  if (globalThis.BOOK_TRACKER_API_URL) return globalThis.BOOK_TRACKER_API_URL;
  const localOverride = new URLSearchParams(globalThis.location?.search ?? "").get("api");
  return localOverride || DEPLOYED_API_URL;
}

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
    let payload = {};
    try {
      payload = await response.json();
    } catch {
      // Keep the HTTP status even when the service does not return JSON.
    }
    const error = new Error(`Request failed with status ${response.status}`);
    error.status = response.status;
    error.errors = payload.errors;
    throw error;
  }

  return response.status === 204 ? null : response.json();
}

// GET: fetch all books from the JSON Server API.
export function getBooks() {
  return requestWithRetry(getApiUrl());
}

async function requestWithRetry(url, maxAttempts = 3) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await request(url);
    } catch (error) {
      const isServerError = !error.status || error.status >= 500;
      if (!isServerError || attempt === maxAttempts - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
    }
  }
}

export function createBook(book) {
  return request(getApiUrl(), { method: "POST", body: JSON.stringify(book) });
}

export function updateBook(id, book) {
  return request(`${getApiUrl()}/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(book),
  });
}

export function deleteBook(id) {
  return request(`${getApiUrl()}/${encodeURIComponent(id)}`, { method: "DELETE" });
}
