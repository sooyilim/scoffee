/**
 * Where a still lands on screen when it is fitted into an area, as CSS
 * object-fit would place it. Scenes size a box to this rect so hotspots can be
 * positioned in percentages of the still.
 */

export interface Size {
    width: number;
    height: number;
}

export interface Rect {
    left: number;
    top: number;
    width: number;
    height: number;
}

export interface FocusPoint {
    x: number;
    y: number;
}

const CENTRE: FocusPoint = { x: 0.5, y: 0.5 };

/**
 * Fills the area and crops the overflow. The focus point is placed like CSS
 * object-position in percent: the point at focus.x of the image lines up with
 * focus.x of the area, so it stays in view and matches the server frame's crop.
 */
export function coverRect(image: Size, area: Size, focus: FocusPoint = CENTRE): Rect {
    const scale = Math.max(area.width / image.width, area.height / image.height);

    return placeScaled(image, area, scale, focus);
}

/** Fits the whole image inside the area, centred, leaving bars on two sides. */
export function containRect(image: Size, area: Size): Rect {
    const scale = Math.min(area.width / image.width, area.height / image.height);

    return placeScaled(image, area, scale, CENTRE);
}

function placeScaled(image: Size, area: Size, scale: number, focus: FocusPoint): Rect {
    const width = image.width * scale;
    const height = image.height * scale;

    return {
        left: (area.width - width) * clampUnit(focus.x),
        top: (area.height - height) * clampUnit(focus.y),
        width,
        height,
    };
}

function clampUnit(value: number): number {
    return Math.min(Math.max(value, 0), 1);
}
