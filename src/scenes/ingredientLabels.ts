/**
 * Where the names of the floating ingredients go: each one beside its
 * ingredient, on the side away from the scone, joined to it by a short
 * leader line. Distances are shares of the 3D canvas's width, so the labels
 * keep their place as the canvas grows and shrinks. SconeViewer lays them out
 * every frame; keeping the sums here lets them be tested without a browser.
 */

/** The leader starts this far out from the middle of the ingredient, clear of its edge... */
export const LEADER_GAP = 0.04;
/** ...and the name starts this far out. */
export const LEADER_REACH = 0.085;
/** The labels fade in over the last part of the ingredients' entrance, once they have nearly settled. */
export const LABELS_FROM = 0.85;
/** The space between the end of the leader and the name, in pixels (the name's own offset in scone.css). */
export const NAME_GAP = 6;

export interface Leader {
    /** Which side of its ingredient the label sits on: away from the scone. */
    side: 'left' | 'right';
    /** Where the line starts and ends across the canvas, in pixels from its left. */
    from: number;
    to: number;
}

/** How far across the canvas a name may reach before it would leave the screen, and how wide the name is, in pixels. */
export interface Room {
    left: number;
    right: number;
    name: number;
}

/**
 * The leader shortens, down to nothing, where the full length would push the
 * name off the screen. Where even that would (the visitor has moved the
 * ingredient up against the edge), the name goes on the scone's side instead,
 * if it fits there.
 *
 * @param x where the ingredient floats across the canvas, in pixels from its left
 * @param middle where the scone's upright axis crosses the canvas
 * @param width the canvas's width
 */
export function leaderFor(x: number, middle: number, width: number, room?: Room): Leader {
    let side: Leader['side'] = x < middle ? 'left' : 'right';

    if (room) {
        const fitsLeft = x - LEADER_GAP * width - NAME_GAP - room.name >= room.left;
        const fitsRight = x + LEADER_GAP * width + NAME_GAP + room.name <= room.right;

        if (side === 'left' && !fitsLeft && fitsRight) {
            side = 'right';
        } else if (side === 'right' && !fitsRight && fitsLeft) {
            side = 'left';
        }
    }

    const from = x + (side === 'left' ? -1 : 1) * LEADER_GAP * width;
    let to = x + (side === 'left' ? -1 : 1) * LEADER_REACH * width;

    if (room && side === 'left') {
        to = Math.min(Math.max(to, room.left + room.name + NAME_GAP), from);
    } else if (room) {
        to = Math.max(Math.min(to, room.right - room.name - NAME_GAP), from);
    }

    return { side, from, to };
}

/** How visible the labels are, from 0 to 1, as the ingredients come out (appear runs from 0 to 1). */
export function labelOpacity(appear: number): number {
    return Math.min(Math.max((appear - LABELS_FROM) / (1 - LABELS_FROM), 0), 1);
}
