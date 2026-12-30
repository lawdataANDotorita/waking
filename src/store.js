// localStorage can be missing or blocked (private windows, embedded pages); the game must not care.
export const load = k => { try { return localStorage.getItem('wakeling.' + k); } catch { return null; } };
export const save = (k, v) => { try { localStorage.setItem('wakeling.' + k, v); } catch { /* fine, just not remembered */ } };
