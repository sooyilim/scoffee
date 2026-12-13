/**
 * What the browser remembers about a visit, shared by the walkthrough and the
 * home page, which can open the café's door itself (src/cafeEntrance.ts).
 */

/** Session storage: set once the visitor has walked in, so the walkthrough then starts at the cabinet. */
export const VISITED_KEY = 'scoffee:visited';

/** Local storage: '1' once the visitor has muted the shop bell. */
export const MUTED_KEY = 'scoffee:muted';

/** Remembers that the visitor walked in. Storage can be missing or throw (private windows, blocked storage): the walk-in then simply plays again. */
export function rememberVisit(): void {
    try {
        window.sessionStorage.setItem(VISITED_KEY, '1');
    } catch {
        // Nothing to do: without storage, the next visit starts at the door.
    }
}

/** Whether the visitor has muted the bell. */
export function isBellMuted(): boolean {
    try {
        return window.localStorage.getItem(MUTED_KEY) === '1';
    } catch {
        return false;
    }
}
