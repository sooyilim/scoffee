import {
    BufferAttribute,
    Color,
    CylinderGeometry,
    Group,
    IcosahedronGeometry,
    InstancedMesh,
    LatheGeometry,
    MathUtils,
    Matrix4,
    Mesh,
    MeshPhysicalMaterial,
    MeshStandardMaterial,
    Quaternion,
    SphereGeometry,
    SplineCurve,
    Vector2,
    Vector3,
} from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * The scone, built procedurally.
 *
 * This module is the only place that knows how a scone is made. The scene
 * and the baking journey add the root returned by createScone() and drive it
 * through the instance's setters. Replacing it with a GLB later means adding
 * a loadSconeModel(url) here that hands the model's meshes to assembleRig()
 * (see README, "Swapping in a GLB model").
 */

/** Overall width in world units; the scene uses it to fit the scone to a stage. */
export const SCONE_DIAMETER = 2.08;
/** Height of the scone's underside, where it rests on a surface. */
export const SCONE_BASE_Y = -0.6;
/** Unbaked dough; the oven lerps it to the flavour colour. */
export const RAW_DOUGH_COLOR = '#EBDAB6';
/** Height of a freshly cut, unrisen puck as a fraction of a baked scone. */
export const RAW_HEIGHT = 0.45;

const RADIAL_SEGMENTS = 96;
const PROFILE_SAMPLES = 40;
const CRUMB_RADIUS = 0.88;

/**
 * Lathe outlines as [radius, height] pairs, each traced anticlockwise (out
 * along the underside, up the side, back in over the top) so faces point
 * outward. The scone is cut at y = 0. The top is a domed cap that overhangs
 * the straighter-sided base, like a scone that split as it rose. Each crust
 * half ends in a short lip that turns in along the cut, under its crumb face.
 */
const BOTTOM_PROFILE = [[0, SCONE_BASE_Y], [0.5, SCONE_BASE_Y], [0.78, -0.58], [0.9, -0.5], [0.95, -0.35], [0.97, -0.18], [0.95, -0.05], [0.9, 0], [0.84, 0.004]];
const TOP_PROFILE = [[0.84, -0.004], [0.9, 0], [1.0, 0.05], [1.04, 0.15], [1.0, 0.28], [0.9, 0.4], [0.74, 0.49], [0.5, 0.55], [0.25, 0.575], [0, 0.58]];
const BASE_CRUMB_PROFILE = [[CRUMB_RADIUS, 0.012], [0.5, 0.022], [0, 0.026]];
const LID_CRUMB_PROFILE = [[0, -0.026], [0.5, -0.022], [CRUMB_RADIUS, -0.012]];
const CREAM_PROFILE = [[0.8, 0], [0.84, 0.05], [0.76, 0.13], [0.56, 0.19], [0.3, 0.215], [0, 0.22]];
const JAM_PROFILE = [[0.44, 0], [0.47, 0.035], [0.4, 0.08], [0.22, 0.105], [0, 0.11]];

/** Noise octaves as [frequency, amplitude]: broad lumps first, then finer crags. */
const CRUST_ROUGHNESS = [[1.7, 0.07], [4.6, 0.035], [9, 0.012]];
const CRUMB_ROUGHNESS = [[3.2, 0.018], [9, 0.006]];
const CREAM_ROUGHNESS = [[1.6, 0.07], [4, 0.025]];
const JAM_ROUGHNESS = [[2.2, 0.05]];

/**
 * Noise fades to nothing over these distances from the cut, so the crust lips
 * stay clean circles and each crumb face stays tucked just inside its lip.
 */
const CRUST_FADE_HEIGHT = 0.14;
const CRUMB_FADE_WIDTH = 0.12;
const fadeTowardCut = (vertex) => MathUtils.smoothstep(Math.abs(vertex.y), 0, CRUST_FADE_HEIGHT);
const fadeTowardRim = (vertex) => MathUtils.smoothstep(CRUMB_RADIUS - Math.hypot(vertex.x, vertex.z), 0, CRUMB_FADE_WIDTH);

