/**
 * True when the page was opened through a view-only share link: the share server injects the flag into index.html.
 * The app then shows only the Dashboard, History and Trophies, without the tutor or anything that changes data
 * (the server refuses those requests on that port anyway).
 */
export const READ_ONLY = (window as unknown as { __PREP_READ_ONLY__?: boolean }).__PREP_READ_ONLY__ === true;
