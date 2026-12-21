# Book Tracker JavaScript Guide

This guide describes the current Book Tracker data model, page flow, browser modules, API behavior, and runtime storage. `index.html` loads `src/js/app.js`; the browser keeps the current list in memory and JSON Server is the source of truth for saved books.

## Overall flow

```mermaid
flowchart TD
    A[index.html loads app.js] --> B[Initialize custom selects and saved sort]
    B --> C[Show grid loading state]
    C --> D[GET /books through api.js]
    D --> E[Normalize records and render books, filters, and stats]
    E --> F[Look up missing covers in Open Library]
    G[Search, status tab, genre chip, or sort changes] --> H[Filter and sort with books.js]
    H --> E
    I[Add or edit form submitted] --> J[Client validation in books.js]
    J --> K[POST or PUT through api.js]
    K --> L[Server validates and stores the record]
    L --> E
    M[Delete clicked] --> N[Hide card and show 6-second Undo toast]
    N -->|Undo| O[Restore at prior list position]
    N -->|Timeout| P[DELETE through api.js]
```

## Book data

Book records include the original fields plus:

| Field | Meaning |
| --- | --- |
| `genre` | One of the allowed genres listed below. |
| `currentPage` | Current reading position, from 0 through `totalPages`. |
| `totalPages` | Whole number from 1 through 10,000. |
| `startDate` | ISO date (`YYYY-MM-DD`) set when reading starts. |
| `finishDate` | ISO date set when status becomes Finished. |
| `notes` | Optional notes, up to 2,000 characters. |

The allowed genres are defined once for application logic in `books.js` and mirrored in the form options in `index.html`: Fiction, Nonfiction, Literary Fiction, Contemporary Fiction, Historical Fiction, Classics, Mystery, Crime, True Crime, Thriller, Suspense, Romance, Fantasy, Epic Fantasy, Science Fiction, Speculative Fiction, Magical Realism, Dystopian, Horror, Paranormal, Adventure, Western, War, Urban Fiction, LGBTQ+, Humor & Satire, Short Stories, Poetry, Drama, Young Adult, Children's, Middle Grade, Graphic Novel, Comics, Manga, Mythology & Folklore, African Literature, Asian Literature, Indigenous Literature, Memoir, Biography, Autobiography, History, Philosophy, Religion & Spirituality, Self-help, Personal Development, Productivity, Psychology, Sociology, Politics, Science, Nature & Environment, Technology, Business, Economics, Finance, Education, Travel, Food & Cooking, Art & Photography, Architecture & Design, Health & Fitness, Medical, Sports, Parenting & Family, Crafts & Hobbies, Language & Linguistics, Anthology, Essays, Reference, and Other.

Older records are normalized with safe defaults: genre becomes `Other` when it is not in the allowed list, current page becomes 0 when missing or invalid, total pages becomes 1 when missing or invalid, and missing dates and notes become empty strings. Legacy `Self-Help` is migrated to `Self-help`. The server writes migrated records to its runtime database when it starts.

## Adding and editing a book

1. `openModal()` fills the form from an existing book or sets defaults for a new record. `closeModal()` resets it. Dates are read-only.
2. `updateRatingAvailability()` enables a rating only for Finished books. `updateStatusDates()` fills dates when status changes, clears `finishDate` when leaving Finished, and sets the current page to the total for Finished.
3. On submit, `app.js` collects title, author, status, rating, genre, page counts, dates, and notes. `validateBookPayload()` checks them before a request.
4. New records go through `createBookRecord()` and `createBook()` (POST). Edits go through `updateBookRecord()` and `updateBook()` (PUT). The server validates again and returns HTTP 400 with `{ "errors": { "field": "message" } }` for invalid data.
5. The UI displays each error below its field, marks the field invalid, and focuses the first invalid control. A successful response updates the in-memory list and redraws cards and statistics.

Validation rules: title is required, trimmed, and 1–200 characters; author is required, trimmed, and 1–120 characters; status must be To read, Reading, or Finished (stored as `to-read`, `reading`, or `finished`); a Finished book requires an integer rating from 1 to 5; page counts must be valid integers; notes may have at most 2,000 characters; genre must be in the allowed list. User text is escaped before it is put in card HTML; field messages and toast text use `textContent`.

## Searching, filtering, sorting, and stats

- `searchQuery` is updated on each search input event. `getVisibleBooks()` trims and lowercases it, then matches title or author. Status filter, genre filter, and sort are applied with the search.
- `renderGenreFilters()` shows “All genres” plus genres currently present in the library.
- Status tabs update `activeFilter`. The sort menu calls `saveSortPreference()` and sorting supports newest/oldest, title A–Z/Z–A, and rating high/low.
- `renderStats()` uses `getBookStats()` to show total, To read, Reading, Finished, and the average of valid Finished ratings.
- Cards show progress for Reading and Finished books. Reading percent is `currentPage / totalPages * 100`; Finished is 100%; To read has no progress bar. Cards also show status-specific dates, genre, a two-line notes preview, Finished ratings, and edit/delete controls.
- If there are no books or no filter matches, the grid displays an empty state. Its Add Book and Clear Filters actions use the existing modal and filter state.

## Delete and Undo

