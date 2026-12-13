import {
    BackSide,
    BoxGeometry,
    BufferGeometry,
    CanvasTexture,
    CatmullRomCurve3,
    CircleGeometry,
    Color,
    CylinderGeometry,
    DoubleSide,
    Float32BufferAttribute,
    FrontSide,
    Group,
    IcosahedronGeometry,
    InstancedMesh,
    LatheGeometry,
    MathUtils,
    Mesh,
    MeshPhysicalMaterial,
    MeshStandardMaterial,
    Object3D,
    PlaneGeometry,
    Points,
    PointsMaterial,
    Quaternion,
    SphereGeometry,
    SRGBColorSpace,
    TubeGeometry,
    Vector2,
    Vector3,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * The ingredients that float round the 3D scone, caught in mid-air as it
 * breaks open: a puff of flour, an egg cracked open (after the owner's
 * reference, resources/reference/cracked-egg.jpg), a whisk lifted out of
 * whipped cream, full of it (after resources/reference/whisk-cream-inside.png),
 * curls of butter, plus crumbs from the scone itself; and each flavour's own:
 * Earl Grey leaves spiralling up, dried cranberries or raisins, a chocolate
 * sandwich cookie twisted open, a puff of matcha, a block of cream cheese
 * with a scoop taken out, a broken piece of chocolate, chocolate chips, a
 * slice of lemon with a curl of zest, coffee beans. Built from code until
 * their models arrive (PLAN.md 10.8); the owner chose this style, layout C,
 * on 12 Nov.
 *
 * Positions are in metres from the middle of the scone once it is apart, as
 * the camera sees it: x to the right, y up, z towards the camera. The scone
 * is about 70 mm across. Only sconeViewer.js uses this module.
 */

/**
 * How each ingredient rests (radians), how fast it turns on its own (radians a second), and which piece its label
 * points at. Each named piece is dealt a place round the scone (PLACES) afresh every time the scone is shown, so
 * the flour may be top left one visit and bottom right the next (owner, 14 Nov); a piece built to lean away from
 * the scone on the left (mirror) is mirrored on the right. Pieces at the middle stray round the whole scone.
 */
const LAYOUT = {
    flour: [{ shape: 'flourCloud', position: 'dealt', rotation: [0, 0, 0], spin: 0.12, label: true }],
    egg: [{ shape: 'eggCracked', position: 'dealt', rotation: [0, 0.2, 0], label: true }],
    cream: [{ shape: 'creamOnWhisk', position: 'dealt', rotation: [0, 0.2, 0], label: true, mirror: true }],
    butter: [{ shape: 'butterCurls', position: 'dealt', rotation: [0.3, -0.4, 0.15], label: true }],
    tea: [
        { shape: 'teaSwirl', position: 'dealt', rotation: [0.15, 0, -0.1], spin: 0.35, label: true },
        // A few leaves stray round the whole scone.
        { shape: 'strayLeaves', position: [0, 0, 0], rotation: [0, 0, 0], spin: 0.08 },
    ],
    cranberries: [
        { shape: 'cranberryHandful', position: 'dealt', rotation: [0.2, 0, 0.1], spin: 0.3, label: true },
        { shape: 'strayCranberries', position: [0, 0, 0], rotation: [0, 0, 0], spin: 0.06 },
    ],
    raisins: [
        { shape: 'raisinHandful', position: 'dealt', rotation: [0.2, 0, -0.1], spin: 0.3, label: true },
        { shape: 'strayRaisins', position: [0, 0, 0], rotation: [0, 0, 0], spin: 0.06 },
    ],
    cookies: [{ shape: 'cookieTwisted', position: 'dealt', rotation: [0.55, -0.3, 0.15], spin: 0.2, label: true }],
    matcha: [{ shape: 'matchaCloud', position: 'dealt', rotation: [0, 0, 0], spin: 0.12, label: true }],
    'cream-cheese': [{ shape: 'creamCheeseBlock', position: 'dealt', rotation: [0.35, -0.5, 0.1], label: true }],
    chocolate: [{ shape: 'chocolatePiece', position: 'dealt', rotation: [0.7, 0.4, -0.2], spin: 0.15, label: true }],
    'chocolate-chips': [
        { shape: 'chipHandful', position: 'dealt', rotation: [0.2, 0, 0], spin: 0.3, label: true },
        { shape: 'strayChips', position: [0, 0, 0], rotation: [0, 0, 0], spin: 0.06 },
    ],
    lemon: [{ shape: 'lemonSlice', position: 'dealt', rotation: [0.9, 0.2, -0.25], spin: 0.18, label: true }],
    coffee: [
        { shape: 'beanHandful', position: 'dealt', rotation: [0.2, 0, 0.1], spin: 0.3, label: true },
        { shape: 'strayBeans', position: [0, 0, 0], rotation: [0, 0, 0], spin: 0.06 },
    ],
};
/** The places round the scone a named ingredient may float in: three down each side, and one below it, used only for a seventh. */
const PLACES = {
    left: [
        [-0.064, 0.046, -0.01],
        [-0.071, 0.003, 0.012],
        [-0.064, -0.046, 0.012],
    ],
    right: [
        [0.062, 0.045, -0.004],
        [0.068, -0.002, 0.006],
        [0.062, -0.048, 0.012],
    ],
    below: [0.004, -0.072, 0.016],
};
/** Crumbs scatter in a ring this far from the scone's upright axis, between these heights. */
const CRUMBS = { count: 18, innerRadius: 0.045, outerRadius: 0.075, bottom: -0.052, top: 0.064, seed: 7 };
/** Dry Earl Grey: black tea, dark brown to near black, with a few lighter stalks. */
const TEA = ['#22160e', '#2b1d13', '#352417', '#3f2a1a', '#2f2015', '#4a321e', '#5e4027', '#6c4b2c'];
/** Dried cranberries, deep ruby; raisins, dark red-brown to near black; dark chocolate; roasted coffee. */
const CRANBERRY = ['#7a1424', '#8c1a2c', '#9e2335', '#6a1020', '#a82b3c'];
const RAISIN = ['#2b130c', '#3a1b10', '#4a2414', '#341709', '#5a2d18'];
const CHOCOLATE = ['#2a1710', '#331d13', '#24130c', '#3b2318'];
const COFFEE = ['#3a2214', '#4a2c19', '#2f1b10', '#553420'];
/** A round scone apart is about this wide on each side of its middle; a wider one (cut upright, side by side) pushes everything out by the difference. */
const ROUND_SCONE_HALF_WIDTH = 0.04;

/**
 * @param {readonly string[]} kinds the ingredients that float round this scone, in the order they appear
 * @param {import('three').Texture} environment reflections for the glossy ones: the yolk, the butter
 * @param {number} sconeHalfWidth how far the scone apart reaches either side of its middle, in metres
 * @param {() => number} deal where the ingredients are dealt, 0 to 1; a new deal each call by default
 */
export function buildIngredients(kinds, environment, sconeHalfWidth = ROUND_SCONE_HALF_WIDTH, deal = Math.random) {
    const disposables = [];
    const keep = (thing) => {
        disposables.push(thing);

        return thing;
    };
    const wider = Math.max(sconeHalfWidth - ROUND_SCONE_HALF_WIDTH, 0);
    const c = { keep, m: materials(keep, environment), leaves: null, fruit: {}, wider };
    const shapes = {
        flourCloud: () => flourCloud(c),
        eggCracked: () => eggCracked(c),
        creamOnWhisk: () => creamOnWhisk(c),
        butterCurls: () => butterCurls(c),
        teaSwirl: () => teaSwirl(c),
        strayLeaves: () => strayLeaves(c),
        cranberryHandful: () => handful(c, 'cranberry', 11, 43),
        strayCranberries: () => strays(c, 'cranberry', 8, 47),
        raisinHandful: () => handful(c, 'raisin', 11, 53),
        strayRaisins: () => strays(c, 'raisin', 8, 59),
        cookieTwisted: () => cookieTwisted(c),
        matchaCloud: () => powderCloud(c, 23, c.m.matcha, c.m.matchaDust, c.m.matchaHaze),
        creamCheeseBlock: () => creamCheeseBlock(c),
        chocolatePiece: () => chocolatePiece(c),
        chipHandful: () => handful(c, 'chip', 12, 61),
        strayChips: () => strays(c, 'chip', 9, 67),
        lemonSlice: () => lemonSlice(c),
        beanHandful: () => handful(c, 'bean', 10, 71),
        strayBeans: () => strays(c, 'bean', 8, 73),
    };
    const items = [];
    const named = kinds.filter((kind) => LAYOUT[kind]?.some((piece) => piece.position === 'dealt'));
    const places = dealPlaces(named.length, deal);

    for (const kind of kinds) {
        for (const { shape, position, rotation, spin = 0, label = false, mirror = false } of LAYOUT[kind] ?? []) {
            const home = new Vector3(...(position === 'dealt' ? places[named.indexOf(kind)] : position));
            const flipped = mirror && home.x > 0;
            let object = shapes[shape]();

            if (flipped) {
                // Mirrored inside a group of its own, since the viewer sizes the outer one as the ingredient floats.
                object.scale.x = -1;
                object = group(object);
            }

            home.x += Math.sign(home.x) * wider;
            items.push({ object, home, rotation: flipped ? [rotation[0], -rotation[1], -rotation[2]] : rotation, scale: 1, spin, kind, label });
        }
    }

    // Crumbs from the scone itself, so the layers look freshly broken; the same scatter every time.
    const crumb = keep(new IcosahedronGeometry(0.0022, 0));
    const random = seeded(CRUMBS.seed);

    for (let index = 0; index < CRUMBS.count; index += 1) {
        const angle = (index / CRUMBS.count) * Math.PI * 2 + random() * 0.4;
        const radius = CRUMBS.innerRadius + random() * (CRUMBS.outerRadius - CRUMBS.innerRadius);
        const object = new Mesh(crumb, c.m.crumb);

        object.scale.set(0.6 + random(), 0.5 + random() * 0.6, 0.6 + random());
        items.push({
            object,
            home: new Vector3(Math.cos(angle) * (radius + wider), CRUMBS.bottom + random() * (CRUMBS.top - CRUMBS.bottom), Math.sin(angle) * radius * 0.6),
            rotation: [random() * 3, random() * 3, random() * 3],
            scale: 1,
            spin: 0,
            kind: null,
            label: false,
        });
    }

    return {
        items,
        dispose: () => disposables.forEach((thing) => thing.dispose()),
    };
}

/**
 * A place for each of count named ingredients, in their order: alternately left and right, each side's places
 * shuffled and which side goes first at random, so the sides stay even (two and two, or three and two); the
 * place below the scone joins the shuffle only for a seventh.
 */
function dealPlaces(count, random) {
    const shuffled = (list) => {
        const copy = [...list];

        for (let index = copy.length - 1; index > 0; index -= 1) {
            const other = Math.floor(random() * (index + 1));

            [copy[index], copy[other]] = [copy[other], copy[index]];
        }

        return copy;
    };
    const left = shuffled(PLACES.left);
    const right = shuffled(PLACES.right);
    const sides = random() < 0.5 ? [left, right] : [right, left];
    const alternating = [0, 1, 2].flatMap((index) => [sides[0][index], sides[1][index]]);

    return count > alternating.length ? shuffled([...alternating, PLACES.below]) : shuffled(alternating.slice(0, count));
}

/* The ingredients. */

/** A puff of flour: fine dust, a faint haze round it, and a few clumps. */
function flourCloud(c) {
    return powderCloud(c, 17, c.m.flour, c.m.dust, c.m.haze);
}

/** A puff of powder, flour or matcha: fine dust, a faint haze round it, and a few clumps. */
function powderCloud(c, seed, clumpMaterial, dustMaterial, hazeMaterial) {
    const random = seeded(seed);
    const bell = () => (random() + random() + random() - 1.5) / 1.5;
    const dust = [];
    const haze = [];

    for (let index = 0; index < 900; index += 1) {
        dust.push(bell() * 0.024, bell() * 0.016, bell() * 0.017);
    }

    for (let index = 0; index < 70; index += 1) {
        haze.push(bell() * 0.02, bell() * 0.013, bell() * 0.014);
    }

    const clump = c.keep(roughen(new IcosahedronGeometry(0.0015, 3), 0.0003, 1600, 2));
    const clumps = [0, 1, 2, 3].map(() => {
        const mesh = new Mesh(clump, clumpMaterial);

        mesh.position.set(bell() * 0.014, bell() * 0.01, bell() * 0.01);
        mesh.scale.setScalar(0.5 + random() * 0.8);

        return mesh;
    });

    return group(points(c, dust, dustMaterial), points(c, haze, hazeMaterial), ...clumps);
}

/**
 * An egg cracked open, as in the owner's reference: two glossy white half
 * shells drifting apart above it, their broken edges facing each other; the
 * egg itself, a puddle of white with a raised edge and a domed yellow yolk,
 * tipped towards the camera; and a few drops of white.
 */
function eggCracked(c) {
    const cap = shell(c, 1.95, Math.PI, 'min', 5);
    const cup = shell(c, 0, 1.95, 'max', 6);
    const egg = group(
        new Mesh(c.keep(eggWhite(0.015, 0.0026)), c.m.white),
        // A dome: its open underside sits inside the white.
        place(new Mesh(c.keep(new SphereGeometry(0.0058, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1)), c.m.yolk), [0.0012, 0.0019, -0.001], [0, 0, 0]),
    );
    const drop = c.keep(roughen(new SphereGeometry(0.0021, 24, 16).scale(1.3, 0.5, 1), 0.0003, 900, 4));
    const drops = [
        [-0.018, 0.001, 0.006, 1],
        [-0.016, -0.015, 0.008, 0.8],
        [0.015, -0.018, 0.006, 0.7],
    ].map(([x, y, z, size]) => {
        const mesh = place(new Mesh(drop, c.m.white), [x, y, z], [0.9, 0, 0]);

        mesh.scale.setScalar(size);

        return mesh;
    });

    cap.position.set(-0.011, 0.015, -0.004);
    cap.rotation.set(-0.35, 0, 1.25);
    cap.scale.setScalar(0.85);
    cup.position.set(0.011, 0.014, -0.004);
    cup.rotation.set(0.35, 0, 1.1);
    cup.scale.setScalar(0.85);
    egg.position.set(0, -0.007, 0.003);
    egg.rotation.set(0.85, 0.3, 0);

    return group(cap, cup, egg, ...drops);
}

/** Part of an eggshell, from t = from to t = to up its outline, broken in a zigzag at one end. */
function shell(c, from, to, broken, seed) {
    const geometry = lathe(eggOutline(0.026, 0.034, from, to, 30), 72);

    zigzag(geometry, broken, 0.0028, 0.006, seed);
    geometry.computeVertexNormals();
    c.keep(geometry);

    const inside = new Mesh(geometry, c.m.shellInside);

    inside.scale.setScalar(0.965);

    return group(new Mesh(geometry, c.m.shell), inside);
}

/**
 * Whipping cream, after the owner's reference: a steel balloon whisk tipped
 * up to the right, lifted out of thick whipped cream, which fills its balloon
 * from the collar up, swells out between the wires, clings to them in places,
 * and is drawn out past the end of the balloon into a peak that hooks over to
 * the right. Built upright, collar at y = 0, then scaled and tipped, with the
 * middle of the cream at the origin, where the label points.
 */
function creamOnWhisk(c) {
    const whisk = whiskBody(c);
    const random = seeded(19);
    const coats = [];

    // Upside down, so the balloon stands up out of the collar.
    whisk.rotation.set(0, 0, Math.PI);

    // Cream left on the wires: a stretch or two on each, at random.
    for (let wire = 0; wire < 8; wire += 1) {
        for (let stretch = 0; stretch < 2; stretch += 1) {
            const from = 0.008 + random() * 0.022;

            coats.push(new Mesh(c.keep(wireCoat((wire * Math.PI) / 4, from, Math.min(from + 0.006 + random() * 0.012, 0.04), wire * 2 + stretch)), c.m.cream));
        }
    }

    const upright = group(whisk, new Mesh(c.keep(creamInWhisk()), c.m.cream), ...coats);
    const tipped = group(upright);

    upright.position.y = -CREAM_MIDDLE;
    tipped.scale.setScalar(0.8);
    tipped.rotation.set(0.12, 0, -0.6);

    // One more group round it: the viewer sets the outer one's turn and size as the ingredient floats.
    return group(tipped);
}

/** A balloon whisk along its own axis: a round steel handle above, the collar at y = 0, and the wires below. */
function whiskBody(c) {
    const body = group(
        new Mesh(c.keep(smooth(lathe([[0, 0.006], [0.0031, 0.006], [0.0032, 0.009], [0.0032, 0.028], [0.0028, 0.0302], [0.0014, 0.0313], [0, 0.0315]], 48))), c.m.steel),
        place(new Mesh(c.keep(new CylinderGeometry(0.0029, 0.0021, 0.006, 32)), c.m.steel), [0, 0.003, 0], [0, 0, 0]),
    );

    // Four loops of wire, each down one side and up the other: eight wires round the balloon, 45° apart.
    for (let loop = 0; loop < 4; loop += 1) {
        const angle = (loop * Math.PI) / 4;
        const down = WHISK.map(([radius, y]) => new Vector3(radius * Math.cos(angle), y, radius * Math.sin(angle)));
        const up = WHISK.slice(0, -1)
            .reverse()
            .map(([radius, y]) => new Vector3(-radius * Math.cos(angle), y, -radius * Math.sin(angle)));

        body.add(new Mesh(c.keep(new TubeGeometry(new CatmullRomCurve3([...down, ...up], false, 'centripetal'), 140, 0.00032, 6, false)), c.m.steel));
    }

    return body;
}

/** Three curls of butter, as shaved with a curler: ridged and rolled up. */
function butterCurls(c) {
    return group(
        place(new Mesh(c.keep(butterCurl(0.03, 0.011, 1.1)), c.m.butter), [-0.006, 0.004, 0], [0.3, 0.2, 0.5]),
        place(new Mesh(c.keep(butterCurl(0.024, 0.009, 1.3)), c.m.butter), [0.009, -0.007, 0.004], [-0.4, 0.8, -0.3]),
        place(new Mesh(c.keep(butterCurl(0.02, 0.008, 1.0)), c.m.butter), [0.003, 0.013, -0.006], [0.9, -0.3, 0.2]),
    );
}

/** Earl Grey leaves spiralling up round an upright axis, as if stirred. */
function teaSwirl(c) {
    const count = 64;

    return leaves(c, count, 41, (index, random) => {
        const along = index / count;
        const angle = along * Math.PI * 4.2 + random() * 0.4;
        const radius = 0.011 + random() * 0.007 + along * 0.004;

        return { position: [Math.cos(angle) * radius, -0.03 + along * 0.06 + (random() - 0.5) * 0.006, Math.sin(angle) * radius], scale: 0.9 + random() * 0.45 };
    });
}

function strayLeaves(c) {
    return leaves(c, 16, 31, (index, random) => strayPlace(c, random));
}

/** Somewhere in a ring round the whole scone, at any height beside it. */
function strayPlace(c, random) {
    const angle = random() * Math.PI * 2;
    const radius = 0.058 + (random() - 0.5) * 0.016;

    return { position: [Math.cos(angle) * (radius + c.wider), (random() - 0.5) * 0.11, Math.sin(angle) * radius * 0.7] };
}

/** Rolled, twisted pieces of dry leaf in three shapes, placed by place(index, random), each a shade of the tea. */
function leaves(c, count, seed, place) {
    c.leaves ??= [leafPiece(0.0078, 0.0017, 2.4, 2.2, 0.0006), leafPiece(0.0062, 0.0014, 1.4, 3.4, 0.0005), leafPiece(0.0088, 0.0012, 3.2, 1.2, 0.0004)].map(c.keep);

    return instances(c.leaves, c.m.leaf, TEA, count, seed, place);
}

/** Small pieces of a few shapes, placed by place(index, random), each turned at random and coloured from the list. */
function instances(geometries, material, colours, count, seed, place) {
    const random = seeded(seed);
    const dummy = new Object3D();
    const colour = new Color();
    const byShape = geometries.map(() => []);
    const parent = new Group();

    for (let index = 0; index < count; index += 1) {
        byShape[index % byShape.length].push(index);
    }

    byShape.forEach((indices, shape) => {
        const mesh = new InstancedMesh(geometries[shape], material, indices.length);

        indices.forEach((index, slot) => {
            const spot = place(index, random);

            dummy.position.fromArray(spot.position);
            dummy.rotation.set(random() * Math.PI * 2, random() * Math.PI * 2, random() * Math.PI * 2);
            dummy.scale.setScalar(spot.scale ?? 0.8 + random() * 0.5);
            dummy.updateMatrix();
            mesh.setMatrixAt(slot, dummy.matrix);
            mesh.setColorAt(slot, colour.set(colours[Math.floor(random() * colours.length)]));
        });
        parent.add(mesh);
    });

    return parent;
}

/** Each small piece's shapes, made once per viewer, and its colours: dried cranberries, raisins, chocolate chips, coffee beans. */
function fruitPieces(c, kind) {
    const make = {
        // Plump, wrinkled and a little flattened.
        cranberry: () => [driedFruit(0.0042, [1, 0.62, 0.82], 0.0005, 800, 3), driedFruit(0.0037, [1.1, 0.58, 0.8], 0.00045, 900, 5)],
        // Smaller, flatter and more deeply wrinkled.
        raisin: () => [driedFruit(0.0038, [1.15, 0.52, 0.72], 0.0007, 1100, 7), driedFruit(0.0034, [1.25, 0.5, 0.7], 0.00065, 1200, 9)],
        chip: () => [chocolateChip(0.0034, 0.0042), chocolateChip(0.003, 0.0036)],
        bean: () => [coffeeBean(0.0095), coffeeBean(0.0085)],
    };
    const colours = { cranberry: CRANBERRY, raisin: RAISIN, chip: CHOCOLATE, bean: COFFEE };

    c.fruit[kind] ??= make[kind]().map(c.keep);

    return { geometries: c.fruit[kind], colours: colours[kind] };
}

/** A loose handful of small pieces tumbling together, where the label points. */
function handful(c, kind, count, seed) {
    const { geometries, colours } = fruitPieces(c, kind);

    return instances(geometries, c.m.fruit, colours, count, seed, (index, random) => ({
        position: [(random() - 0.5) * 0.024, (random() - 0.5) * 0.022, (random() - 0.5) * 0.014],
        scale: 0.85 + random() * 0.35,
    }));
}

/** A few of the same pieces strayed round the whole scone. */
function strays(c, kind, count, seed) {
    const { geometries, colours } = fruitPieces(c, kind);

    return instances(geometries, c.m.fruit, colours, count, seed, (index, random) => strayPlace(c, random));
}

/**
 * A chocolate sandwich cookie twisted open, as when it is about to go into
 * the dough: the bottom wafer with its cream, the top lifted off and tipped
 * up beside it, and a few dark crumbs.
 */
function cookieTwisted(c) {
    const wafer = c.keep(cookieWafer(0.0125, 0.0026));
    const filling = c.keep(smooth(new CylinderGeometry(0.0108, 0.0108, 0.0024, 48)));
    const crumb = c.keep(roughen(new IcosahedronGeometry(0.0016, 1), 0.0003, 1500, 11));
    const random = seeded(29);
    const crumbs = [0, 1, 2, 3, 4, 5].map(() => {
        const mesh = place(new Mesh(crumb, c.m.cookie), [(random() - 0.5) * 0.03, -0.012 + random() * 0.01, (random() - 0.5) * 0.012], [random() * 3, random() * 3, random() * 3]);

        mesh.scale.setScalar(0.5 + random() * 0.7);

        return mesh;
    });

    return group(
        group(new Mesh(wafer, c.m.cookie), place(new Mesh(filling, c.m.filling), [0, 0.0024, 0], [0, 0, 0])),
        place(new Mesh(wafer, c.m.cookie), [0.009, 0.014, -0.008], [0.75, 0.2, -0.45]),
        ...crumbs,
    );
}

/** A block of cream cheese, soft-edged, with a scoop taken out of one top corner. */
function creamCheeseBlock(c) {
    const geometry = roundedBox(0.024, 0.013, 0.016, 0.0022, 6);
    const position = geometry.attributes.position;
    const scoop = new Vector3(0.0075, 0.0075, 0.004);
    const point = new Vector3();
    const radius = 0.0068;

    for (let index = 0; index < position.count; index += 1) {
        point.fromBufferAttribute(position, index);

        if (point.distanceTo(scoop) < radius) {
            point.sub(scoop).setLength(radius).add(scoop);
            position.setXYZ(index, point.x, point.y, point.z);
        }
    }

    return new Mesh(c.keep(roughen(geometry, 0.00012, 700, 17)), c.m.creamCheese);
}

/** A piece broken off a bar of dark chocolate: a thin slab with five raised squares, the sixth snapped off. */
function chocolatePiece(c) {
    const square = c.keep(roundedBox(0.0074, 0.0024, 0.007, 0.0007, 2));
    const pieces = [
        place(new Mesh(c.keep(roundedBox(0.0248, 0.0016, 0.0078, 0.0005, 1)), c.m.chocolate), [0, 0, -0.004], [0, 0, 0]),
        place(new Mesh(c.keep(roundedBox(0.0166, 0.0016, 0.0078, 0.0005, 1)), c.m.chocolate), [-0.0041, 0, 0.004], [0, 0, 0]),
    ];

    for (const [x, z] of [[-0.0082, -0.004], [0, -0.004], [0.0082, -0.004], [-0.0082, 0.004], [0, 0.004]]) {
        pieces.push(place(new Mesh(square, c.m.chocolate), [x, 0.0016, z], [0, 0, 0]));
    }

    return group(...pieces);
}

/** A thin slice of lemon, tipped to show its segments, with a curl of zest beside it. */
function lemonSlice(c) {
    const radius = 0.0135;
    const thickness = 0.0028;
    const face = c.keep(new CircleGeometry(radius * 0.985, 64));
    const top = place(new Mesh(face, c.m.lemonFlesh), [0, thickness / 2, 0], [-Math.PI / 2, 0, 0]);
    const bottom = place(new Mesh(face, c.m.lemonFlesh), [0, -thickness / 2, 0], [Math.PI / 2, 0, 0]);
    const rind = new Mesh(c.keep(new CylinderGeometry(radius, radius, thickness, 64, 1, true)), c.m.lemonRind);
    const zest = place(new Mesh(c.keep(butterCurl(0.026, 0.0034, 1.4)), c.m.lemonRind), [0.012, -0.011, 0.004], [0.4, 0.6, 0.9]);

    return group(rind, top, bottom, zest);
}

/* Shapes. */

/** A piece of dry tea leaf: a strip curled along its length, twisted about it and rolled across it. */
function leafPiece(length, width, curl, twist, roll) {
    const geometry = new PlaneGeometry(length, width, 10, 2);
    const position = geometry.attributes.position;
    const bend = length / curl;

    for (let index = 0; index < position.count; index += 1) {
        const along = position.getX(index);
        const across = position.getY(index);
        const angle = (along / length) * curl;
        const turn = (twist * along) / length;
        const up = across * Math.cos(turn);
        const out = across * Math.sin(turn) + (roll * across * across) / width;

        position.setXYZ(index, bend * Math.sin(angle) - up * Math.sin(angle), bend * (1 - Math.cos(angle)) + up * Math.cos(angle), out);
    }

    geometry.computeVertexNormals();

    return geometry;
}

/** The whisk's balloon: each wire's distance from the axis as it runs from the collar (y = 0) to the end, in metres. */
const WHISK = [
    [0.0016, 0],
    [0.004, -0.006],
    [0.0078, -0.014],
    [0.0107, -0.022],
    [0.0118, -0.029],
    [0.0104, -0.035],
    [0.0064, -0.0393],
    [0, -0.0412],
];
/** With the whisk upright: the cream starts just above the collar, its middle is here, and its peak rises past the balloon's end to here, in metres above the collar. */
const CREAM_FOOT = 0.005;
const CREAM_MIDDLE = 0.026;
const CREAM_TOP = 0.057;

/** The balloon's radius at a height above the collar, with the whisk upright. */
function balloonRadius(height) {
    for (let index = 1; index < WHISK.length; index += 1) {
        const [radius, top] = WHISK[index - 1];
        const [nextRadius, bottom] = WHISK[index];

        if (-height >= bottom) {
            return radius + ((nextRadius - radius) * (top + height)) / (top - bottom);
        }
    }

    return 0;
}

/**
 * The cream inside the balloon: just inside the wires where they press on it,
 * swelling out past them in between, lumpy, and drawn out past the end of
 * the balloon into a peak that carries on along the whisk and hooks over to
 * the right at its tip.
 */
function creamInWhisk() {
    const outline = [[0, CREAM_FOOT - 0.0005]];

    for (let step = 0; step <= 120; step += 1) {
        const y = CREAM_FOOT + ((CREAM_TOP - CREAM_FOOT) * step) / 120;
        // Past the balloon's end, the cream narrows on its own to the peak's point.
        const beyond = Math.max(y - 0.036, 0) / (CREAM_TOP - 0.036);
        const inside = Math.max(balloonRadius(Math.min(y, 0.036)), 0.0035);

        outline.push([y >= CREAM_TOP ? 0 : inside * (1 - beyond ** 0.9) + 0.00025 * (1 - beyond), y]);
    }

    const geometry = lathe(outline, 128);
    const position = geometry.attributes.position;

    for (let index = 0; index < position.count; index += 1) {
        const x = position.getX(index);
        const y = position.getY(index);
        const z = position.getZ(index);
        const betweenWires = 1 - (0.5 + 0.5 * Math.cos(8 * Math.atan2(x, z))) ** 2;
        const caged = smoothstep(CREAM_FOOT, CREAM_FOOT + 0.008, y) * (1 - smoothstep(0.034, 0.04, y));
        const grow = 0.86 + 0.19 * betweenWires * caged;
        const peak = Math.max(y - 0.04, 0) / (CREAM_TOP - 0.04);

        // The peak carries on along the whisk, leaning up a little, and hooks over at its tip.
        position.setXYZ(index, x * grow - 0.0025 * peak * peak + 0.0045 * smoothstep(0.72, 1, peak) ** 1.5, y - 0.0012 * peak ** 6, z * grow);
    }

    return roughen(geometry, 0.0005, 120, 13);
}

/** Cream clinging to one wire between two heights, thicker and thinner along it. */
function wireCoat(angle, from, to, seed) {
    const centres = [];
    const sizes = [];

    for (let step = 0; step <= 24; step += 1) {
        const t = step / 24;
        const y = from + (to - from) * t;
        const reach = balloonRadius(y) + 0.0001;

        centres.push(new Vector3(Math.sin(angle) * reach, y, Math.cos(angle) * reach));
        sizes.push((0.00065 + 0.0003 * Math.sin(t * 9 + seed)) * Math.sin(Math.PI * t) ** 0.4);
    }

    return sweep(centres, sizes, 10, 1);
}

/**
 * A tube of varying thickness along a path of points, closed at the start
 * (and at the end, where its size reaches nothing), its section squashed to
 * this share of its width across the path's up. The section is carried along
 * the path without twisting.
 */
function sweep(centres, sizes, around, squash) {
    const steps = centres.length - 1;
    const tangents = centres.map((centre, index) => centres[Math.min(index + 1, steps)].clone().sub(centres[Math.max(index - 1, 0)]).normalize());
    const up = new Vector3(0, 1, 0).projectOnPlane(tangents[0]).normalize();
    const turn = new Quaternion();
    const side = new Vector3();
    const positions = [];
    const indices = [];

    tangents.forEach((tangent, step) => {
        if (step > 0) {
            up.applyQuaternion(turn.setFromUnitVectors(tangents[step - 1], tangent)).normalize();
        }

        side.crossVectors(tangent, up).normalize();

        for (let index = 0; index <= around; index += 1) {
            const angle = (index / around) * Math.PI * 2;
            const across = Math.cos(angle) * sizes[step];
            const upwards = Math.sin(angle) * sizes[step] * squash;

            positions.push(centres[step].x + side.x * across + up.x * upwards, centres[step].y + side.y * across + up.y * upwards, centres[step].z + side.z * across + up.z * upwards);
        }
    });

    for (let step = 0; step < steps; step += 1) {
        for (let index = 0; index < around; index += 1) {
            const a = step * (around + 1) + index;
            const b = a + around + 1;

            indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }

    const start = positions.length / 3;

    positions.push(centres[0].x, centres[0].y, centres[0].z);

    for (let index = 0; index < around; index += 1) {
        indices.push(start, index + 1, index);
    }

    const geometry = new BufferGeometry();

    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);

    return smooth(geometry);
}

/**
 * The white of an egg spread out: an uneven, rounded outline, a plump raised
 * edge, and a flatter middle a little lower, where the yolk sits.
 */
function eggWhite(radius, height) {
    const geometry = lathe(
        [
            [0, 0],
            [0.9, 0],
            [0.985, 0.1],
            [1, 0.45],
            [0.975, 0.82],
            [0.9, 1],
            [0.8, 0.97],
            [0.68, 0.84],
            [0.4, 0.8],
            [0, 0.8],
        ].map(([across, up]) => [across * radius, up * height]),
        96,
    );
    const position = geometry.attributes.position;

    for (let index = 0; index < position.count; index += 1) {
        const x = position.getX(index);
        const z = position.getZ(index);
        const angle = Math.atan2(x, z);
        const outline = 1 + 0.13 * Math.sin(2 * angle + 0.6) + 0.07 * Math.sin(3 * angle + 1.9) + 0.035 * Math.sin(5 * angle + 0.4);

        position.setXYZ(index, x * outline, position.getY(index), z * outline);
    }

    return smooth(geometry);
}

/** A piece of dried fruit: a squashed ball, wrinkled all over. */
function driedFruit(radius, squash, wrinkle, frequency, seed) {
    return roughen(new SphereGeometry(radius, 20, 14).scale(...squash), wrinkle, frequency, seed);
}

/** A chocolate chip: a flat round foot rising to a soft point. */
function chocolateChip(radius, height) {
    return smooth(
        lathe(
            [
                [0, 0],
                [radius * 0.95, 0],
                [radius, height * 0.1],
                [radius * 0.78, height * 0.38],
                [radius * 0.36, height * 0.75],
                [0, height],
            ],
            24,
        ),
    );
}

/** A roasted coffee bean: a flattened oval with a groove down the middle of its flat side. */
function coffeeBean(length) {
    const geometry = new SphereGeometry(length / 2, 28, 18).scale(1, 0.62, 0.74);
    const position = geometry.attributes.position;

    for (let index = 0; index < position.count; index += 1) {
        const y = position.getY(index);
        const z = position.getZ(index);
        const groove = Math.exp(-((z / (length * 0.07)) ** 2)) * smoothstep(0, length * 0.12, y);

        position.setY(index, y - length * 0.11 * groove);
    }

    return smooth(geometry);
}

/** A cookie wafer: a thick disc with a softly scalloped edge and a rough baked surface. */
function cookieWafer(radius, thickness) {
    const geometry = new CylinderGeometry(radius, radius, thickness, 72, 2);
    const position = geometry.attributes.position;

    for (let index = 0; index < position.count; index += 1) {
        const x = position.getX(index);
        const z = position.getZ(index);
        const out = Math.hypot(x, z) / radius;
        const scallop = 1 + 0.018 * Math.cos(24 * Math.atan2(x, z)) * out ** 8;

        position.setXYZ(index, x * scallop, position.getY(index), z * scallop);
    }

    return roughen(geometry, 0.00008, 2200, 23);
}

/** A box with rounded edges and corners of the given radius, finely divided so it can be shaped further. */
function roundedBox(width, height, depth, radius, detail) {
    const geometry = new BoxGeometry(width, height, depth, Math.ceil((width / radius) * detail), Math.ceil((height / radius) * detail), Math.ceil((depth / radius) * detail));
    const position = geometry.attributes.position;
    const inner = new Vector3(width / 2 - radius, height / 2 - radius, depth / 2 - radius);
    const point = new Vector3();
    const core = new Vector3();

    for (let index = 0; index < position.count; index += 1) {
        point.fromBufferAttribute(position, index);
        core.copy(point).clamp(inner.clone().negate(), inner);
        point.sub(core).setLength(radius).add(core);
        position.setXYZ(index, point.x, point.y, point.z);
    }

    return smooth(geometry);
}

/** A curl of butter: a ridged strip rolled into a loose spiral. */
function butterCurl(length, width, turns) {
    const geometry = new PlaneGeometry(length, width, 64, 8);
    const position = geometry.attributes.position;
    const total = turns * Math.PI * 2;
    const outer = length / (0.72 * total);
    const inner = outer * 0.45;

    for (let index = 0; index < position.count; index += 1) {
        const along = (position.getX(index) + length / 2) / length;
        const across = position.getY(index);
        const angle = along * total;
        const radius = outer + (inner - outer) * along + 0.00022 * Math.sin((across / width) * Math.PI * 12);

        position.setXYZ(index, radius * Math.sin(angle), outer - radius * Math.cos(angle), across + along * width * 0.35);
    }

    geometry.computeVertexNormals();

    return geometry;
}

/** An egg's outline from the bottom (t = 0) to the top (t = pi), a little fuller below its middle. */
function eggOutline(width, height, from, to, steps) {
    const outline = [];

    for (let step = 0; step <= steps; step += 1) {
        const t = from + ((to - from) * step) / steps;

        outline.push([Math.max((width / 2) * Math.sin(t) * (1 + 0.09 * Math.cos(t)), 0), (-height / 2) * Math.cos(t)]);
    }

    return outline;
}

/** Breaks the top ('max') or bottom ('min') edge of a shell into a zigzag, pulling a band beside it along so its rows never cross. */
function zigzag(geometry, end, depth, band, seed) {
    const position = geometry.attributes.position;
    let low = Infinity;
    let high = -Infinity;

    for (let index = 0; index < position.count; index += 1) {
        low = Math.min(low, position.getY(index));
        high = Math.max(high, position.getY(index));
    }

    for (let index = 0; index < position.count; index += 1) {
        const y = position.getY(index);
        const angle = Math.atan2(position.getX(index), position.getZ(index));
        const wave = (angle / (Math.PI * 2)) * 9 + 0.35 * Math.sin(angle * 3 + seed);
        const tooth = Math.abs((((wave % 1) + 1) % 1) * 2 - 1);
        const weight = end === 'max' ? MathUtils.clamp((y - (high - band)) / band, 0, 1) : MathUtils.clamp((low + band - y) / band, 0, 1);

        position.setY(index, y + (end === 'max' ? -1 : 1) * depth * tooth * weight);
    }
}

function lathe(outline, segments) {
    return new LatheGeometry(
        outline.map(([x, y]) => new Vector2(x, y)),
        segments,
    );
}

/** Joins a lathe's seam and poles, so its shading has no line down one side. */
function smooth(geometry) {
    geometry.deleteAttribute('uv');
    geometry.deleteAttribute('normal');

    const merged = mergeVertices(geometry, 1e-7);

    geometry.dispose();
    merged.computeVertexNormals();

    return merged;
}

/** Pushes a surface in and out along its normals with soft noise, for powder and cream. */
function roughen(geometry, amount, frequency, seed) {
    const merged = smooth(geometry);
    const position = merged.attributes.position;
    const normal = merged.attributes.normal;

    for (let index = 0; index < position.count; index += 1) {
        const x = position.getX(index);
        const y = position.getY(index);
        const z = position.getZ(index);
        const shift = amount * (fbm(x * frequency, y * frequency, z * frequency, seed) * 2 - 1);

        position.setXYZ(index, x + normal.getX(index) * shift, y + normal.getY(index) * shift, z + normal.getZ(index) * shift);
    }

    merged.computeVertexNormals();

    return merged;
}

function points(c, positions, material) {
    const geometry = c.keep(new BufferGeometry());

    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));

    return new Points(geometry, material);
}

