/**
 * Every duration and delay in the experience, in seconds unless noted.
 * Nothing else in the codebase hard-codes a timing.
 *
 * walkIn and overviewMove drive the image fallback. When a clip plays, its own
 * length applies instead, and the door opens inside clip A. The walk-in follows
 * the visitor's scroll, so its clips take as long as the visitor does; a click
 * on the door plays them at their own speed. The panorama timings drive the
 * café overview's 360° view.
 */
export const TIMINGS = {
    /** How long the storefront rests before the door starts to pulse. */
    doorCueDelay: 1.2,
    /** The one-take walk-in from the door to the cabinet, as stills. */
    walkIn: 6.0,
    /** After a click on the door, clip A starts fast and eases to its own speed over this long: the montage push towards the door. */
    doorRamp: 1.4,
    /** Crossfade where clip A meets clip B (in clip time, so a slow scroll fades slowly), and where a clip hands over to its last still. */
    clipJoin: 0.25,
    /** The walk-in catches up with the visitor's scroll, covering about two thirds of the gap in this long, so a burst of scrolling glides rather than jumps. */
    walkFollow: 0.18,
    /** The bell fades out over its last stretch, so the trimmed sound never stops with a click. */
    bellFadeOut: 0.3,
    /** The beacon on the door and the cabinet sends out a new ring of light this often. */
    beaconPulse: 2.1,
    /** The cabinet's beacon moves to another random scone this often: two rings each. */
    sconeCueInterval: 4.2,
    /** The move from the cabinet to the overview and back, as stills. */
    overviewMove: 1.2,
    /** The 360° view starts loading this long after the cabinet appears, once the cabinet's own images have had the network to themselves. */
    panoramaPreloadDelay: 1.5,
    /** The 360° view still loading after this long counts as failed, and the doorway view stands in. */
    panoramaLoadTimeout: 10,
    /**
     * The cabinet in the 360° view unfolds into the front-facing cabinet still,
     * or folds back into the photo, over this long: the camera seems to drop to
     * the height of the shelf, or rise from it.
     */
    panoramaMorph: 1.3,
    /**
     * The 360° view's layer fades in over the cabinet still as the cabinet starts
     * to fold back, and out as it lands flat. Both show the same picture then, so
     * the fade only hides the change from one way of drawing it to the other.
     */
    panoramaFade: 0.2,
    /** Into the 360° view, once the cabinet has folded back: the camera pulls back from the cabinet and turns to the café. */
    panoramaReveal: 2.0,
    /** Out of the 360° view: the camera turns back to the cabinet before it unfolds. This is the longest turn; shorter ones take less. */
    panoramaReturn: 1.4,
    /** A flick keeps the view turning and slows it to a stop; it loses about two thirds of its speed in this long. */
    panoramaGlide: 0.35,
    /** An arrow key turns the view one step over this long. */
    panoramaKeyStep: 0.25,
    zoom: 1.2,
    /** Blur of the three pre-blurred cabinet layers, in px at the final zoom. */
    zoomBlurLevels: [4, 8, 14],
    /** The scone grows out of the cabinet over this long, and a 3D scone's layers split over this long too. */
    explode: 1.4,
    /** A 3D scone's layers start to split this long into the reveal, once it has grown out of the cabinet... */
    explodeDelay: 0.4,
    /** ...each layer this long after the one above. */
    explodeStagger: 0.08,
    cardDelay: 0.5,
    cardIn: 0.6,
    switchCollapse: 0.5,
    cardSwap: 0.4,
    switchExplode: 1.0,
    returnToCabinet: 0.9,
    /** With reduced motion, every camera move becomes a crossfade of this length. */
    reducedMotionFade: 0.3,
    /** A clip that refuses to play, or stops advancing this long, hands over to the image fallback. */
    playbackStallTimeout: 1.5,
    /** A flavour still loading after this long shows its static render, so nobody waits in Loading forever. */
    assetLoadTimeout: 10,
} as const;
