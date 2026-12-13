import type { StillBox } from './flavours';

export interface Still {
    src: string;
    width: number;
    height: number;
    alt: string;
    /** The point kept in view when the still is cropped to fill the screen, as fractions. */
    focus: { x: number; y: number };
}

export interface Clip {
    /** MP4 (H.264), muted on the page. */
    src: string;
    /** A 720p copy for narrow screens, where the full size would only cost data. */
    smallSrc?: string;
    width: number;
    height: number;
    /** Playback speed. After a click, the door clip starts faster and eases to this (TIMINGS.doorRamp). */
    rate: number;
}

export interface WalkInClips {
    /** Clip A: from the storefront through the opening door. Ends on the doorway view. */
    door: Clip;
    /** After a click on the door, how fast clip A starts, easing down to its own rate: the montage push towards the door. */
    doorRampFrom: number;
    /** Seconds into clip A when the door starts to open, and the bell strikes (BELL.strikeAt). */
    bellAt: number;
    /** Clip B: from the doorway, turning right to the cabinet. Ends on the front-facing cabinet. */
    toCabinet: Clip;
}

/**
 * The exterior is exported from resources/source/images/exterior_master.jpeg.
 * The front-facing cabinet is resources/source/images/cabinet_v4.png: the
 * approved render (public/images/cabinet.png) from the marble top down, under
 * the 360° photo's own counter, so the top is as bare as in the photo, with the
 * bottom shelf's name plaques painted out (cabinet_v3.png has them), since the
 * café sells only the scones on the top shelf (owner, 14 Nov). The
 * doorway view is public/images/walk_in.png.
 */
export const STILLS = {
    exterior: {
        src: '/experience/stills/exterior.jpg',
        width: 1920,
        height: 1080,
        alt: 'The Scoffee storefront: a wooden door under flowering orange vines, an open window into the café, and stools and bistro tables on the pavement.',
        focus: { x: 0.27, y: 0.5 },
    },
    doorway: {
        src: '/experience/stills/doorway-v2.jpg',
        width: 1670,
        height: 942,
        alt: 'Inside Scoffee from the doorway: brick arches, a reading nook with armchairs, and the lit pastry cabinet on the right.',
        focus: { x: 0.6, y: 0.55 },
    },
    overview: {
        src: '/experience/stills/overview.jpg',
        width: 1280,
        height: 722,
        alt: 'Inside Scoffee: brick arches, a reading nook with armchairs, a wall of lit flavour tiles, and the timber pastry cabinet.',
        focus: { x: 0.62, y: 0.55 },
    },
    cabinet: {
        src: '/experience/stills/cabinet.jpg',
        width: 1672,
        height: 941,
        alt: 'The pastry cabinet. On the top shelf, eight scones: Classic, Cranberry, Raisin, Oreo, Earl Grey, Matcha Cream Cheese, Chocolate Cream Cheese and Lemon Coffee.',
        focus: { x: 0.5, y: 0.45 },
    },
} as const satisfies Record<string, Still>;

/** A direction and zoom in the 360° view, in degrees: yaw turns right from the photo's centre column, pitch looks up from the horizon. */
export interface PanoramaView {
    yaw: number;
    pitch: number;
    /** 1 is the widest view; 2 shows the middle of it twice as large. */
    zoom: number;
}

export interface Panorama {
    /** A 2:1 equirectangular JPEG: the full circle across, from straight up to straight down. */
    src: string;
    width: number;
    height: number;
    alt: string;
    /** Facing the pastry cabinet in the photo: the cabinet still folds back into the photo's cabinet here on the way in, and unfolds from it here on the way back. */
    cabinetView: PanoramaView;
    /** Where the move from the cabinet comes to rest: the coffee bar's arch and the wall of scones. */
    arrivalView: PanoramaView;
    /** How wide the widest view is across a landscape screen. A portrait screen is held to maxVerticalFov from top to bottom instead. */
    horizontalFov: number;
    maxVerticalFov: number;
    /**
     * The view's top and bottom edges stay inside these latitudes, because the
     * generated photo warps near straight up and straight down. They must be
     * further apart than maxVerticalFov.
     */
    lookUp: number;
    lookDown: number;
    /** How far the visitor can zoom in from the widest view. */
    maxZoom: number;
}

/**
 * The café overview: a 360° photo the visitor looks around in. The web copy of
 * resources/source/images/pano_v19_4x.png (pano_v18 with the bottom shelf's
 * name plaques painted out, as on the cabinet still), at the largest size every WebGL 2
 * device in use can hold as one texture. Without WebGL 2, or if the photo does
 * not arrive, the doorway view stands in, which is where clip B played
 * backwards ends.
 */
export const PANORAMA: Panorama = {
    src: '/experience/stills/overview-pano.jpg',
    width: 4096,
    height: 2048,
    alt: 'Inside Scoffee, all the way round: a reading nook with armchairs under a brick arch, a green banquette with café tables, the coffee bar in a second brick arch, a wall display of the eight scones, an open window onto the garden, the front door, and the curved pastry cabinet.',
    cabinetView: { yaw: 75, pitch: -30, zoom: 1 },
    arrivalView: { yaw: 20, pitch: -6, zoom: 1 },
    horizontalFov: 90,
    maxVerticalFov: 80,
    lookUp: 60,
    lookDown: -60,
    maxZoom: 2,
};

/** A row of the cabinet still, and where it lies in the 360° photo. */
export interface PanoramaCabinetRow {
    /** The row, as a fraction of the still's height from the top. */
    v: number;
    /** The pitch, in degrees, at which the row lies in the photo at each of the cabinet's three yaws. */
    pitches: readonly [number, number, number];
}