/* Materials. */

function materials(keep, environment) {
    const standard = (parameters) => keep(new MeshStandardMaterial(parameters));
    // The glossy ones reflect the room at full strength; the scene's own reflections are kept soft for the scone.
    const glossy = (parameters) => keep(new MeshPhysicalMaterial({ envMap: environment, ...parameters }));
    const speck = keep(speckTexture());

    return {
        flour: standard({ color: '#f1ede5', roughness: 1 }),
        dust: keep(new PointsMaterial({ color: '#f6f2ea', size: 0.0034, map: speck, transparent: true, opacity: 0.92, depthWrite: false })),
        haze: keep(new PointsMaterial({ color: '#f6f2ea', size: 0.011, map: speck, transparent: true, opacity: 0.16, depthWrite: false })),
        // The egg after the owner's reference: smooth glossy white shell, opaque glossy white, a lemon-gold yolk.
        shell: glossy({ color: '#f3f0ea', roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.1, envMapIntensity: 0.6, side: FrontSide }),
        shellInside: glossy({ color: '#faf8f3', roughness: 0.25, clearcoat: 0.5, envMapIntensity: 0.5, side: BackSide }),
        yolk: glossy({ color: '#efc21f', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.7 }),
        white: glossy({ color: '#f7f4ee', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.8 }),
        // Thick whipped cream: ivory with a soft sheen, as in the owner's reference.
        cream: glossy({ color: '#f6efe0', roughness: 0.4, clearcoat: 0.2, clearcoatRoughness: 0.3, envMapIntensity: 0.45, side: DoubleSide }),
        steel: glossy({ color: '#d4d4d2', metalness: 1, roughness: 0.22, envMapIntensity: 1 }),
        butter: glossy({ color: '#f3d77f', roughness: 0.34, sheen: 0.6, sheenColor: '#fff6d6', sheenRoughness: 0.5, envMapIntensity: 0.45, side: DoubleSide }),
        leaf: standard({ color: '#ffffff', roughness: 0.58, side: DoubleSide }),
        crumb: standard({ color: '#d4ae75', roughness: 0.95, flatShading: true }),
        // Dried fruit, chocolate chips and coffee beans: each piece's own colour, with a soft sugary sheen.
        fruit: glossy({ color: '#ffffff', roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.5 }),
        matcha: standard({ color: '#7f9a3a', roughness: 1 }),
        matchaDust: keep(new PointsMaterial({ color: '#8fab45', size: 0.0034, map: speck, transparent: true, opacity: 0.92, depthWrite: false })),
        matchaHaze: keep(new PointsMaterial({ color: '#9db857', size: 0.011, map: speck, transparent: true, opacity: 0.16, depthWrite: false })),
        cookie: standard({ color: '#2a1d19', roughness: 0.85 }),
        filling: standard({ color: '#f5f0e6', roughness: 0.6 }),
        creamCheese: glossy({ color: '#f6f0e1', roughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.4, envMapIntensity: 0.3 }),
        chocolate: glossy({ color: '#3b2216', roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 0.5 }),
        lemonRind: glossy({ color: '#f0c22b', roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.4, side: DoubleSide }),
        lemonFlesh: standard({ map: keep(lemonTexture()), roughness: 0.3 }),
    };
}

