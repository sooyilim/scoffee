import { Box3, DirectionalLight, Group, HemisphereLight, LoaderUtils, MathUtils, Matrix4, NeutralToneMapping, PerspectiveCamera, PMREMGenerator, Quaternion, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildIngredients } from './ingredientShapes.js';

/**
 * The 3D scone: loads a scone model and draws it split apart, turned and
 * floating, with its ingredients floating round it, on a transparent canvas.
 *
 * This module only draws, and says which ingredient is under a point and
 * where a drag would take it. SconeViewer.tsx decides how far each layer has
 * split, how far the ingredients have come out, how far the visitor has
 * turned the scone, where the ingredients are put down and when to draw. A model
 * has a top and a bottom layer, and optionally a middle one (LAYER_NAMES), and
 * an "explode" animation whose first and last keyframes are the together and
 * apart poses. Types are in sconeViewer.d.ts, because three ships without its
 * own.
 */

/** Top first: the order SconeViewer.tsx gives each layer's share of the split in. Two halves skip the middle. */
const LAYER_NAMES = ['layer_top', 'layer_middle', 'layer_bottom'];
const EXPLODE_CLIP = 'explode';
/** Vertical field of view in degrees: a long lens, so the scone keeps its shape. */
const FIELD_OF_VIEW = 24;
/** The camera looks down on the scone this far, in degrees, like a visitor at the counter. */
const CAMERA_ELEVATION = 14;
/** How much of the canvas the scone fills together (as it grows out of the cabinet), and the scone and its ingredients fill apart. */
const FILL_TOGETHER = 0.66;
const FILL_APART = 0.92;
/** Once apart, each layer bobs this far (metres) and rocks this far (degrees) over the period (seconds), a third of a period after the one above. */
const FLOAT_HEIGHT = 0.0008;
const FLOAT_TILT = 0.6;
const FLOAT_PERIOD = 4.2;
/** The ingredients come out one after another over the first half of their entrance, from this share of the way in, a little below. */
const INGREDIENT_STAGGER_SPAN = 0.5;
const INGREDIENT_START = 0.55;
const INGREDIENT_RISE = 0.012;
/** Once out, each ingredient bobs this far (metres) and sways this far (radians), over periods of a few seconds. */
const INGREDIENT_FLOAT_HEIGHT = 0.0016;
const INGREDIENT_SWAY = 0.12;
/** The ingredient the visitor points at in the list, or at or holds on the canvas, grows this much, easing this far towards it each frame. */
const POINTED_GROWTH = 0.22;
const POINTED_EASE = 0.15;
/**
 * Warm café light: a key from the front left, high enough to model the crust
 * but low enough not to wash out the crumb faces that look up at it; a rim
 * from behind on the right; and a soft fill from the room.
 */
const KEY_LIGHT = { color: 0xffdcb4, intensity: 2.3, direction: [-0.7, 0.75, 1] };
const RIM_LIGHT = { color: 0xffb47a, intensity: 1.8, direction: [0.9, 0.6, -0.8] };
const FILL_LIGHT = { sky: 0xfff0dc, ground: 0x4a2c1c, intensity: 0.7 };
/** Soft reflections from a neutral room, so the glaze on the top catches the light. */
const ENVIRONMENT_INTENSITY = 0.35;
const MAX_ANISOTROPY = 8;
const RADIANS_PER_DEGREE = Math.PI / 180;

/** Each model loads once: repeated calls share the same promise, and a failed load is forgotten so it can be tried again. */
const models = new Map();

/**
 * @param {string} url
 * @returns {Promise<import('./sconeViewer').SconeModel>}
 */
export function loadSconeModel(url) {
    let loading = models.get(url);

    if (!loading) {
        loading = fetchModel(url).then(readModel);
        models.set(url, loading);
        loading.catch(() => models.delete(url));
    }

    return loading;
}

/**
 * Asks the server every time whether the model has changed, which costs a
 * 304 when it hasn't. The server sends models without a cache lifetime, so a
 * browser would otherwise guess one and keep showing an old model for a while
 * after it is rebuilt. M7 replaces this with versioned URLs that cache for
 * a long time.
 *
 * @param {string} url
 */
async function fetchModel(url) {
    const response = await fetch(url, { cache: 'no-cache' });

    if (!response.ok) {
        throw new Error(`${url}: HTTP ${response.status}`);
    }

    return new GLTFLoader().parseAsync(await response.arrayBuffer(), LoaderUtils.extractUrlBase(url));
}

/**
 * @param {HTMLCanvasElement} canvas
 * @returns {import('./sconeViewer').SconeViewer}
 */
