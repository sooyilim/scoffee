import { FLAVOURS, type StillBox } from '../config/flavours';
import { STILLS } from '../config/scenes';
import { containRect, coverRect, type Rect, type Size } from '../lib/coverRect';

/**
 * Where each still sits on screen, and where the camera moves to. Every scene
 * layer is a full-viewport box with a transform origin at its top-left corner,
 * so a camera move is a translate and a scale, and a point on a still is the
 * still's rect plus a fraction of its size.
 */

/** Below this width, or on any portrait screen, the cabinet is fitted to the width with the shelf under it. */
export const NARROW_WIDTH = 768;

/** Room kept under the fitted cabinet for the shelf of flavour chips, and below that for Find us. */
const SHELF_SPACE = 88;
const FIND_US_SPACE = 64;
const SHELF_GAP = 8;

/** How much of the screen's width the chosen scone fills at the end of the zoom, and the limits of the zoom. */
const ZOOM_WIDTH_SHARE = 0.3;
const ZOOM_MIN_SCALE = 1.6;
const ZOOM_MAX_SCALE = 3.2;

export interface Point {
    x: number;
    y: number;
}

/** A camera position for a layer: translate, then scale from the top-left corner. */
export interface CameraTransform {
    x: number;
    y: number;
    scale: number;
}

export interface StageLayout {
    viewport: Size;
    /** "contain" when filling the screen would crop the shelf: the whole cabinet over a blurred copy of itself. */
    cabinetFit: 'cover' | 'contain';
    exterior: Rect;
    /** The view through the open door, where clip A ends and clip B starts. It stands in for the café overview when the 360° view cannot show. */
    doorway: Rect;
    cabinet: Rect;
    /** Top of the shelf of flavour chips under the fitted cabinet, or null when the cabinet fills the screen. */
    shelfTop: number | null;
}

/**
 * The camera at rest. Frozen, because GSAP writes into the vars it is given
 * (a timeline's set() adds its parent and duration): handed to GSAP as is,
 * every later copy would carry a finished timeline as its parent, and a set()
 * made from it would never run. Spread it into a fresh object instead.
 */
export const IDENTITY: Readonly<CameraTransform> = Object.freeze({ x: 0, y: 0, scale: 1 });

export function stageLayout(viewport: Size): StageLayout {
    const isNarrow = viewport.width < NARROW_WIDTH || viewport.height > viewport.width;
    const exterior = coverRect(STILLS.exterior, viewport, STILLS.exterior.focus);
    const doorway = coverRect(STILLS.doorway, viewport, STILLS.doorway.focus);

    if (!isNarrow) {
        const covered = coverRect(STILLS.cabinet, viewport, STILLS.cabinet.focus);

        // Filling the screen must not crop a scone off the shelf; on screens narrower than the still, fit it instead.
        if (keepsShelfInView(covered, viewport)) {
            return { viewport, cabinetFit: 'cover', exterior, doorway, cabinet: covered, shelfTop: null };
        }

        return { viewport, cabinetFit: 'contain', exterior, doorway, cabinet: containRect(STILLS.cabinet, viewport), shelfTop: null };
    }

    const room = { width: viewport.width, height: Math.max(viewport.height - SHELF_SPACE - FIND_US_SPACE, 0) };
    const cabinet = containRect(STILLS.cabinet, room);

    return { viewport, cabinetFit: 'contain', exterior, doorway, cabinet, shelfTop: cabinet.top + cabinet.height + SHELF_GAP };
}

/** True when every scone's hotspot on the cabinet still lies within the screen. */
function keepsShelfInView(cabinet: Rect, viewport: Size): boolean {
    return FLAVOURS.every(({ hotspot }) => {
        const left = cabinet.left + hotspot.x * cabinet.width;
        const right = cabinet.left + (hotspot.x + hotspot.width) * cabinet.width;

        return left >= 0 && right <= viewport.width;
    });
}

/** The centre of a box on a still, in screen pixels. */
export function centreOf(rect: Rect, box: StillBox): Point {
    return {
        x: rect.left + (box.x + box.width / 2) * rect.width,
        y: rect.top + (box.y + box.height / 2) * rect.height,
    };
}

/** Scales a layer about a fixed point on screen, which stays where it is. */
export function scaleAbout(point: Point, scale: number): CameraTransform {
    return { x: point.x * (1 - scale), y: point.y * (1 - scale), scale };
}

/** Scales a layer and moves it so a point ends up in the centre of the screen. */
export function centreOn(point: Point, scale: number, viewport: Size): CameraTransform {
    return {
        x: viewport.width / 2 - point.x * scale,
        y: viewport.height / 2 - point.y * scale,
        scale,
    };
}

/** Pushes the cabinet towards one scone: it grows to a share of the screen's width and moves to the centre. */
export function zoomTowards(layout: StageLayout, hotspot: StillBox): CameraTransform {
    const { viewport, cabinet } = layout;
    const fill = (viewport.width * ZOOM_WIDTH_SHARE) / (hotspot.width * cabinet.width);
    const scale = Math.min(Math.max(fill, ZOOM_MIN_SCALE), ZOOM_MAX_SCALE);

    return centreOn(centreOf(cabinet, hotspot), scale, viewport);
}

/** Inline position for a box sized to a still's rendered rect. */
export function rectStyle(rect: Rect): { left: number; top: number; width: number; height: number } {
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}
