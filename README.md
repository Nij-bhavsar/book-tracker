# Book Tracker
## This webpage is deployed in vercel.
Live : https://book-tracker-sand-xi.vercel.app/

A responsive reading dashboard for tracking a personal library. The frontend is plain JavaScript modules and CSS; book records are stored by JSON Server.

## Features

- Add, edit, and delete books with title, author, reading status, and finished-book rating.
- Automatically find book cover images from Open Library by exact title/author match after submission, with `src/assets/defaultposter.webp` as the fallback.
- Filter the library by all books, to read, reading, or finished.
- Sort by date added, title, or rating. The selected sort is saved in browser storage.
- View library counts and average rating across rated finished books.
- See loading skeletons, empty states, and server errors with a retry action. The initial GET retries transient errors for a waking hosted service.

## Run locally

Requires Node.js 18 or newer and npm.

1. Install dependencies:

   ```sh
   npm install
   ```

2. Start JSON Server in one terminal:

   ```sh
   npm run server
   ```

   It serves the local database at `http://localhost:3000/books`. Runtime data is stored in the ignored `.data/db.json` file, so Git merges and pulls do not replace it with starter data.

3. Serve the frontend from the project directory in another terminal:

   ```sh
   python -m http.server 8080
   ```

4. To use the local JSON Server, open `http://localhost:8080/?api=http://localhost:3000/books`. Without the `api` query parameter, the frontend uses the configured deployed service, even when the frontend itself is running on localhost. Opening the HTML directly as a `file://` URL may block JavaScript modules.

To rebuild the minified stylesheet after changing `src/css/input.css`:

```sh
npm run build
```

Use `npm run css` while developing to watch and rebuild CSS changes.

## Tests

Run the Node.js unit and integration tests:

```sh
npm test
```

The suite covers book validation and data helpers, filters and sorting, statistics, browser storage behavior, UI rendering and escaping, API request methods and retry behavior, JSON Server CRUD, and record persistence across a server restart. Integration tests use temporary databases separate from `db.json`.

### Browser smoke check

After starting the local frontend and API, check these interactions in a browser:

1. Refresh and confirm the grid loading status and skeleton cards appear.
2. Open the profile menu with the `N` button; close it by clicking outside and with Escape.
3. Add a book, try a whitespace-only title, then add a finished book with a rating.
4. Edit a book and verify its creation date sort position is preserved.
5. Cancel a delete confirmation, then confirm another deletion.
6. Try each status tab and sort option, then reload and check the selected sort persists.
7. Check the empty-library view and stop the API to check the server-error message.
8. Review the layout at desktop, tablet, and narrow mobile widths.

## Deployment

<<<<<<< HEAD
The frontend uses the deployed `/books` endpoint configured in `src/js/api.js` by default. Update `DEPLOYED_API_URL` there if the API service URL changes.
=======
The frontend uses the deployed service URL configured in `src/js/api.js` by default. It must point to the JSON Server resource endpoint ending in `/books`; update `DEPLOYED_API_URL` there if the API service URL changes.
>>>>>>> origin/main

### Keep Render book data across restarts

Render's normal service filesystem is temporary. To keep JSON Server's file-backed records across restarts and deploys:

1. Attach a Render persistent disk to the JSON Server web service with mount path `/var/data`.
2. Add the environment variable `BOOK_TRACKER_DATA_DIR=/var/data` to that service.
<<<<<<< HEAD
3. Add `FRONTEND_ORIGIN=https://book-tracker-sand-xi.vercel.app` to the service, without a trailing slash.
4. Set the service start command to `npm start` and redeploy.
=======
3. Add `FRONTEND_ORIGIN=https://book-tracker-sand-xi.vercel.app` to the service. Use the deployed frontend's origin without a trailing slash.
4. Set the service start command to `npm start` (not `json-server db.json`) and redeploy.
>>>>>>> origin/main

The `npm start` server writes its database to `$BOOK_TRACKER_DATA_DIR/db.json`. It copies the repository's empty `db.json` seed into the disk only when that file does not already exist, so restarts and redeploys do not replace saved records. After deployment, check the Render service logs for `data file: /var/data/db.json`. If they show another path, the service isn't using the persistent disk. Locally, `npm run server` uses `.data/db.json`; the folder is ignored by Git, so pulls won't replace it.

Render persistent disks are available on paid services; Free services do not support them. If this service must remain on the Free plan, a file-backed JSON Server cannot guarantee persistence. Use a persistent database service instead. See [Render persistent disk documentation](https://render.com/docs/disks).

Deploy the frontend as a static site served over HTTP or HTTPS. The frontend and API must be configured to allow cross-origin requests between their deployed origins.

## Project layout

```text
src/
  assets/
    defaultposter.webp Default image used when a real cover is unavailable
  css/
    input.css       Source styles
    output.css      Generated stylesheet loaded by index.html
  js/
    api.js          JSON Server HTTP requests
    app.js          Event handlers and application flow
    books.js        Book validation, list operations, filtering, sorting, and statistics
    covers.js       Open Library cover lookup and image URL selection
    storage.js      Saved sort preference
    ui.js           DOM rendering and loading/error states
  server.js         Persistent-disk-aware JSON Server entry point for npm start and npm run server
db.json             Local JSON Server data
tests/              Unit and disposable-server integration tests
```