export function createSconeViewer(canvas) {
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    const scene = new Scene();
    const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.01, 10);
    const turntable = new Group();
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.04).texture;
    const centre = new Vector3();
    const ingredientLayer = new Group();
    let model = null;
    let ingredients = null;
    let together = null;
    let apart = null;
    let zone = null;
    let lastTime = null;
    const size = { width: 0, height: 0 };
    const raycaster = new Raycaster();

    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = NeutralToneMapping;
    renderer.setClearColor(0x000000, 0);
    room.dispose?.();
    pmrem.dispose();
    scene.environment = environment;
    scene.environmentIntensity = ENVIRONMENT_INTENSITY;
    scene.add(light(new DirectionalLight(KEY_LIGHT.color, KEY_LIGHT.intensity), KEY_LIGHT.direction));
    scene.add(light(new DirectionalLight(RIM_LIGHT.color, RIM_LIGHT.intensity), RIM_LIGHT.direction));
    scene.add(new HemisphereLight(FILL_LIGHT.sky, FILL_LIGHT.ground, FILL_LIGHT.intensity));
    turntable.add(ingredientLayer);
    scene.add(turntable);

    return {
        async setModel(next, ingredientKinds = []) {
            if (model) {
                turntable.remove(model.root);
            }

            ingredients?.dispose();
            ingredientLayer.clear();

            // A model is shared between viewers; take it from any other one first.
            next.root.removeFromParent();
            next.root.position.set(0, 0, 0);
            model = next;
            together = boundsAt(next, 0);
            apart = boundsAt(next, 1);
            // Turn about the scone's own upright axis, at the height of its middle.
            together.getCenter(centre);
            turntable.position.set(0, centre.y, 0);
            next.root.position.set(0, -centre.y, 0);
            turntable.add(next.root);
            sharpenTextures(next, Math.min(renderer.capabilities.getMaxAnisotropy(), MAX_ANISOTROPY));

            // The ingredients float round the middle of the scone apart, clear of it however wide it is; the camera
            // frames them with it once they are out.
            const middle = apart.getCenter(new Vector3());
            const sconeHalf = apart.getSize(new Vector3()).multiplyScalar(0.5);

            ingredients = buildIngredients(ingredientKinds, environment, sconeHalf.x);

            ingredientLayer.position.copy(middle).sub(turntable.position);
            ingredientLayer.add(...ingredients.items.map((item) => item.object));
            zone = null;

            if (ingredients.items.length > 0) {
                turntable.rotation.set(0, 0, 0);
                poseIngredients(ingredients.items, { appear: 1, time: 0, float: 0, step: 0, pointed: null, lifted: null });
                turntable.updateMatrixWorld(true);
                apart.union(new Box3().setFromObject(ingredientLayer));

                // The visitor may move a named ingredient anywhere in that frame, clear of the scone (ingredientDrag.ts).
                for (const item of ingredients.items) {
                    const half = new Box3().setFromObject(item.object).getSize(new Vector3()).multiplyScalar(0.5);

                    item.half = { x: half.x, y: half.y };
                }

                // As much room on either side of the scone as the side whose ingredients reach further, so any of
                // them can cross to the other side; the camera still frames the layout as it is.
                const across = Math.max(middle.x - apart.min.x, apart.max.x - middle.x);

                zone = {
                    frame: { min: { x: -across, y: apart.min.y - middle.y }, max: { x: across, y: apart.max.y - middle.y } },
                    scone: { x: sconeHalf.x, y: sconeHalf.y },
                };
            }

            // Compile the shaders now, so the first frame of the reveal does not wait on them.
            await renderer.compileAsync(scene, camera);
        },

        setSize(width, height, pixelRatio) {
            size.width = width;
            size.height = height;
            renderer.setPixelRatio(pixelRatio);
            renderer.setSize(width, height, false);
            camera.aspect = width / Math.max(height, 1);
            camera.updateProjectionMatrix();
        },

        render({ layers, appear, framing, turn, tilt = 0, time, float, pointed = null, lifted = null }) {
            if (!model) {
                return null;
            }

            const step = lastTime === null ? 0 : Math.min(Math.max(time - lastTime, 0), 0.1);

            lastTime = time;
            pose(model, layers, time, float);
            poseIngredients(ingredients?.items ?? [], { appear, time, float, step, pointed, lifted });
            turntable.rotation.set(tilt * RADIANS_PER_DEGREE, turn * RADIANS_PER_DEGREE, 0);
            placeCamera(camera, together, apart, framing);
            renderer.render(scene, camera);

            return {
                middle: toCanvas(turntable.getWorldPosition(new Vector3()), camera, size).x,
                anchors: (ingredients?.items ?? []).filter((item) => item.label).map((item) => ({ kind: item.kind, ...toCanvas(item.object.getWorldPosition(new Vector3()), camera, size) })),
            };
        },

        dragZone() {
            return zone;
        },

        ingredientAt(x, y) {
            // The named ingredient whose outline on the canvas holds the point; where two overlap, the one whose middle is nearer.
            let found = null;
            let nearest = Infinity;

            (ingredients?.items ?? []).forEach((item, index) => {
                if (!item.label || !item.object.visible) {
                    return;
                }

                const box = new Box3().setFromObject(item.object);
                const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((corner) =>
                    toCanvas(new Vector3(corner & 1 ? box.max.x : box.min.x, corner & 2 ? box.max.y : box.min.y, corner & 4 ? box.max.z : box.min.z), camera, size),
                );
                const left = Math.min(...corners.map((corner) => corner.x));
                const right = Math.max(...corners.map((corner) => corner.x));
                const top = Math.min(...corners.map((corner) => corner.y));
                const bottom = Math.max(...corners.map((corner) => corner.y));

                if (x < left || x > right || y < top || y > bottom) {
                    return;
                }

                const distance = Math.hypot(x - (left + right) / 2, y - (top + bottom) / 2);

                if (distance < nearest) {
                    nearest = distance;
                    found = { index, kind: item.kind, home: { x: item.home.x, y: item.home.y }, half: item.half };
                }
            });

            return found;
        },

        ingredientPoint(index, x, y) {
            const item = ingredients?.items[index];

            if (!item || size.width === 0 || size.height === 0) {
                return null;
            }

            // An ingredient moves across the screen at its own depth: on the plane through it, square to the layer's z.
            raycaster.setFromCamera(new Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), camera);

            const ray = raycaster.ray.clone().applyMatrix4(new Matrix4().copy(ingredientLayer.matrixWorld).invert());
            const along = Math.abs(ray.direction.z) < 1e-6 ? -1 : (item.home.z - ray.origin.z) / ray.direction.z;

            return along > 0 ? { x: ray.origin.x + ray.direction.x * along, y: ray.origin.y + ray.direction.y * along } : null;
        },

        moveIngredient(index, point) {
            const item = ingredients?.items[index];

            if (item) {
                item.home.x = point.x;
                item.home.y = point.y;
            }
        },

        dispose() {
            if (model) {
                turntable.remove(model.root);
            }

            ingredients?.dispose();
            environment.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
        },
    };
}

