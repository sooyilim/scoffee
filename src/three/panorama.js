import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Texture, WebGLRenderer } from 'three';

/**
 * The café's 360° photo, drawn on the inside of a sphere round the camera, and
 * the move between its cabinet and the front-facing cabinet still: a mesh
 * whose corners travel from where each point of the cabinet lies on the
 * sphere to where it lies on the still's rect, while its colour turns from
 * the photo's to the still's and the rest of the photo fades away.
 *
 * This module only draws. The scene decides where the camera looks and how
 * far the move has got; see src/scenes/PanoramaScene.tsx. The mesh's points
 * come from src/scenes/cabinetMorph.ts. Types are in panorama.d.ts, because
 * three ships without its own.
 */

const SPHERE_RADIUS = 10;
/** Enough segments that straight lines in the photo stay straight on screen. */
const WIDTH_SEGMENTS = 128;
const HEIGHT_SEGMENTS = 64;
const RADIANS_PER_DEGREE = Math.PI / 180;

/** Moves each corner from its place on the sphere to its place on the still, and divides by a depth that goes from the sphere's to none, so the photo is drawn true at the start and the still flat at the end. */
const MORPH_VERTEX_SHADER = /* glsl */ `
    attribute vec2 still;

    uniform float progress;
    uniform vec4 rect;

    varying vec3 vDirection;
    varying vec2 vStill;

    void main() {
        vec4 start = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec2 end = vec2(rect.x + still.x * rect.z, rect.y - still.y * rect.w);
        // Every corner lies in front of the camera at the cabinet; the floor only keeps a stray one from dividing by zero.
        float startDepth = max(start.w, 0.0001);
        float depth = mix(startDepth, 1.0, progress);

        vDirection = position;
        vStill = still;
        gl_Position = vec4(mix(start.xy / startDepth, end, progress) * depth, 0.0, depth);
    }
`;

/** The photo where the point lies in it, the still at the point, and between them by the blend. Past the still's edges only the photo shows, fading out. */
const MORPH_FRAGMENT_SHADER = /* glsl */ `
    #define PI 3.141592653589793

    uniform sampler2D photo;
    uniform sampler2D stillImage;
    uniform float blend;
    uniform float margin;

    varying vec3 vDirection;
    varying vec2 vStill;

    void main() {
        vec3 direction = normalize(vDirection);
        vec2 photoUv = vec2(fract(atan(direction.z, direction.x) / (2.0 * PI)), 1.0 - acos(clamp(direction.y, -1.0, 1.0)) / PI);
        vec2 outside = max(max(-vStill, vStill - 1.0), 0.0);
        float onStill = 1.0 - smoothstep(0.0, 0.04, max(outside.x, outside.y));
        vec4 fromPhoto = texture2D(photo, photoUv);
        vec4 fromStill = texture2D(stillImage, vec2(clamp(vStill.x, 0.0, 1.0), 1.0 - clamp(vStill.y, 0.0, 1.0)));

        gl_FragColor = vec4(mix(fromPhoto.rgb, fromStill.rgb, blend * onStill), mix(margin, 1.0, onStill));

        #include <colorspace_fragment>
    }
`;

/**
 * @param {HTMLCanvasElement} canvas
 * @returns {import('./panorama').PanoramaRenderer}
 */
