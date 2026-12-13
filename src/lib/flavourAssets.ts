import { getFlavour, type FlavourId } from '../config/flavours';
import { sconeModelFor } from '../config/models';
import { canRender3d } from './capabilities';

/**
 * Loads what a flavour needs before it can be revealed: its stand-in photo,
 * decoded so it paints without a blank frame, and, where the flavour has a 3D
 * scone and the browser has WebGL 2, three.js and the model, parsed and ready
 * to draw. A model that fails to load fails the flavour over to its static
 * render. Each flavour loads once: repeated calls share the same promise.
 */

const pending = new Map<FlavourId, Promise<void>>();

export function preloadFlavour(flavour: FlavourId): Promise<void> {
    let loading = pending.get(flavour);

    if (!loading) {
        loading = Promise.all([decodeImage(getFlavour(flavour).photo), loadModel(flavour)]).then(() => undefined);
        pending.set(flavour, loading);

        // A failed load is forgotten, so a later hover or press can try again.
        loading.catch(() => pending.delete(flavour));
    }

    return loading;
}

function decodeImage(src: string): Promise<void> {
    const image = new Image();

    image.decoding = 'async';
    image.src = src;

    return image.decode();
}

/** Three.js comes as its own chunk, fetched with the first model; the model loads once and is shared. */
function loadModel(flavour: FlavourId): Promise<void> {
    const model = sconeModelFor(flavour);

    if (!model || !canRender3d()) {
        return Promise.resolve();
    }

    return import('../three/sconeViewer.js').then(({ loadSconeModel }) => loadSconeModel(model.src)).then(() => undefined);
}