/** Vertex tints multiplied into the flavour colour: pale risen sides, browned top and base. */
const UNBAKED_TINT = new Color(1, 1, 1);
const BROWNED_TINT = new Color(0.74, 0.57, 0.41);
const BROWNING_SPECKLE = 0.18;

const CRUMB_PALE = new Color('#F7E8CB');
const CRUMB_PALENESS = 0.7;
const CREAM_COLOR = '#F4ECD9';
const JAM_COLOR = '#8E1B2C';
const JAM_OFFSET = new Vector3(0.1, 0.17, 0.12);

/** The lid hinges at the scone's back edge so it always opens toward the camera. */
const LID_HINGE_Z = -0.92;
const LID_OPEN_ANGLE = 0.62;
const LID_LIFT = 0.2;
const LID_ROLL = 0.12;
/** Height the filling is squashed to while the scone is closed, as a fraction of full. */
const FILLING_SQUASH = 0.35;

/**
 * Bits baked into a flavour, in scone units. `embed` is how far each one
 * sinks into the surface as a fraction of its size; `roughness` is how matte
 * it looks (berries and chocolate catch the light, tea flecks do not).
 */
const BIT_KINDS = {
    berry: { size: 0.095, embed: 0.4, roughness: 0.32, geometry: () => new SphereGeometry(1, 12, 8).scale(1, 0.75, 1) },
    raisin: { size: 0.095, embed: 0.35, roughness: 0.55, geometry: () => wrinkled(new IcosahedronGeometry(1, 2), 0.18).scale(1.3, 0.5, 0.9) },
    chunk: { size: 0.09, embed: 0.35, roughness: 0.45, geometry: () => new IcosahedronGeometry(1, 0).scale(1.1, 0.7, 0.9) },
    cookie: { size: 0.13, embed: 0.25, roughness: 0.8, geometry: () => new IcosahedronGeometry(1, 0).scale(1.2, 0.35, 1) },
    cheese: { size: 0.14, embed: 0.4, roughness: 0.6, geometry: () => wrinkled(new SphereGeometry(1, 14, 10), 0.12).scale(1, 0.45, 1) },
    fleck: { size: 0.024, embed: 0, roughness: 0.9, geometry: () => new CylinderGeometry(1, 1, 0.25, 6) },
};
/** How a flavour's bits are shared out between the outside and the cut faces. */
const BIT_SHARES = { top: 0.42, bottom: 0.2, baseCrumb: 0.24, lidCrumb: 0.14 };
/** Keeps bits off the crust lips, so the halves still close cleanly. */
const BIT_CLEAR_OF_CUT = 0.07;
const BIT_SIZE_JITTER = 0.35;
const BIT_SHADE_JITTER = 0.25;

/** Egg-wash shine on the top crust, as in the product photos. */
const GLAZE = { roughness: 0.75, clearcoat: 0.18, clearcoatRoughness: 0.55 };

const noise = new ImprovedNoise();

/**
 * @typedef {object} SconeBits
 * @property {keyof typeof BIT_KINDS} kind
 * @property {import('three').ColorRepresentation} color
 * @property {number} count roughly how many show, outside and on the cut faces together
 */

/**
 * @typedef {object} Scone
 * @property {Group} root Centred on the cut plane; add this to the scene.
 * @property {(color: import('three').ColorRepresentation, crumbColor?: import('three').ColorRepresentation) => void} setFlavourColor
 * `crumbColor` defaults to a paler shade of the crust.
 * @property {(filling: { cream: boolean, jam: boolean }) => void} setFilling
 * @property {(progress: number) => void} setSplit 0 = closed, 1 = lid lifted and tilted away.
 * @property {(angle: number) => void} setSpin Turns both halves about the vertical axis.
 * @property {() => void} dispose
 */