function readModel(gltf) {
    const clip = gltf.animations.find((animation) => animation.name === EXPLODE_CLIP);
    const layers = LAYER_NAMES.map((name) => gltf.scene.getObjectByName(name)).filter(Boolean);

    if (!clip || !gltf.scene.getObjectByName('layer_top') || !gltf.scene.getObjectByName('layer_bottom')) {
        throw new Error(`A scone model needs nodes named layer_top and layer_bottom (and optionally layer_middle), and an "${EXPLODE_CLIP}" animation.`);
    }

    // The together and apart poses are the clip's first and last keyframes.
    const poses = layers.map((layer) => {
        const position = clip.tracks.find((track) => track.name === `${layer.name}.position`)?.values;
        const rotation = clip.tracks.find((track) => track.name === `${layer.name}.quaternion`)?.values;

        return {
            fromPosition: position ? new Vector3().fromArray(position, 0) : layer.position.clone(),
            toPosition: position ? new Vector3().fromArray(position, position.length - 3) : layer.position.clone(),
            fromRotation: rotation ? new Quaternion().fromArray(rotation, 0) : layer.quaternion.clone(),
            toRotation: rotation ? new Quaternion().fromArray(rotation, rotation.length - 4) : layer.quaternion.clone(),
        };
    });

    return { root: gltf.scene, layers, poses, layerCount: layers.length };
}

/** Puts each layer part of the way from together to apart, then adds its float. */
function pose(model, amounts, time, float) {
    model.layers.forEach((layer, index) => {
        const { fromPosition, toPosition, fromRotation, toRotation } = model.poses[index];
        const amount = amounts[index] ?? 0;

        layer.position.lerpVectors(fromPosition, toPosition, amount);
        layer.quaternion.slerpQuaternions(fromRotation, toRotation, amount);

        if (float > 0) {
            const phase = (time / FLOAT_PERIOD + index / model.layers.length) * Math.PI * 2;

            layer.position.y += Math.sin(phase) * FLOAT_HEIGHT * float;
            layer.rotateZ(Math.cos(phase) * FLOAT_TILT * RADIANS_PER_DEGREE * float);
        }
    });
}

/**
 * Brings each ingredient out from near the scone to where it floats, one after
 * another, growing as it comes with a slight overshoot; then lets it bob and
 * sway, each to its own beat, and turn if it spins (the flour, the tea). The
 * one the visitor points at in the list, or points at or holds on the canvas
 * (lifted, by its index), grows a little; without the float, it grows at once.
 */