The grid click handler removes a selected card from the in-memory list immediately and calls `showUndoToast()`. The toast has `role="status"` and an Undo button. Clicking Undo cancels the timer and `restoreBookAt()` puts the book back at its previous underlying list index. If the six-second timer expires, `commitPendingDelete()` sends DELETE. If that request fails, the card is restored and an error is shown. No browser `confirm()` dialog is used.

## Book covers

`resolveMissingBookCovers()` finds books without an ISBN or cover ID and calls `findCoverId()` in `covers.js`. That function queries Open Library by title and author and accepts an exact normalized title and author match with a cover ID. `getCoverImageUrl()` builds the image URL. A missing match or failed image uses `src/assets/defaultposter.webp`.

Cover matches discovered during a page session are kept in memory and are not written back to JSON Server; the app can look them up again after reload. Existing `isbn` or `coverId` values are used directly.

## JavaScript files

### `src/js/app.js` — page controller

Owns the in-memory `books` array, active status and genre filters, search query, modal/edit state, and pending delete. It initializes custom selects and sort preference, binds form/profile/tab/search/grid events, and coordinates API requests with rendering. Key functions:

- `refreshBooks()` redraws genre chips and the filtered/sorted list.
- `resolveMissingBookCovers()` looks up covers and redraws if it finds any.
- `openModal()` and `closeModal()` control add/edit modal state.
- `updateRatingAvailability()`, `getToday()`, and `updateStatusDates()` handle status-dependent form state.
- `focusFirstInvalidField()` focuses the first invalid native input or custom select.
- `undoPendingDelete()` restores a pending deletion; `commitPendingDelete()` sends the DELETE request after the undo window.
- `loadBooks()` displays skeletons, loads records, normalizes them, and reports failures with a retry action.

### `src/js/books.js` — data rules and calculations

- `ALLOWED_GENRES` is the shared genre allowlist; `normalizeBookRecord()` migrates old fields and genre values.
- `validateBookPayload()` returns an object of field errors. `validateBookDetails()` remains a compatibility helper returning the first message.
- `applyStatusDateRules()` applies status dates and Finished page count. `createBookRecord()` and `updateBookRecord()` build normalized payloads; edit preserves creation time and existing cover metadata.
- `addBookToList()`, `replaceBookInList()`, `removeBookFromList()`, and `restoreBookAt()` manage in-memory list changes.
- `getBookStats()` computes dashboard numbers. `getVisibleBooks()` combines status, genre, title/author search, and stable sorting.
- `normalizeIsbn()` supports legacy ISBN cover records.

### `src/js/api.js` — browser HTTP client

`getApiUrl()` chooses `BOOK_TRACKER_API_URL`, then a `?api=` URL override, then the deployed `/books` endpoint. `request()` wraps `fetch`, parses JSON, and attaches server status and field errors to thrown errors. `getBooks()` retries transient network/server failures up to three times. `createBook()`, `updateBook()`, and `deleteBook()` send POST, PUT, and DELETE requests.

### `src/js/ui.js` — rendering and feedback

Renders loading skeletons, server/form errors, genre chips, stats, empty states, and book cards. `escapeHtml()` escapes dynamic book text inserted into card markup. `showFieldErrors()` creates field messages and accessibility attributes; `clearFieldErrors()` removes them. `showUndoToast()` builds an accessible Undo toast with DOM nodes and `textContent`. `handleCoverImageError()` switches a failed remote image to the default poster.

### `src/js/covers.js` — Open Library integration

`normalizeText()` folds accents and punctuation for exact matching. `findCoverId()` searches Open Library by title and author and caches each title/author promise for the current page session. `getCoverImageUrl()` chooses the ISBN URL, cover ID URL, or local default poster.

### `src/js/custom-select.js` — custom select menus

`initCustomSelects()` turns native selects into button/listbox controls while retaining each native select as the form value. `buildCustomSelect()` creates options and keyboard handling; `chooseOption()` updates the select and dispatches `change`; `syncCustomSelect()` reflects programmatic value/disabled changes; `focusCustomSelect()` supports validation focus. `openSelect()`, `closeSelect()`, `selectedOption()`, and `syncSelect()` are internal helpers.

### `src/js/storage.js` — sort preference

`loadSortPreference()` reads `book-tracker-sort` from browser local storage, maps older preference values, and defaults to `recent`. `saveSortPreference()` stores only supported sort keys and safely handles unavailable storage.

### `src/js/server.js` — JSON Server and validation

The Node entry point creates the runtime data directory, seeds it from repository `db.json` only if no runtime database exists, migrates old book fields, configures CORS and JSON parsing, validates POST/PUT/PATCH requests, applies server-side status-date rules, and starts JSON Server on Render's `PORT` or local port 3000. Its startup log prints the exact active database path.

## Where saved data lives

The browser's `books` array is temporary UI state. JSON Server is the source of truth for book CRUD. The tracked repository `db.json` is only the starter seed; live changes are not committed back to Git.

- Locally, the API writes `.data/db.json` (ignored by Git).
- On Render, set `BOOK_TRACKER_DATA_DIR` to the attached persistent disk mount, for example `/var/data`; the active file should then be `/var/data/db.json`.
- Render only preserves files under the attached disk's exact mount path. If no disk is attached, the runtime file can disappear on restart or deploy.

The sort choice is separate and stored in browser `localStorage`. Cover search results are currently in memory and can be looked up again after a reload.