/**
 * Builds a scone.
 *
 * @param {{ bits?: SconeBits | null, glaze?: boolean }} [options]
 * `bits` studs the crust and cut faces with fruit, chocolate or tea; `glaze`
 * gives the top an egg-washed shine.
 * @returns {Scone}
 */
export function createScone({ bits = null, glaze = false } = {}) {
    const materials = {
        crust: new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
        crumb: new MeshStandardMaterial({ roughness: 1 }),
        cream: new MeshStandardMaterial({ color: CREAM_COLOR, roughness: 0.55 }),
        jam: new MeshStandardMaterial({ color: JAM_COLOR, roughness: 0.18 }),
    };

    if (glaze) {
        materials.glaze = new MeshPhysicalMaterial({ vertexColors: true, ...GLAZE });
    }

    const bottom = new Mesh(
        buildCrust(BOTTOM_PROFILE, { seed: 3, browningAt: (height) => 0.8 * MathUtils.smoothstep(-height, 0.36, -SCONE_BASE_Y) }),
        materials.crust,
    );
    const top = new Mesh(
        buildCrust(TOP_PROFILE, { seed: 11, browningAt: (height) => MathUtils.smoothstep(height, 0.16, 0.55) }),
        materials.glaze ?? materials.crust,
    );

    const baseCrumb = new Mesh(
        buildShape(BASE_CRUMB_PROFILE, { seed: 17, layers: CRUMB_ROUGHNESS, fade: fadeTowardRim }),
        materials.crumb,
    );
    const lidCrumb = new Mesh(
        buildShape(LID_CRUMB_PROFILE, { seed: 19, layers: CRUMB_ROUGHNESS, fade: fadeTowardRim }),
        materials.crumb,
    );
    const cream = new Mesh(buildShape(CREAM_PROFILE, { seed: 23, layers: CREAM_ROUGHNESS }), materials.cream);
    const jam = new Mesh(buildShape(JAM_PROFILE, { seed: 31, layers: JAM_ROUGHNESS }), materials.jam);
    jam.position.copy(JAM_OFFSET);

    const baseParts = [bottom, baseCrumb, cream, jam];
    const lidParts = [top, lidCrumb];

    if (bits) {
        const kind = BIT_KINDS[bits.kind];
        const geometry = kind.geometry();
        materials.bits = new MeshStandardMaterial({ roughness: kind.roughness });

        const stud = (surface, share, seed) =>
            studSurface(surface, { kind, geometry, material: materials.bits, color: bits.color, count: Math.round(bits.count * share), seed });

        baseParts.push(stud(bottom, BIT_SHARES.bottom, 5), stud(baseCrumb, BIT_SHARES.baseCrumb, 7));
        lidParts.push(stud(top, BIT_SHARES.top, 13), stud(lidCrumb, BIT_SHARES.lidCrumb, 29));
    }

    return assembleRig({ baseParts, lidParts, cream, jam, materials });
}

/**
 * Wires meshes into the hierarchy the setters drive. It does not care where
 * the meshes came from, which is what lets a loaded model stand in for the
 * procedural one.
 *
 * @param {{
 *     baseParts: import('three').Object3D[],
 *     lidParts: import('three').Object3D[],
 *     cream: import('three').Object3D,
 *     jam: import('three').Object3D,
 *     materials: Record<string, MeshStandardMaterial> & { crust: MeshStandardMaterial, crumb: MeshStandardMaterial },
 * }} pieces
 * @returns {Scone}
 */