/** The cut face of a lemon: a thin yellow rind, white pith, and ten pale, juicy segments round a white middle. */
function lemonTexture() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const size = 256;
    const middle = size / 2;

    canvas.width = size;
    canvas.height = size;
    context.fillStyle = '#f2c52e';
    context.fillRect(0, 0, size, size);
    context.fillStyle = '#fbf6e4';
    context.beginPath();
    context.arc(middle, middle, middle * 0.94, 0, Math.PI * 2);
    context.fill();

    for (let segment = 0; segment < 10; segment += 1) {
        const from = (segment / 10) * Math.PI * 2 + 0.05;
        const to = ((segment + 1) / 10) * Math.PI * 2 - 0.05;
        const juice = context.createRadialGradient(middle, middle, middle * 0.1, middle, middle, middle * 0.84);

        juice.addColorStop(0, '#f7e48a');
        juice.addColorStop(1, '#f3d551');
        context.fillStyle = juice;
        context.beginPath();
        context.moveTo(middle + Math.cos((from + to) / 2) * middle * 0.1, middle + Math.sin((from + to) / 2) * middle * 0.1);
        context.arc(middle, middle, middle * 0.84, from, to);
        context.closePath();
        context.fill();
    }

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;

    return texture;
}

/** A soft round speck, for flour dust. */
function speckTexture() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);

    canvas.width = 64;
    canvas.height = 64;
    glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
    glow.addColorStop(0.45, 'rgba(255, 255, 255, 0.65)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;

    return texture;
}