export function createPanoramaRenderer(canvas) {
    // See-through, so the cabinet still under the canvas shows as the photo fades during the move.
    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    const scene = new Scene();
    const camera = new PerspectiveCamera(60, 1, 0.1, SPHERE_RADIUS * 2);
    const geometry = new SphereGeometry(SPHERE_RADIUS, WIDTH_SEGMENTS, HEIGHT_SEGMENTS);
    const material = new MeshBasicMaterial({ transparent: true });
    const morphMaterial = new ShaderMaterial({
        vertexShader: MORPH_VERTEX_SHADER,
        fragmentShader: MORPH_FRAGMENT_SHADER,
        uniforms: {
            photo: { value: null },
            stillImage: { value: null },
            progress: { value: 0 },
            rect: { value: [0, 0, 0, 0] },
            blend: { value: 0 },
            margin: { value: 1 },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
    });
    const morphGeometry = new BufferGeometry();
    const morph = new Mesh(morphGeometry, morphMaterial);
    const size = { width: 1, height: 1 };

    // Turned inside out, so the photo faces the camera at the centre and reads the right way round.
    geometry.scale(-1, 1, 1);
    scene.add(new Mesh(geometry, material));
    // Drawn over the photo; never culled, because the shader moves it away from where its points lie.
    morph.renderOrder = 1;
    morph.frustumCulled = false;
    morph.visible = false;
    scene.add(morph);
    // Turn, then tilt: the horizon stays level whichever way the camera faces.
    camera.rotation.order = 'YXZ';

    return {
        maxTextureSize: renderer.capabilities.maxTextureSize,

        setImage(image) {
            const texture = imageTexture(image);

            material.map?.dispose();
            material.map = texture;
            material.needsUpdate = true;
            morphMaterial.uniforms.photo.value = texture;
            // Upload now, so the first frame of the move into the café does not wait on it.
            renderer.initTexture(texture);
        },

        setCabinet(image, mesh) {
            const texture = imageTexture(image);
            const positions = new Float32Array((mesh.angles.length / 2) * 3);

            for (let corner = 0; corner < mesh.angles.length / 2; corner++) {
                positions.set(sphereDirection(mesh.angles[corner * 2], mesh.angles[corner * 2 + 1]).map((axis) => axis * SPHERE_RADIUS), corner * 3);
            }

            morphGeometry.setAttribute('position', new BufferAttribute(positions, 3));
            morphGeometry.setAttribute('still', new BufferAttribute(mesh.still, 2));
            morphGeometry.setIndex(new BufferAttribute(mesh.index, 1));
            morphMaterial.uniforms.stillImage.value?.dispose();
            morphMaterial.uniforms.stillImage.value = texture;
            renderer.initTexture(texture);
        },

        setSize(width, height, pixelRatio) {
            renderer.setPixelRatio(pixelRatio);
            renderer.setSize(width, height, false);
            camera.aspect = width / height;
            size.width = width;
            size.height = height;
        },

        render(yaw, pitch, verticalFov, step) {
            // The sphere's texture starts a quarter turn left of where the camera faces by default.
            camera.rotation.set(pitch * RADIANS_PER_DEGREE, Math.PI / 2 - yaw * RADIANS_PER_DEGREE, 0);
            camera.fov = verticalFov;
            camera.updateProjectionMatrix();
            material.opacity = step ? step.photo : 1;
            morph.visible = Boolean(step && morphMaterial.uniforms.stillImage.value);

            if (step) {
                const { left, top, width, height } = step.rect;
                const uniforms = morphMaterial.uniforms;

                // The still's rect in clip space: left, top, width and height, with y up.
                uniforms.rect.value = [(left / size.width) * 2 - 1, 1 - (top / size.height) * 2, (width / size.width) * 2, (height / size.height) * 2];
                uniforms.progress.value = step.progress;
                uniforms.blend.value = step.blend;
                uniforms.margin.value = step.margin;
            }

            renderer.render(scene, camera);
        },

        dispose() {
            material.map?.dispose();
            material.dispose();
            geometry.dispose();
            morphMaterial.uniforms.stillImage.value?.dispose();
            morphMaterial.dispose();
            morphGeometry.dispose();
            renderer.dispose();
        },
    };

    /** @param {HTMLImageElement} image */
    function imageTexture(image) {
        const texture = new Texture(image);

        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        texture.needsUpdate = true;

        return texture;
    }
}

/**
 * The unit vector towards a yaw and pitch in degrees, in the sphere's frame:
 * where the camera, turned to that yaw and tilted to that pitch, would face.
 *
 * @param {number} yaw
 * @param {number} pitch
 * @returns {[number, number, number]}
 */
function sphereDirection(yaw, pitch) {
    const turn = yaw * RADIANS_PER_DEGREE;
    const tilt = pitch * RADIANS_PER_DEGREE;

    return [-Math.cos(turn) * Math.cos(tilt), Math.sin(tilt), -Math.sin(turn) * Math.cos(tilt)];
}