function assembleRig({ baseParts, lidParts, cream, jam, materials }) {
    // The two halves spin in separate groups so the lid's hinge can stay fixed
    // relative to the camera while the scone turns underneath it.
    const base = new Group();
    base.add(...baseParts);

    const lid = new Group();
    lid.position.z = -LID_HINGE_Z;
    lid.add(...lidParts);

    const lidHinge = new Group();
    lidHinge.position.z = LID_HINGE_Z;
    lidHinge.add(lid);

    const root = new Group();
    root.add(base, lidHinge);
    root.traverse((object) => {
        if (object.isMesh) {
            object.castShadow = true;
            object.receiveShadow = true;
        }
    });

    const scone = {
        root,

        setFlavourColor(color, crumbColor) {
            materials.crust.color.set(color);
            materials.glaze?.color.copy(materials.crust.color);

            if (crumbColor) {
                materials.crumb.color.set(crumbColor);
            } else {
                materials.crumb.color.copy(materials.crust.color).lerp(CRUMB_PALE, CRUMB_PALENESS);
            }
        },

        setFilling(filling) {
            cream.visible = filling.cream;
            jam.visible = filling.jam;
        },

        setSplit(progress) {
            // A negative X rotation swings the lid's front edge up, like a clam
            // shell opening toward the viewer.
            lidHinge.rotation.set(-LID_OPEN_ANGLE * progress, 0, LID_ROLL * progress);
            lidHinge.position.y = LID_LIFT * progress;

            // The filling sits squashed inside the closed scone and plumps up
            // as the lid leaves it.
            const plump = MathUtils.lerp(FILLING_SQUASH, 1, progress);
            cream.scale.y = plump;
            jam.scale.y = plump;
        },

        setSpin(angle) {
            base.rotation.y = angle;
            lid.rotation.y = angle;
        },

        dispose() {
            root.traverse((object) => object.geometry?.dispose());
            Object.values(materials).forEach((material) => material.dispose());
        },
    };

    scone.setSplit(0);

    return scone;
}

/** Sweeps an outline around the vertical axis into a seamless, hand-shaped surface. */
function buildShape(profile, roughness) {
    const outline = new SplineCurve(profile.map(([radius, height]) => new Vector2(radius, height)))
        .getPoints(PROFILE_SAMPLES)
        .map((point) => point.setX(Math.max(point.x, 0)));
    const lathe = new LatheGeometry(outline, RADIAL_SEGMENTS);

    // LatheGeometry duplicates its seam and pole vertices. Welding them lets
    // the noise and the recomputed normals run unbroken around the shape.
    lathe.deleteAttribute('uv');
    lathe.deleteAttribute('normal');
    const geometry = mergeVertices(lathe);
    lathe.dispose();
    geometry.computeVertexNormals();
    roughen(geometry, roughness);

    return geometry;
}

function buildCrust(profile, { seed, browningAt }) {
    const geometry = buildShape(profile, { seed, layers: CRUST_ROUGHNESS, fade: fadeTowardCut });

    bake(geometry, browningAt);

    return geometry;
}

/**
 * Pushes each vertex along its normal by layered noise.
 *
 * @param {import('three').BufferGeometry} geometry
 * @param {{ seed: number, layers: number[][], fade?: (vertex: Vector3) => number }} roughness
 * `fade` scales the noise per vertex (0 = untouched), for edges that must stay put.
 */
function roughen(geometry, { seed, layers, fade = () => 1 }) {
    const { position, normal } = geometry.attributes;
    const vertex = new Vector3();
    const direction = new Vector3();

    for (let index = 0; index < position.count; index++) {
        vertex.fromBufferAttribute(position, index);
        direction.fromBufferAttribute(normal, index);

        let offset = 0;
        for (const [frequency, amplitude] of layers) {
            offset += amplitude * noise.noise(vertex.x * frequency + seed, vertex.y * frequency + seed, vertex.z * frequency + seed);
        }

        vertex.addScaledVector(direction, offset * fade(vertex));
        position.setXYZ(index, vertex.x, vertex.y, vertex.z);
    }

    geometry.computeVertexNormals();
}

/**
 * Paints a baked gradient into vertex colours. The material multiplies them
 * with the flavour colour, so every flavour gets the same browning.
 *
 * @param {import('three').BufferGeometry} geometry
 * @param {(height: number) => number} browningAt 0 (pale) to 1 (browned) by height.
 */
