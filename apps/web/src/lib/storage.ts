/** localStorage can throw (private mode, blocked storage); treat it as a best-effort convenience. */
export const storage = {
  get(key: string): string | null {
    try { return window.localStorage.getItem(key); } catch { return null; }
  },
  set(key: string, value: string) {
    try { window.localStorage.setItem(key, value); } catch { /* ignore */ }
  },
  remove(key: string) {
    try { window.localStorage.removeItem(key); } catch { /* ignore */ }
  },
};
export const LAST_WORKSPACE_KEY = "flowdesk:lastWorkspace";