/* Helpers. */

function group(...children) {
    const parent = new Group();

    parent.add(...children);

    return parent;
}

function place(object, position, rotation) {
    object.position.fromArray(position);
    object.rotation.fromArray(rotation);

    return object;
}

function smoothstep(from, to, x) {
    const t = MathUtils.clamp((x - from) / (to - from), 0, 1);

    return t * t * (3 - 2 * t);
}

/** A small repeatable random sequence, so everything lands in the same place on every visit. */
function seeded(seed) {
    let state = seed;

    return () => {
        state = (state * 16807) % 2147483647;

        return (state - 1) / 2147483646;
    };
}

function hash(x, y, z, seed) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683) ^ Math.imul(seed | 0, 2246822519);

    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;

    return (h >>> 0) / 4294967296;
}

/** Smooth value noise in three dimensions, 0 to 1. */
function noise(x, y, z, seed) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const fade = (t) => t * t * (3 - 2 * t);
    const u = fade(x - xi);
    const v = fade(y - yi);
    const w = fade(z - zi);
    const corner = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz, seed);
    const mix = (a, b, t) => a + (b - a) * t;

    return mix(mix(mix(corner(0, 0, 0), corner(1, 0, 0), u), mix(corner(0, 1, 0), corner(1, 1, 0), u), v), mix(mix(corner(0, 0, 1), corner(1, 0, 1), u), mix(corner(0, 1, 1), corner(1, 1, 1), u), v), w);
}

/** Three octaves of noise, 0 to 1. */
function fbm(x, y, z, seed) {
    let sum = 0;
    let amplitude = 0.5;
    let frequency = 1;
    let total = 0;

    for (let octave = 0; octave < 3; octave += 1) {
        sum += amplitude * noise(x * frequency, y * frequency, z * frequency, seed + octave * 31);
        total += amplitude;
        amplitude *= 0.5;
        frequency *= 2;
    }

    return sum / total;
}