function bake(geometry, browningAt) {
    const { position } = geometry.attributes;
    const colors = new Float32Array(position.count * 3);
    const vertex = new Vector3();
    const tint = new Color();

    for (let index = 0; index < position.count; index++) {
        vertex.fromBufferAttribute(position, index);

        const speckle = BROWNING_SPECKLE * noise.noise(vertex.x * 4.2, vertex.y * 4.2, vertex.z * 4.2);

        tint.copy(UNBAKED_TINT).lerp(BROWNED_TINT, MathUtils.clamp(browningAt(vertex.y) + speckle, 0, 1));
        tint.toArray(colors, index * 3);
    }

    geometry.setAttribute('color', new BufferAttribute(colors, 3));
}

/**
 * Scatters small bits over a surface, each sunk partly into it and turned
 * to follow it, as one instanced mesh that moves with the surface's half.
 *
 * @param {Mesh} surface a crust or crumb mesh, in the half's own space
 * @param {{
 *     kind: { size: number, embed: number },
 *     geometry: import('three').BufferGeometry,
 *     material: MeshStandardMaterial,
 *     color: import('three').ColorRepresentation,
 *     count: number,
 *     seed: number,
 * }} options
 */
function studSurface(surface, { kind, geometry, material, color, count, seed }) {
    const { position, normal } = surface.geometry.attributes;
    const isCrumb = surface.material.roughness === 1;
    const candidates = [];
    const vertex = new Vector3();

    // Crust bits stay clear of the lips at the cut; crumb bits stay inside the rim.
    for (let index = 0; index < position.count; index++) {
        vertex.fromBufferAttribute(position, index);
        const fits = isCrumb ? Math.hypot(vertex.x, vertex.z) < CRUMB_RADIUS - 0.1 : Math.abs(vertex.y) > BIT_CLEAR_OF_CUT;

        if (fits) {
            candidates.push(index);
        }
    }

    const mesh = new InstancedMesh(geometry, material, count);
    const base = new Color(color);
    const shade = new Color();
    const up = new Vector3(0, 1, 0);
    const direction = new Vector3();
    const facing = new Quaternion();
    const twist = new Quaternion();
    const size = new Vector3();
    const matrix = new Matrix4();

    MathUtils.seededRandom(seed);

    for (let instance = 0; instance < count; instance++) {
        const index = candidates[Math.floor(MathUtils.seededRandom() * candidates.length)];
        const scale = kind.size * (1 + BIT_SIZE_JITTER * (MathUtils.seededRandom() * 2 - 1));

        vertex.fromBufferAttribute(position, index);
        direction.fromBufferAttribute(normal, index);
        vertex.addScaledVector(direction, -kind.embed * scale);

        facing.setFromUnitVectors(up, direction);
        twist.setFromAxisAngle(up, MathUtils.seededRandom() * Math.PI * 2);
        size.setScalar(scale);
        matrix.compose(vertex, facing.multiply(twist), size);
        mesh.setMatrixAt(instance, matrix);

        // A little variation in shade, as real fruit and chocolate have.
        shade.copy(base).multiplyScalar(1 - BIT_SHADE_JITTER * MathUtils.seededRandom());
        mesh.setColorAt(instance, shade);
    }

    return mesh;
}

/** Roughs up a small rounded shape so it reads as dried fruit or a crumb of cheese. */
function wrinkled(geometry, amount) {
    const { position } = geometry.attributes;
    const vertex = new Vector3();

    for (let index = 0; index < position.count; index++) {
        vertex.fromBufferAttribute(position, index);
        vertex.multiplyScalar(1 + amount * noise.noise(vertex.x * 3.1, vertex.y * 3.1, vertex.z * 3.1));
        position.setXYZ(index, vertex.x, vertex.y, vertex.z);
    }

    geometry.computeVertexNormals();

    return geometry;
}
