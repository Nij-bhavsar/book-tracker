const SORT_PREFERENCE_KEY = "book-tracker-sort";
const VALID_SORTS = new Set(["recent", "oldest", "title-asc", "title-desc", "rating-desc", "rating-asc"]);

export function loadSortPreference() {
  try {
    const preference = globalThis.localStorage.getItem(SORT_PREFERENCE_KEY);
    // Map values saved by earlier versions to the current option names.
    if (preference === "default") return "recent";
    if (preference === "rating") return "rating-desc";
    return VALID_SORTS.has(preference) ? preference : "recent";
  } catch {
    return "recent";
  }
}

export function saveSortPreference(preference) {
  if (!VALID_SORTS.has(preference)) return;
  try {
    globalThis.localStorage.setItem(SORT_PREFERENCE_KEY, preference);
  } catch {
    // Sorting remains usable when browser storage is unavailable.
  }
}
