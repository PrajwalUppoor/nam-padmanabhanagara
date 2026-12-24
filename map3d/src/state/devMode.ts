/** Creator, admin and debugging tools are only for building the game: open with ?dev=1. */
export function isDevMode(): boolean {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).get("dev") === "1") return true;
  try { return localStorage.getItem("gtaDev") === "1"; } catch { return false; }
}