/**
 * Where the front-facing cabinet still lies in the 360° photo, point for
 * point. The photo's shelves are the still's own pixels, bent round the curved
 * cabinet, so the move between the two views can carry every scone from one
 * to the other, and a click on the photo can find the scone under it.
 *
 * A row of the still lies along a smooth curve through its three pitches;
 * between rows, a point lies in proportion, and beyond the first and last row
 * the spacing carries on. Above the shelves the two views part: the photo
 * looks down on the marble top, which collapses into its front edge on the
 * still, and the still's background is the photo's own counter behind it,
 * blurred (resources/source/images/cabinet_v3.png).
 */
export interface PanoramaCabinet {
    /** The yaw, in degrees, at which the still's left edge, middle and right edge lie in the photo. */
    yaws: readonly [number, number, number];
    /** Rows of the still from top to bottom, each lower in the photo than the last. */
    rows: readonly PanoramaCabinetRow[];
    /** The cabinet itself on the still, from the marble top down: a click on it in the photo goes to the cabinet. */
    cabinet: StillBox;
}

/** The cabinet still's height in pixels, for giving its rows below. */
const STILL_ROWS = STILLS.cabinet.height;

/** Measured on pano_v18_4x.png, where the shelves of public/images/cabinet.png were pasted in. */
export const CABINET_IN_PANORAMA: PanoramaCabinet = {
    yaws: [20.011, 76.901, 126.335],
    rows: [
        // The counter behind the cabinet, with its machines: the still's blurred background.
        { v: 0, pitches: [7.728, 8.056, 9.936] },
        { v: 205 / STILL_ROWS, pitches: [-7.441, -7.114, -5.233] },
        // The marble top, seen from above in the photo, collapses into its edge on the still.
        { v: 212 / STILL_ROWS, pitches: [-21.292, -20.964, -19.083] },
        { v: 257 / STILL_ROWS, pitches: [-23.996, -23.668, -21.787] },
        // The rail with its light strip, then the shelves and the base: the same pixels in both views.
        { v: 282 / STILL_ROWS, pitches: [-24.193, -23.866, -21.985] },
        { v: 285 / STILL_ROWS, pitches: [-24.259, -23.932, -22.051] },
        { v: 320 / STILL_ROWS, pitches: [-26.922, -28.468, -23.395] },
        { v: 518 / STILL_ROWS, pitches: [-39.981, -41.526, -36.454] },
        { v: 765 / STILL_ROWS, pitches: [-54.71, -58.349, -52.633] },
        { v: 790 / STILL_ROWS, pitches: [-56.358, -59.998, -54.282] },
        { v: 1, pitches: [-66.317, -69.957, -64.24] },
    ],
    cabinet: { x: 0, y: 0.225, width: 1, height: 0.775 },
};

/** The door on the exterior still, which is the click target for Scene 01. */
export const DOOR: StillBox = { x: 0.19, y: 0.21, width: 0.148, height: 0.61 };

/** The pastry cabinet's glass front on the doorway still: the image fallback turns towards it. */
export const DOORWAY_CABINET: StillBox = { x: 0.575, y: 0.6, width: 0.35, height: 0.35 };

/**
 * Parts of the exterior still laid over the looping video, where the generated
 * loop garbles text that never moves: the chalkboard menu, the lettering on the
 * door's glass and the hanging banner.
 */
export const LOOP_STILL_PATCHES: readonly StillBox[] = [
    { x: 0.034, y: 0.5, width: 0.132, height: 0.39 },
    { x: 0.205, y: 0.31, width: 0.115, height: 0.3 },
    { x: 0.045, y: 0.26, width: 0.085, height: 0.195 },
];

/**
 * Web copies of the owner's takes in resources/source/video/, made with ffmpeg
 * (section 9 of PLAN.md has the commands). Each clip is null until delivered,
 * and its scene falls back to the stills. A new take gets a new file name (-v2,
 * -v3, ...), as does a changed still: the server sends no cache headers, so a
 * browser that kept the old file under the old name would go on showing it.
 *
 * TODO(placeholder): second takes (11 Nov), made from the doorway still as it
 * is now. Both are Kling 3.0 at 720p with the KlingAI watermark blurred out, so
 * wide screens get the 720p copy too, until clean 1080p downloads replace them.
 */
export const CLIPS: {
    /** The storefront in the breeze, looping behind the door. Its frame matches the exterior still. */
    exteriorLoop: Clip | null;
    walkIn: WalkInClips | null;
    /** Clip B played backwards: from the cabinet to the doorway view, when the 360° view cannot show. */
    toOverview: Clip | null;
} = {
    exteriorLoop: { src: '/experience/clips/exterior-loop.mp4', width: 1364, height: 768, rate: 1 },
    walkIn: {
        door: { src: '/experience/clips/door-v2.mp4', width: 1280, height: 720, rate: 1 },
        doorRampFrom: 1.6,
        bellAt: 1.9,
        toCabinet: { src: '/experience/clips/to-cabinet-v3.mp4', width: 1280, height: 720, rate: 1 },
    },
    toOverview: { src: '/experience/clips/to-overview-v3.mp4', width: 1280, height: 720, rate: 1 },
};

/**
 * The shop bell: the first 3 s of the owner's door_bell_sound_effect.mp3, as AAC.
 * strikeAt is just before the strike, 1.25 s in, after a near-silent lead-in.
 * The bell plays from there, so it strikes the moment the walk reaches the door
 * opening, however fast the visitor scrolls.
 */
export const BELL: { src: string; strikeAt: number } | null = { src: '/experience/audio/bell.m4a', strikeAt: 1.2 };