function poseIngredients(items, { appear, time, float, step, pointed, lifted }) {
    const stagger = items.length > 1 ? INGREDIENT_STAGGER_SPAN / (items.length - 1) : 0;
    const span = 1 - stagger * (items.length - 1);

    items.forEach((item, index) => {
        const { object, home, rotation, scale, spin, kind } = item;
        const amount = MathUtils.clamp((appear - index * stagger) / span, 0, 1);
        const travel = 1 - (1 - amount) ** 3;
        const phase = index * 1.7;
        const period = 4.8 + (index % 3) * 0.7;
        const beat = (time / period) * Math.PI * 2 + phase;
        const target = (kind !== null && kind === pointed) || index === lifted ? 1 : 0;

        item.growth = float > 0 ? (item.growth ?? 0) + (target - (item.growth ?? 0)) * POINTED_EASE : target;
        item.spun = (item.spun ?? 0) + spin * step * float;
        object.visible = amount > 0;
        object.position.copy(home).multiplyScalar(MathUtils.lerp(INGREDIENT_START, 1, travel));
        object.position.y += (travel - 1) * INGREDIENT_RISE + Math.sin(beat) * INGREDIENT_FLOAT_HEIGHT * float;
        object.rotation.set(rotation[0] + Math.sin(beat * 0.7) * INGREDIENT_SWAY * 0.5 * float, rotation[1] + Math.sin(beat * 0.5) * INGREDIENT_SWAY * float + item.spun, rotation[2] + Math.cos(beat * 0.6) * INGREDIENT_SWAY * 0.4 * float);
        object.scale.setScalar(Math.max(scale * overshoot(amount) * (1 + POINTED_GROWTH * item.growth), 0.0001));
    });
}

/** Where a point in the scene falls on the canvas, in CSS pixels from its top left. */
function toCanvas(point, camera, size) {
    point.project(camera);

    return { x: ((point.x + 1) / 2) * size.width, y: ((1 - point.y) / 2) * size.height };
}

/** Eases out past 1 and settles back, so an ingredient seems to pop into place. */
function overshoot(t) {
    const pull = 1.6;

    return 1 + (pull + 1) * (t - 1) ** 3 + pull * (t - 1) ** 2;
}

/** The model's bounds with every layer the same share of the way apart, measured on its own. */
function boundsAt(model, amount) {
    pose(model, model.layers.map(() => amount), 0, 0);
    model.root.updateMatrixWorld(true);

    return new Box3().setFromObject(model.root);
}

/** Frames the scone together or apart (or in between), from a little above, so it fills its share of the canvas. */
function placeCamera(camera, together, apart, framing) {
    const elevation = CAMERA_ELEVATION * RADIANS_PER_DEGREE;
    const target = together.getCenter(new Vector3()).lerp(apart.getCenter(new Vector3()), framing);
    const distance = MathUtils.lerp(distanceToFit(camera, together, FILL_TOGETHER), distanceToFit(camera, apart, FILL_APART), framing);

    camera.position.set(target.x, target.y + distance * Math.sin(elevation), target.z + distance * Math.cos(elevation));
    camera.lookAt(target);
}

/**
 * How far back the camera stands for the box to fill that share of the
 * canvas's height or width, whichever is tighter. Seen from a little above,
 * the box's depth adds to its height; the scone turns, so its width is its
 * widest side.
 */
function distanceToFit(camera, box, fill) {
    const size = box.getSize(new Vector3());
    const elevation = CAMERA_ELEVATION * RADIANS_PER_DEGREE;
    const across = Math.max(size.x, size.z);
    const tall = size.y * Math.cos(elevation) + size.z * Math.sin(elevation);
    const halfHeight = Math.tan((camera.fov * RADIANS_PER_DEGREE) / 2);
    const halfWidth = halfHeight * camera.aspect;

    return Math.max(tall / 2 / (halfHeight * fill), across / 2 / (halfWidth * fill)) + size.z / 2;
}

function light(directional, direction) {
    directional.position.fromArray(direction);

    return directional;
}

/** Textures stay crisp when the scone is seen at a slant. */
function sharpenTextures(model, anisotropy) {
    model.root.traverse((object) => {
        if (!object.isMesh) {
            return;
        }

        for (const material of [object.material].flat()) {
            for (const texture of [material.map, material.normalMap, material.roughnessMap, material.metalnessMap]) {
                if (texture && texture.anisotropy !== anisotropy) {
                    texture.anisotropy = anisotropy;
                    texture.needsUpdate = true;
                }
            }
        }
    });
}
