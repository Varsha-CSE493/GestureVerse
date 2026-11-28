
import * as THREE from
    "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

import {
    FilesetResolver,
    HandLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

// ==========================================
// 1. HTML ELEMENTS
// ==========================================

const getElement = (id) => {
    const element = document.getElementById(id);

    if (!element) {
        console.error(`HTML element not found: #${id}`);
    }

    return element;
};

const container = getElement("solar-container");
const video = getElement("webcam");
const arVideo = getElement("ar-webcam");
const canvas = getElement("hand-canvas");

const status = getElement("gesture-status");
const startButton = getElement("start-camera");

const anchorButton = getElement("toggle-anchor");
const anchorStatus = getElement("anchor-status");
const changeObjectButton = getElement("change-object");
const cameraDeviceSelect = getElement("camera-device");
const stopCameraButton = getElement("stop-camera");
const cameraLiveLabel = getElement("camera-live-label");
const pinchSensitivityInput = getElement("pinch-sensitivity");
const pinchSensitivityValue = getElement("pinch-sensitivity-value");
const pointerSmoothingInput = getElement("pointer-smoothing");
const pointerSmoothingValue = getElement("pointer-smoothing-value");
const qualitySelect = getElement("performance-quality");
const interactionModeSelect = getElement("object-interaction-mode");
const themeSelect = getElement("scene-theme");
const reducedMotionInput = getElement("reduced-motion");
const fpsDisplay = getElement("fps-value");
const confidenceDisplay = getElement("confidence-value");
const latencyDisplay = getElement("latency-value");
const saveLayoutButton = getElement("save-layout");
const loadLayoutButton = getElement("load-layout");
const particleCountDisplay = getElement("particle-count-display");

const arButton = getElement("ar-mode");
const virtualButton = getElement("virtual-mode");

const modeLabel = getElement("mode-label");
const modeDescription = getElement("mode-description");

const handsCountDisplay = getElement("hands-count");
const gestureDisplay = getElement("current-gesture");

const selectedObjectDisplay = getElement("selected-object");
const hoveredObjectDisplay = getElement("hover-object");
const objectPositionDisplay = getElement("object-position");
const resetButton = getElement("reset-world");

const arHint = document.querySelector(".ar-hint");

if (
    !container || !video || !arVideo || !canvas ||
    !status || !startButton || !anchorButton || !changeObjectButton ||
    !cameraDeviceSelect || !stopCameraButton || !cameraLiveLabel ||
    !pinchSensitivityInput || !pinchSensitivityValue ||
    !pointerSmoothingInput || !pointerSmoothingValue ||
    !qualitySelect || !interactionModeSelect || !themeSelect || !reducedMotionInput ||
    !fpsDisplay || !confidenceDisplay || !latencyDisplay ||
    !saveLayoutButton || !loadLayoutButton || !particleCountDisplay ||
    !anchorStatus || !arButton || !virtualButton ||
    !modeLabel || !modeDescription ||
    !handsCountDisplay || !gestureDisplay ||
    !selectedObjectDisplay || !hoveredObjectDisplay || !objectPositionDisplay ||
    !resetButton
) {
    throw new Error(
        "Some required HTML elements are missing. Check index.html."
    );
}

const ctx = canvas.getContext("2d");

const SETTINGS_STORAGE_KEY = "gestureverse-settings-v1";
const SCENE_STORAGE_KEY = "gestureverse-scene-v1";
const DEFAULT_SETTINGS = {
    pinchSensitivity: 0.32,
    pointerSmoothing: 0.55,
    quality: "standard",
    interactionMode: "move-scale",
    theme: "aurora",
    reducedMotion: false,
    gestures: {
        pinch: true,
        fist: true,
        shapes: true,
        twoHandZoom: true,
        openPalm: true
    }
};

function readStoredSettings() {
    try {
        const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (!stored) {
            return {
                ...DEFAULT_SETTINGS,
                gestures: { ...DEFAULT_SETTINGS.gestures }
            };
        }

        const parsed = JSON.parse(stored);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            throw new Error("Stored settings must be an object.");
        }

        return {
            ...DEFAULT_SETTINGS,
            ...parsed,
            gestures: {
                ...DEFAULT_SETTINGS.gestures,
                ...Object.fromEntries(
                    Object.keys(DEFAULT_SETTINGS.gestures).map(key => [
                        key,
                        typeof parsed.gestures?.[key] === "boolean"
                            ? parsed.gestures[key]
                            : DEFAULT_SETTINGS.gestures[key]
                    ])
                )
            }
        };
    } catch (error) {
        console.error("Could not load GestureVerse settings:", error);
        return {
            ...DEFAULT_SETTINGS,
            gestures: { ...DEFAULT_SETTINGS.gestures }
        };
    }
}

const settings = readStoredSettings();
settings.pinchSensitivity = THREE.MathUtils.clamp(
    Number(settings.pinchSensitivity) || DEFAULT_SETTINGS.pinchSensitivity,
    0.18,
    0.55
);
settings.pointerSmoothing = THREE.MathUtils.clamp(
    Number(settings.pointerSmoothing) || 0,
    0,
    0.9
);
settings.quality = ["low", "standard", "high"].includes(settings.quality)
    ? settings.quality
    : DEFAULT_SETTINGS.quality;
settings.theme = ["aurora", "ocean", "ember"].includes(settings.theme)
    ? settings.theme
    : DEFAULT_SETTINGS.theme;
settings.interactionMode = ["move-scale", "move", "scale"].includes(
    settings.interactionMode
)
    ? settings.interactionMode
    : DEFAULT_SETTINGS.interactionMode;
settings.reducedMotion = settings.reducedMotion === true;

function persistSettings() {
    try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch (error) {
        console.error("Could not save GestureVerse settings:", error);
        status.textContent = "Settings could not be saved in this browser.";
    }
}

function updateGestureDisplay(count, gesture) {
    handsCountDisplay.textContent = String(count);
    gestureDisplay.textContent = gesture;
}

function setCameraLive(active) {
    cameraLiveLabel.classList.toggle("offline", !active);
    cameraLiveLabel.querySelector(".live-text").textContent =
        active ? "LIVE" : "OFFLINE";
}

// ==========================================
// 2. THREE.JS SCENE
// ==========================================

const scene = new THREE.Scene();
scene.background = null;

const camera = new THREE.PerspectiveCamera(
    75,
    container.clientWidth / container.clientHeight,
    0.1,
    1000
);

camera.position.set(0, 0, 6);

const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
});

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, settings.quality === "high" ? 1.5 : 1)
);

renderer.setClearColor(0x000000, 0);

renderer.setSize(
    container.clientWidth,
    container.clientHeight
);

container.appendChild(renderer.domElement);
renderer.domElement.tabIndex = 0;
renderer.domElement.setAttribute(
    "aria-label",
    "Interactive 3D scene. Click or tap an object to select it."
);
renderer.domElement.style.touchAction = "none";

// ==========================================
// 3. CREATE 3D OBJECTS
// ==========================================

const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.5, 1.5),
    new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        metalness: 0.5,
        roughness: 0.2
    })
);

cube.position.set(-3, 0, 0);
cube.name = "Cube";
scene.add(cube);

const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 32, 32),
    new THREE.MeshStandardMaterial({
        color: 0x9b59ff,
        metalness: 0.5,
        roughness: 0.2
    })
);

sphere.position.set(0, 0, 0);
sphere.name = "Sphere";
scene.add(sphere);

const torus = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.3, 16, 100),
    new THREE.MeshStandardMaterial({
        color: 0xff3399,
        metalness: 0.5,
        roughness: 0.2
    })
);

torus.position.set(3, 0, 0);
torus.name = "Torus";
scene.add(torus);

const objects = [cube, sphere, torus];

const originalColors = new Map(
    objects.map(object => [
        object,
        object.material.color.getHex()
    ])
);

// ==========================================
// 4. LIGHTING
// ==========================================

const light = new THREE.PointLight(0xffffff, 100);
light.position.set(5, 5, 5);
scene.add(light);

const ambient = new THREE.AmbientLight(0xffffff, 2);
scene.add(ambient);

function applySceneTheme(theme) {
    const palette = {
        aurora: { point: 0xffffff, ambient: 0xffffff },
        ocean: { point: 0x7bcfff, ambient: 0x789cff },
        ember: { point: 0xff9a62, ambient: 0xff6a86 }
    };
    const colors = palette[theme];

    if (!colors) {
        throw new Error(`Unknown scene theme: ${theme}`);
    }

    light.color.setHex(colors.point);
    ambient.color.setHex(colors.ambient);
    container.dataset.theme = theme;
    themeSelect.value = theme;
}

// ==========================================
// 5. PARTICLE EFFECT SYSTEM
// ==========================================

let PARTICLE_COUNT = {
    low: 1000,
    standard: 3000,
    high: 6000
}[settings.quality];

let particleGeometry;
let particleMaterial;
let particleSystem;

let particlePositions;
let spreadPositions;
let gatherPositions;
let heartPositions;
let starPositions;
let galaxyPositions;

let particleMode = "spread";
let manuallySelectedParticlePreset = false;

function createParticleSystem() {

    particleGeometry = new THREE.BufferGeometry();

    particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    spreadPositions = new Float32Array(PARTICLE_COUNT * 3);
    gatherPositions = new Float32Array(PARTICLE_COUNT * 3);
    heartPositions = new Float32Array(PARTICLE_COUNT * 3);
    starPositions = new Float32Array(PARTICLE_COUNT * 3);
    galaxyPositions = new Float32Array(PARTICLE_COUNT * 3);

    for (let i = 0; i < PARTICLE_COUNT; i++) {

        const i3 = i * 3;

        // SPREAD - SPHERE

        const radius = 2 + Math.random() * 2;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        const x = radius * Math.sin(phi) * Math.cos(theta);
        const y = radius * Math.sin(phi) * Math.sin(theta);
        const z = radius * Math.cos(phi);

        spreadPositions[i3] = x;
        spreadPositions[i3 + 1] = y;
        spreadPositions[i3 + 2] = z;

        // GATHER - CENTER

        gatherPositions[i3] =
            (Math.random() - 0.5) * 0.5;

        gatherPositions[i3 + 1] =
            (Math.random() - 0.5) * 0.5;

        gatherPositions[i3 + 2] =
            (Math.random() - 0.5) * 0.5;

        // HEART - FILLED SHAPE

        const t = Math.random() * Math.PI * 2;
        const fill = Math.sqrt(Math.random());

        const heartX = 16 * Math.pow(Math.sin(t), 3);

        const heartY =
            13 * Math.cos(t) -
            5 * Math.cos(2 * t) -
            2 * Math.cos(3 * t) -
            Math.cos(4 * t);

        const heartScale = 0.12 * fill;

        heartPositions[i3] = heartX * heartScale;
        heartPositions[i3 + 1] = heartY * heartScale;
        heartPositions[i3 + 2] =
            (Math.random() - 0.5) * 0.35;

        // STAR

        const starAngle = Math.random() * Math.PI * 2;

        const starRadius =
            (Math.random() < 0.5 ? 1.8 : 0.8) *
            Math.sqrt(Math.random());

        starPositions[i3] =
            Math.cos(starAngle) * starRadius;

        starPositions[i3 + 1] =
            Math.sin(starAngle) * starRadius;

        starPositions[i3 + 2] =
            (Math.random() - 0.5) * 0.3;

        // GALAXY

        const galaxyAngle =
            Math.random() * Math.PI * 8;

        const galaxyRadius =
            0.3 + Math.random() * 2.2;

        galaxyPositions[i3] =
            Math.cos(galaxyAngle) * galaxyRadius;

        galaxyPositions[i3 + 1] =
            (Math.random() - 0.5) * 0.3;

        galaxyPositions[i3 + 2] =
            Math.sin(galaxyAngle) * galaxyRadius;

        // INITIAL POSITION

        particlePositions[i3] = x;
        particlePositions[i3 + 1] = y;
        particlePositions[i3 + 2] = z;
    }

    particleGeometry.setAttribute(
        "position",
        new THREE.BufferAttribute(particlePositions, 3)
    );

    particleMaterial = new THREE.PointsMaterial({
        color: 0x00e5ff,
        size: 0.045,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    particleSystem = new THREE.Points(
        particleGeometry,
        particleMaterial
    );

    scene.add(particleSystem);
}

createParticleSystem();

// ==========================================
// 6. PARTICLE MODE CONTROL
// ==========================================

function setParticleMode(mode) {
    particleMode = mode;

    document.querySelectorAll("[data-particle-mode]").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.particleMode === mode
        );
    });

    switch (mode) {

        case "spread":
            particleMaterial.color.setHex(0x00e5ff);
            particleMaterial.size = 0.045;
            break;

        case "gather":
            particleMaterial.color.setHex(0xffcc00);
            particleMaterial.size = 0.055;
            break;

        case "heart":
            particleMaterial.color.setHex(0xff3399);
            particleMaterial.size = 0.055;
            break;

        case "star":
            particleMaterial.color.setHex(0x9b59ff);
            particleMaterial.size = 0.06;
            break;

        case "galaxy":
            particleMaterial.color.setHex(0xff33cc);
            particleMaterial.size = 0.05;
            break;
    }
}

function setParticleCount(count) {
    if (PARTICLE_COUNT === count) return;

    scene.remove(particleSystem);
    particleGeometry.dispose();
    particleMaterial.dispose();

    PARTICLE_COUNT = count;
    createParticleSystem();
    setParticleMode(particleMode);
    particleCountDisplay.textContent = `${count.toLocaleString()} Particles`;
}

function initializeSettingsControls() {
    pinchSensitivityInput.value = String(settings.pinchSensitivity);
    pinchSensitivityValue.textContent = settings.pinchSensitivity.toFixed(2);
    pointerSmoothingInput.value = String(settings.pointerSmoothing);
    pointerSmoothingValue.textContent =
        `${Math.round(settings.pointerSmoothing * 100)}%`;
    qualitySelect.value = settings.quality;
    interactionModeSelect.value = settings.interactionMode;
    reducedMotionInput.checked = settings.reducedMotion;
    particleCountDisplay.textContent =
        `${PARTICLE_COUNT.toLocaleString()} Particles`;
    applySceneTheme(settings.theme);
    setParticleMode(particleMode);

    pinchSensitivityInput.addEventListener("input", () => {
        settings.pinchSensitivity = Number(pinchSensitivityInput.value);
        pinchSensitivityValue.textContent =
            settings.pinchSensitivity.toFixed(2);
        persistSettings();
    });

    pointerSmoothingInput.addEventListener("input", () => {
        settings.pointerSmoothing = Number(pointerSmoothingInput.value);
        pointerSmoothingValue.textContent =
            `${Math.round(settings.pointerSmoothing * 100)}%`;
        persistSettings();
    });

    qualitySelect.addEventListener("change", () => {
        settings.quality = qualitySelect.value;
        const preset = {
            low: { particles: 1000, detectionInterval: 1000 / 10, pixelRatio: 1 },
            standard: { particles: 3000, detectionInterval: 1000 / 15, pixelRatio: 1 },
            high: { particles: 6000, detectionInterval: 1000 / 20, pixelRatio: 1.5 }
        }[settings.quality];

        setParticleCount(preset.particles);
        DETECTION_INTERVAL = preset.detectionInterval;
        renderer.setPixelRatio(
            Math.min(window.devicePixelRatio, preset.pixelRatio)
        );
        renderer.setSize(container.clientWidth, container.clientHeight);
        persistSettings();
    });

    interactionModeSelect.addEventListener("change", () => {
        settings.interactionMode = interactionModeSelect.value;
        persistSettings();
    });

    themeSelect.addEventListener("change", () => {
        settings.theme = themeSelect.value;
        applySceneTheme(settings.theme);
        persistSettings();
    });

    reducedMotionInput.addEventListener("change", () => {
        settings.reducedMotion = reducedMotionInput.checked;
        persistSettings();
    });

    document.querySelectorAll("[data-gesture-toggle]").forEach(input => {
        const gesture = input.dataset.gestureToggle;
        input.checked = Boolean(settings.gestures[gesture]);
        input.addEventListener("change", () => {
            settings.gestures[gesture] = input.checked;
            persistSettings();
        });
    });
}

document.querySelectorAll("[data-particle-mode]").forEach(button => {
    button.addEventListener("click", () => {
        manuallySelectedParticlePreset = true;
        setParticleMode(button.dataset.particleMode);
        status.textContent =
            "Particle preset changed: " +
            button.textContent.trim();
    });
});

initializeSettingsControls();

// ==========================================
// 7. PARTICLE ANIMATION
// ==========================================

function updateParticleAnimation() {

    let targetPositions;

    switch (particleMode) {

        case "gather":
            targetPositions = gatherPositions;
            break;

        case "heart":
            targetPositions = heartPositions;
            break;

        case "star":
            targetPositions = starPositions;
            break;

        case "galaxy":
            targetPositions = galaxyPositions;
            break;

        default:
            targetPositions = spreadPositions;
            break;
    }

    for (let i = 0; i < PARTICLE_COUNT * 3; i++) {

        particlePositions[i] +=
            (targetPositions[i] - particlePositions[i]) * 0.045;
    }

    particleGeometry.attributes.position.needsUpdate = true;

    if (!isReducedMotionEnabled()) {
        particleSystem.rotation.y += 0.002;
        particleSystem.rotation.x += 0.0005;
        particleSystem.position.y =
            Math.sin(performance.now() * 0.0005) * 0.08;
    }
}

function isReducedMotionEnabled() {
    return settings.reducedMotion ||
        Boolean(window.matchMedia &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

// ==========================================
// 8. APPLICATION VARIABLES
// ==========================================

let handLandmarker = null;
let cameraStream = null;
let cameraStarted = false;

let lastVideoTime = -1;
let lastDetectionTime = 0;
let fpsFrameCount = 0;
let fpsLastUpdate = performance.now();

let DETECTION_INTERVAL = {
    low: 1000 / 10,
    standard: 1000 / 15,
    high: 1000 / 20
}[settings.quality];

let selectedObject = null;
let selectionHelper = null;

let previousHandX = null;
let previousHandY = null;
let smoothedIndex = null;

let wasPinching = false;
let wasFist = false;

let initialTwoHandDistance = null;
let pinchStartDistance = null;
let pinchStartScale = 1;

let currentObjectScale = 1;
let handAnchorEnabled = false;

let lastColorGesture = null;
let selectionChangeRequested = false;
let pinchConfirmFrames = 0;
let fistConfirmFrames = 0;
let twoHandConfirmFrames = 0;
let colorGestureCandidate = null;
let colorGestureConfirmFrames = 0;

const targetObjectPosition = new THREE.Vector3();

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

const MIN_OBJECT_SCALE = 0.5;
const MAX_OBJECT_SCALE = 2.0;

// ==========================================
// 9. FINGER DETECTION HELPERS
// ==========================================

function landmarkDistance(a, b) {
    return Math.hypot(
        a.x - b.x,
        a.y - b.y,
        (a.z || 0) - (b.z || 0)
    );
}

function smoothPoint(point) {
    if (!smoothedIndex || settings.pointerSmoothing === 0) {
        smoothedIndex = { x: point.x, y: point.y, z: point.z || 0 };
        return smoothedIndex;
    }

    const response = 1 - settings.pointerSmoothing;
    smoothedIndex.x += (point.x - smoothedIndex.x) * response;
    smoothedIndex.y += (point.y - smoothedIndex.y) * response;
    smoothedIndex.z += ((point.z || 0) - smoothedIndex.z) * response;
    return smoothedIndex;
}

function jointAngleDegrees(a, joint, b) {
    const first = new THREE.Vector3(
        a.x - joint.x,
        a.y - joint.y,
        (a.z || 0) - (joint.z || 0)
    );
    const second = new THREE.Vector3(
        b.x - joint.x,
        b.y - joint.y,
        (b.z || 0) - (joint.z || 0)
    );

    if (first.lengthSq() === 0 || second.lengthSq() === 0) {
        return 0;
    }

    return THREE.MathUtils.radToDeg(first.angleTo(second));
}

function fingerFolded(hand, tip, pip, mcp) {
    const wristDistanceToTip = landmarkDistance(hand[tip], hand[0]);
    const wristDistanceToPip = landmarkDistance(hand[pip], hand[0]);
    const pipAngle = jointAngleDegrees(hand[mcp], hand[pip], hand[tip]);

    return wristDistanceToTip < wristDistanceToPip * 1.12 ||
        pipAngle < 145;
}

function fingerExtended(hand, tip, pip, mcp) {
    const wristDistanceToTip = landmarkDistance(hand[tip], hand[0]);
    const wristDistanceToPip = landmarkDistance(hand[pip], hand[0]);
    const pipAngle = jointAngleDegrees(hand[mcp], hand[pip], hand[tip]);

    return wristDistanceToTip > wristDistanceToPip * 1.08 &&
        pipAngle > 150;
}

function detectFist(hand) {

    const foldedCount = [
        fingerFolded(hand, 8, 6, 5),
        fingerFolded(hand, 12, 10, 9),
        fingerFolded(hand, 16, 14, 13),
        fingerFolded(hand, 20, 18, 17)
    ].filter(Boolean).length;

    return {
        isFist: foldedCount >= 3,
        foldedCount
    };
}

function isOpenPalm(hand) {
    return [
        fingerExtended(hand, 8, 6, 5),
        fingerExtended(hand, 12, 10, 9),
        fingerExtended(hand, 16, 14, 13),
        fingerExtended(hand, 20, 18, 17)
    ].every(Boolean);
}

// ==========================================
// 10. AR / VIRTUAL MODE
// ==========================================

function setMode(mode) {

    if (mode === "ar") {

        container.classList.add("ar-mode");

        arButton.classList.add("active");
        virtualButton.classList.remove("active");

        modeLabel.textContent = "AR MODE";

        modeDescription.textContent =
            "Camera-relative AR: 3D objects appear over your live webcam view.";

        if (!cameraStarted) {
            status.textContent =
                "Enable the camera to see the AR background.";
        }

    } else {

        container.classList.remove("ar-mode");

        virtualButton.classList.add("active");
        arButton.classList.remove("active");

        modeLabel.textContent = "VIRTUAL MODE";

        modeDescription.textContent =
            "Virtual mode: interact with 3D objects in a digital environment.";
    }
}

arButton.addEventListener("click", () => setMode("ar"));
virtualButton.addEventListener("click", () => setMode("virtual"));

// ==========================================
// 11. OBJECT INFORMATION PANEL
// ==========================================

function updateObjectPanel() {

    if (selectedObject) {

        selectedObjectDisplay.textContent =
            selectedObject.name;

        objectPositionDisplay.textContent =
            `X: ${selectedObject.position.x.toFixed(2)} | ` +
            `Y: ${selectedObject.position.y.toFixed(2)} | ` +
            `Z: ${selectedObject.position.z.toFixed(2)}`;

    } else {

        selectedObjectDisplay.textContent =
            "No Object Selected";

        objectPositionDisplay.textContent =
            "X: 0 | Y: 0 | Z: 0";
    }
}

// ==========================================
// 12. SELECT OBJECT
// ==========================================

function selectObject(object) {

    if (selectedObject) {
        selectedObject.material.emissive.setHex(0x000000);
        selectedObject.scale.setScalar(currentObjectScale);
    }

    if (selectionHelper) {
        scene.remove(selectionHelper);
        selectionHelper.geometry.dispose();
        selectionHelper.material.dispose();
        selectionHelper = null;
    }

    selectedObject = object;
    currentObjectScale = 1;

    if (!selectedObject) {

        handAnchorEnabled = false;
        selectionChangeRequested = false;
        pinchConfirmFrames = 0;
        fistConfirmFrames = 0;
        twoHandConfirmFrames = 0;
        colorGestureCandidate = null;
        colorGestureConfirmFrames = 0;

        anchorButton.textContent = "ENABLE PALM ANCHOR";
        anchorStatus.textContent = "Palm anchor is off";
        changeObjectButton.classList.remove("selection-ready");
        changeObjectButton.textContent = "CHANGE SELECTED OBJECT";

        updateObjectPanel();
        return;
    }

    selectedObject.material.emissive.setHex(0x244455);
    selectedObject.scale.setScalar(1.08);

    targetObjectPosition.copy(selectedObject.position);

    selectionHelper = new THREE.BoxHelper(
        selectedObject,
        0x00f5ff
    );

    selectionHelper.material.transparent = true;
    selectionHelper.material.opacity = 0.95;
    selectionHelper.material.depthTest = false;
    selectionHelper.renderOrder = 10;

    scene.add(selectionHelper);

    status.textContent = selectedObject.name + " selected!";

    if (handAnchorEnabled) {
        anchorStatus.textContent =
            selectedObject.name + " is following your palm";
    }

    updateObjectPanel();
}

let hoveredObject = null;

function objectAtClientPosition(clientX, clientY) {
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(objects, false)[0];
    return hit ? hit.object : null;
}

function setHoveredObject(object) {
    if (hoveredObject && hoveredObject !== selectedObject) {
        hoveredObject.material.emissive.setHex(0x000000);
    }

    hoveredObject = object;
    if (hoveredObject && hoveredObject !== selectedObject) {
        hoveredObject.material.emissive.setHex(0x102c3b);
    }

    hoveredObjectDisplay.textContent = hoveredObject
        ? hoveredObject.name
        : "No object under pointer";
}

renderer.domElement.addEventListener("pointermove", event => {
    setHoveredObject(
        objectAtClientPosition(event.clientX, event.clientY)
    );
});

renderer.domElement.addEventListener("pointerleave", () => {
    setHoveredObject(null);
});

renderer.domElement.addEventListener("pointerdown", event => {
    const object = objectAtClientPosition(event.clientX, event.clientY);
    if (object) {
        selectObject(object);
        selectionChangeRequested = false;
        changeObjectButton.classList.remove("selection-ready");
        changeObjectButton.textContent = "CHANGE SELECTED OBJECT";
        status.textContent = `${object.name} selected by pointer`;
        setHoveredObject(object);
    }
});

document.addEventListener("keydown", event => {
    if (event.target instanceof HTMLElement &&
        /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)) {
        return;
    }

    const objectIndex = Number(event.key) - 1;
    if (Number.isInteger(objectIndex) && objects[objectIndex]) {
        selectObject(objects[objectIndex]);
        status.textContent = `${objects[objectIndex].name} selected by keyboard`;
        return;
    }

    if (event.key === "Escape") {
        selectObject(null);
        status.textContent = "Object selection cleared";
        return;
    }

    if (!selectedObject) return;

    const movement = 0.1;
    const movementKeys = {
        ArrowLeft: [-movement, 0],
        ArrowRight: [movement, 0],
        ArrowUp: [0, movement],
        ArrowDown: [0, -movement]
    };

    if (movementKeys[event.key]) {
        event.preventDefault();
        targetObjectPosition.x += movementKeys[event.key][0];
        targetObjectPosition.y += movementKeys[event.key][1];
        status.textContent = "Object moved with keyboard";
    } else if (event.key === "+" || event.key === "=" || event.key === "-") {
        const scaleDelta = event.key === "-" ? -0.1 : 0.1;
        currentObjectScale = THREE.MathUtils.clamp(
            currentObjectScale + scaleDelta,
            MIN_OBJECT_SCALE,
            MAX_OBJECT_SCALE
        );
        selectedObject.scale.setScalar(currentObjectScale * 1.08);
        status.textContent = "Object scaled with keyboard";
    }
});

// ==========================================
// 13. FIND OBJECT AT FINGER POSITION
// ==========================================

function findObjectAtFinger(index) {

    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);

    const videoWidth = video.videoWidth || 320;
    const videoHeight = video.videoHeight || 240;

    const viewWidth = container.clientWidth;
    const viewHeight = container.clientHeight;

    const coverScale = Math.max(
        viewWidth / videoWidth,
        viewHeight / videoHeight
    );

    const displayedWidth = videoWidth * coverScale;
    const displayedHeight = videoHeight * coverScale;

    const cropX = (displayedWidth - viewWidth) / 2;
    const cropY = (displayedHeight - viewHeight) / 2;

    const screenX = 1 -
        ((index.x * displayedWidth - cropX) / viewWidth);

    const screenY =
        (index.y * displayedHeight - cropY) / viewHeight;

    pointer.x = screenX * 2 - 1;
    pointer.y = 1 - screenY * 2;

    raycaster.setFromCamera(pointer, camera);

    const intersections =
        raycaster.intersectObjects(objects, false);

    if (intersections.length > 0) {
        return intersections[0].object;
    }

    let closestObject = null;
    let closestDistance = Infinity;

    objects.forEach(object => {

        const projected = object
            .getWorldPosition(new THREE.Vector3())
            .project(camera);

        if (projected.z < -1 || projected.z > 1) {
            return;
        }

        const distance = Math.hypot(
            pointer.x - projected.x,
            pointer.y - projected.y
        );

        if (distance < closestDistance) {
            closestDistance = distance;
            closestObject = object;
        }
    });

    return closestDistance < 0.42
        ? closestObject
        : null;
}

// ==========================================
// 14. PALM ANCHOR
// ==========================================

function updatePalmAnchor(hand, worldHand) {

    if (!handAnchorEnabled || !selectedObject) {
        return;
    }

    const palm = hand[9];
    const palmWorld = worldHand ? worldHand[9] : null;

    const anchorX = THREE.MathUtils.clamp(
        (0.5 - palm.x) * 8,
        -3.5,
        3.5
    );

    const anchorY = THREE.MathUtils.clamp(
        (0.5 - palm.y) * 5,
        -2,
        2
    );

    const depth = palmWorld
        ? THREE.MathUtils.clamp(-palmWorld.z * 4, -1.2, 1.2)
        : selectedObject.position.z;

    targetObjectPosition.set(anchorX, anchorY, depth);
}

// ==========================================
// 15. PALM ANCHOR BUTTON
// ==========================================

anchorButton.addEventListener("click", () => {

    if (!selectedObject) {

        anchorStatus.textContent =
            "Select an object first, then enable palm anchor.";

        status.textContent =
            "Select an object before anchoring.";

        return;
    }

    handAnchorEnabled = !handAnchorEnabled;

    anchorButton.textContent = handAnchorEnabled
        ? "DISABLE PALM ANCHOR"
        : "ENABLE PALM ANCHOR";

    anchorStatus.textContent = handAnchorEnabled
        ? selectedObject.name + " is following your palm"
        : "Palm anchor is off";

    status.textContent = handAnchorEnabled
        ? "Palm anchor enabled - show one hand"
        : "Palm anchor disabled";

    if (handAnchorEnabled) {
        targetObjectPosition.copy(selectedObject.position);
    }
});

changeObjectButton.addEventListener("click", () => {
    selectionChangeRequested = true;
    changeObjectButton.classList.add("selection-ready");
    changeObjectButton.textContent = "AIM AT AN OBJECT, THEN PINCH";
    anchorStatus.textContent =
        "Object change mode is active";
    status.textContent =
        "Pinch near the object you want to control";
});

// ==========================================
// 16. START CAMERA AND LOAD MODEL
// ==========================================

async function refreshCameraDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return;

    try {
        const selectedDevice = cameraDeviceSelect.value;
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter(device => device.kind === "videoinput");
        cameraDeviceSelect.replaceChildren(
            new Option("Default camera", "")
        );

        cameras.forEach((device, index) => {
            cameraDeviceSelect.add(
                new Option(device.label || `Camera ${index + 1}`, device.deviceId)
            );
        });

        if (cameras.some(device => device.deviceId === selectedDevice)) {
            cameraDeviceSelect.value = selectedDevice;
        }
    } catch (error) {
        console.error("Could not list camera devices:", error);
        status.textContent = "Could not list camera devices. You can still try the default camera.";
    }
}

async function startCamera() {
    if (cameraStarted || cameraStarting) return;

    cameraStarting = true;
    startButton.disabled = true;
    startButton.textContent = "STARTING...";

    try {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("Camera access requires localhost or HTTPS in a supported browser.");
        }

        if (!handLandmarker) {
            status.textContent = "Loading hand-tracking engine...";
            const vision = await FilesetResolver.forVisionTasks(
                "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
            );

            status.textContent = "Loading hand model...";
            handLandmarker = await HandLandmarker.createFromOptions(vision, {
                baseOptions: {
                    modelAssetPath: "./models/hand_landmarker.task"
                },
                runningMode: "VIDEO",
                numHands: 2,
                minHandDetectionConfidence: 0.6,
                minHandPresenceConfidence: 0.6,
                minTrackingConfidence: 0.6
            });
        }

        status.textContent = "Requesting webcam permission...";
        const selectedDevice = cameraDeviceSelect.value;
        const videoConstraints = {
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 20, max: 25 }
        };

        if (selectedDevice) {
            videoConstraints.deviceId = { exact: selectedDevice };
        } else {
            videoConstraints.facingMode = "user";
        }

        cameraStream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: videoConstraints
        });

        video.srcObject = cameraStream;
        arVideo.srcObject = cameraStream;

        await Promise.all([
            video.play(),
            arVideo.play()
        ]);

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        cameraStarted = true;
        stopCameraButton.disabled = false;
        setCameraLive(true);
        const videoTrack = cameraStream.getVideoTracks()[0];
        if (videoTrack) {
            videoTrack.addEventListener("ended", () => {
                if (!cameraStarted) return;
                stopCamera();
                status.textContent = "Camera disconnected. Select a camera and restart tracking.";
            }, { once: true });
        }
        startButton.textContent = "CAMERA ACTIVE";
        startButton.disabled = true;
        cameraDeviceSelect.disabled = false;

        if (arHint) {
            arHint.style.display = "none";
        }

        lastVideoTime = -1;
        lastDetectionTime = 0;
        status.textContent = "Camera ready. Show one hand to begin.";
        await refreshCameraDevices();

    } catch (error) {
        console.error("Camera initialization error:", error);
        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
            cameraStream = null;
        }

        video.srcObject = null;
        arVideo.srcObject = null;

        cameraStarted = false;
        setCameraLive(false);
        stopCameraButton.disabled = true;
        cameraDeviceSelect.disabled = false;
        startButton.disabled = false;
        startButton.textContent = "TRY AGAIN";

        const errorMessage = error.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access in your browser settings."
            : error.name === "NotFoundError"
                ? "No camera was found. Connect a webcam and try again."
                : error.name === "NotReadableError"
                    ? "The camera is busy in another app. Close it and retry."
                    : error.message;
        status.textContent = "Camera error: " + errorMessage;
    } finally {
        cameraStarting = false;
    }
}

function stopCamera() {
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    video.pause();
    arVideo.pause();
    video.srcObject = null;
    arVideo.srcObject = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    cameraStarted = false;
    setCameraLive(false);
    cameraDeviceSelect.disabled = false;
    stopCameraButton.disabled = true;
    startButton.disabled = false;
    startButton.textContent = "START CAMERA";
    lastVideoTime = -1;
    lastDetectionTime = 0;
    previousHandX = null;
    previousHandY = null;
    smoothedIndex = null;
    wasPinching = false;
    wasFist = false;
    pinchConfirmFrames = 0;
    fistConfirmFrames = 0;
    twoHandConfirmFrames = 0;
    colorGestureCandidate = null;
    colorGestureConfirmFrames = 0;
    initialTwoHandDistance = null;
    updateGestureDisplay(0, "WAITING");
    confidenceDisplay.textContent = "--%";
    latencyDisplay.textContent = "-- ms";

    if (arHint) {
        arHint.style.display = "";
    }

    status.textContent = "Camera stopped. Your camera is no longer being used.";
}

let cameraStarting = false;

startButton.addEventListener("click", startCamera);
stopCameraButton.addEventListener("click", stopCamera);
cameraDeviceSelect.addEventListener("change", () => {
    if (cameraStarted) {
        stopCamera();
        startCamera();
    }
});

if (navigator.mediaDevices?.addEventListener) {
    navigator.mediaDevices.addEventListener("devicechange", refreshCameraDevices);
}
refreshCameraDevices();

// ==========================================
// 17. DRAW HAND LANDMARKS
// ==========================================

function drawHandLandmarks(hands) {

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    hands.forEach(hand => {

        hand.forEach(point => {

            ctx.beginPath();

            ctx.arc(
                point.x * canvas.width,
                point.y * canvas.height,
                4,
                0,
                Math.PI * 2
            );

            ctx.fillStyle = "#00ff99";
            ctx.fill();
        });
    });
}

// ==========================================
// 18. COLOR GESTURE DETECTION
// ==========================================

function detectColorGesture(hand) {

    const indexUp = fingerExtended(hand, 8, 6, 5);
    const middleUp = fingerExtended(hand, 12, 10, 9);
    const ringUp = fingerExtended(hand, 16, 14, 13);
    const pinkyUp = fingerExtended(hand, 20, 18, 17);

    // PEACE SIGN

    if (
        indexUp && middleUp &&
        fingerFolded(hand, 16, 14, 13) &&
        fingerFolded(hand, 20, 18, 17)
    ) {
        return {
            name: "PEACE SIGN",
            color: 0x00e5ff
        };
    }

    // THREE FINGERS

    if (
        indexUp && middleUp &&
        ringUp &&
        fingerFolded(hand, 20, 18, 17)
    ) {
        return {
            name: "THREE FINGERS",
            color: 0x9b59ff
        };
    }

    // ROCK SIGN

    if (
        indexUp &&
        fingerFolded(hand, 12, 10, 9) &&
        fingerFolded(hand, 16, 14, 13) &&
        pinkyUp
    ) {
        return {
            name: "ROCK SIGN",
            color: 0xff3399
        };
    }

    return null;
}

// ==========================================
// 19. HAND DETECTION
// ==========================================

function detectHands() {

    if (
        !handLandmarker ||
        video.readyState < 2 ||
        video.videoWidth === 0
    ) {
        return;
    }

    const now = performance.now();

    if (now - lastDetectionTime < DETECTION_INTERVAL) {
        return;
    }

    if (video.currentTime === lastVideoTime) {
        return;
    }

    lastDetectionTime = now;
    lastVideoTime = video.currentTime;

    const inferenceStarted = performance.now();
    let results;

    try {

        results = handLandmarker.detectForVideo(video, now);
        latencyDisplay.textContent =
            `${Math.round(performance.now() - inferenceStarted)} ms`;

    } catch (error) {

        console.error("Hand detection error:", error);
        status.textContent = "Hand tracking error";
        return;
    }

    const hands = results.landmarks || [];
    const handedness = results.handedness || [];
    const confidenceScores = handedness
        .flatMap(handCategories => handCategories)
        .map(category => category.score)
        .filter(score => Number.isFinite(score));
    confidenceDisplay.textContent = confidenceScores.length
        ? `${Math.round(
            confidenceScores.reduce((total, score) => total + score, 0) /
            confidenceScores.length * 100
        )}%`
        : hands.length
            ? "n/a"
            : "0%";

    updateGestureDisplay(hands.length, "DETECTING");
    drawHandLandmarks(hands);

    // NO HAND

    if (hands.length === 0) {

        status.textContent = "No Hand Detected";

        updateGestureDisplay(0, "WAITING");

        if (!manuallySelectedParticlePreset) {
            setParticleMode("spread");
        }

        previousHandX = null;
        previousHandY = null;
        smoothedIndex = null;

        initialTwoHandDistance = null;
        twoHandConfirmFrames = 0;

        wasPinching = false;
        wasFist = false;

        pinchStartDistance = null;
        lastColorGesture = null;
        pinchConfirmFrames = 0;
        fistConfirmFrames = 0;
        colorGestureCandidate = null;
        colorGestureConfirmFrames = 0;

        return;
    }

    // ======================================
    // 20. TWO-HAND ZOOM
    // ======================================

    const bothHandsOpen =
        settings.gestures.twoHandZoom &&
        hands.length >= 2 &&
        isOpenPalm(hands[0]) &&
        isOpenPalm(hands[1]);

    twoHandConfirmFrames = bothHandsOpen
        ? twoHandConfirmFrames + 1
        : 0;

    const isTwoHandZoom =
        bothHandsOpen &&
        twoHandConfirmFrames >= 3;

    if (bothHandsOpen && !isTwoHandZoom) {
        updateGestureDisplay(2, "HOLD OPEN PALMS");
        status.textContent = "Hold both open palms to zoom";
        previousHandX = null;
        previousHandY = null;
        smoothedIndex = null;
        return;
    }

    if (isTwoHandZoom) {

        const hand1 = hands[0][9];
        const hand2 = hands[1][9];

        const dx = hand1.x - hand2.x;
        const dy = hand1.y - hand2.y;

        const currentDistance = Math.sqrt(
            dx * dx + dy * dy
        );

        if (initialTwoHandDistance === null) {
            initialTwoHandDistance = currentDistance;
        }

        if (currentDistance > 0.01) {

            const zoomFactor =
                initialTwoHandDistance / currentDistance;

            const targetZoom = THREE.MathUtils.clamp(
                6 * zoomFactor,
                4,
                12
            );

            camera.position.z +=
                (targetZoom - camera.position.z) * 0.15;
        }

        manuallySelectedParticlePreset = false;
        setParticleMode("galaxy");

        particleMaterial.size = THREE.MathUtils.clamp(
            currentDistance * 0.12,
            0.035,
            0.09
        );

        status.textContent = "Two-Hand Zoom Active";

        updateGestureDisplay(2, "TWO-HAND ZOOM");

        previousHandX = null;
        previousHandY = null;

        wasPinching = false;
        wasFist = false;

        pinchStartDistance = null;
        lastColorGesture = null;
        pinchConfirmFrames = 0;
        fistConfirmFrames = 0;
        colorGestureCandidate = null;
        colorGestureConfirmFrames = 0;

        return;
    }

    initialTwoHandDistance = null;

    // ======================================
    // 21. ONE-HAND GESTURES
    // ======================================

    const hand = hands[0];

    const worldHand =
        results.worldLandmarks &&
        results.worldLandmarks[0]
            ? results.worldLandmarks[0]
            : null;

    updatePalmAnchor(hand, worldHand);

    const thumb = hand[4];
    const rawIndex = hand[8];
    const index = smoothPoint(rawIndex);

    if (!wasPinching) {
        setHoveredObject(findObjectAtFinger(index));
    }

    const pinchDistance = Math.hypot(
        thumb.x - rawIndex.x,
        thumb.y - rawIndex.y
    );

    const palmWidth = Math.max(
        Math.hypot(hand[5].x - hand[17].x, hand[5].y - hand[17].y),
        0.001
    );
    const pinchRatio = pinchDistance / palmWidth;

    const rawPinching = settings.gestures.pinch &&
        (wasPinching
            ? pinchRatio < settings.pinchSensitivity + 0.14
            : pinchRatio < settings.pinchSensitivity);

    pinchConfirmFrames = rawPinching
        ? pinchConfirmFrames + 1
        : 0;

    const isPinching =
        pinchConfirmFrames >= 3 &&
        rawPinching;

    const fistResult = detectFist(worldHand || hand);
    fistConfirmFrames = settings.gestures.fist && fistResult.isFist
        ? fistConfirmFrames + 1
        : 0;

    const isFist = settings.gestures.fist &&
        fistConfirmFrames >= 3 &&
        fistResult.isFist;

    // ======================================
    // 22. FIST - GATHER PARTICLES / SHRINK
    // ======================================

    if (isFist) {

        manuallySelectedParticlePreset = false;
        setParticleMode("gather");

        wasPinching = false;
        pinchConfirmFrames = 0;
        pinchStartDistance = null;
        lastColorGesture = null;
        colorGestureCandidate = null;
        colorGestureConfirmFrames = 0;

        const objectToShrink = selectedObject || cube;

        if (!wasFist) {

            currentObjectScale = selectedObject
                ? objectToShrink.scale.x / 1.08
                : objectToShrink.scale.x;
        }

        wasFist = true;

        currentObjectScale = Math.max(
            MIN_OBJECT_SCALE,
            currentObjectScale - 0.015
        );

        if (selectedObject) {

            objectToShrink.scale.setScalar(
                currentObjectScale * 1.08
            );

        } else {

            objectToShrink.scale.setScalar(
                currentObjectScale
            );
        }

        updateGestureDisplay(1, "FIST");

        status.textContent =
            "Fist detected (" + fistResult.foldedCount +
            "/4) - Shrinking " + objectToShrink.name;

        previousHandX = null;
        previousHandY = null;

        return;
    }

    wasFist = false;

    // ======================================
    // 23. PINCH - SELECT / MOVE / SCALE
    // ======================================

    if (isPinching) {

        lastColorGesture = null;
        fistConfirmFrames = 0;
        colorGestureCandidate = null;
        colorGestureConfirmFrames = 0;

        updateGestureDisplay(1, "PINCH");

        if (!wasPinching) {

            const shouldSelectObject =
                !selectedObject ||
                selectionChangeRequested;

            if (shouldSelectObject) {

                const object = findObjectAtFinger(index);

                if (object) {

                    selectObject(object);
                    selectionChangeRequested = false;
                    changeObjectButton.classList.remove("selection-ready");
                    changeObjectButton.textContent =
                        "CHANGE SELECTED OBJECT";

                    pinchStartDistance = Math.max(pinchRatio, 0.01);

                    pinchStartScale = currentObjectScale;

                } else {

                    status.textContent =
                        "Point closer to an object, then pinch!";
                }

            } else {

                pinchStartDistance = Math.max(pinchRatio, 0.01);

                pinchStartScale = currentObjectScale;
            }
        }

        wasPinching = true;

        if (selectedObject && pinchStartDistance !== null) {

            if (settings.interactionMode !== "move") {
                const scaleFactor =
                    pinchRatio / pinchStartDistance;

                currentObjectScale = THREE.MathUtils.clamp(
                    pinchStartScale * scaleFactor,
                    MIN_OBJECT_SCALE,
                    MAX_OBJECT_SCALE
                );

                selectedObject.scale.setScalar(
                    currentObjectScale * 1.08
                );
            }

            if (!handAnchorEnabled &&
                settings.interactionMode !== "scale") {

                const targetX = THREE.MathUtils.clamp(
                    (0.5 - index.x) * 8,
                    -3.5,
                    3.5
                );

                const targetY = THREE.MathUtils.clamp(
                    (0.5 - index.y) * 5,
                    -2,
                    2
                );

                targetObjectPosition.set(
                    targetX,
                    targetY,
                    selectedObject.position.z
                );
            }

            status.textContent = handAnchorEnabled
                ? "Palm anchored: " + selectedObject.name
                : `Pinch: ${settings.interactionMode.replace("-", " / ")} ${selectedObject.name}`;
        }

        previousHandX = null;
        previousHandY = null;

        return;
    }

    if (wasPinching) {
        pinchStartDistance = null;
    }

    wasPinching = false;

    // ======================================
    // 24. COLOR GESTURES + PARTICLES
    // ======================================

    const detectedColorGesture = settings.gestures.shapes
        ? detectColorGesture(worldHand || hand)
        : null;

    if (detectedColorGesture) {

        colorGestureConfirmFrames =
            colorGestureCandidate === detectedColorGesture.name
                ? colorGestureConfirmFrames + 1
                : 1;
        colorGestureCandidate = detectedColorGesture.name;

        if (colorGestureConfirmFrames < 3) {
            updateGestureDisplay(1, "HOLD GESTURE");
            status.textContent =
                "Hold " + detectedColorGesture.name + " briefly";
            previousHandX = null;
            previousHandY = null;
            return;
        }

        const colorGesture = detectedColorGesture;

        manuallySelectedParticlePreset = false;
        const objectToControl = selectedObject || cube;

        if (colorGesture.name === "PEACE SIGN") {

            setParticleMode("heart");

        } else if (colorGesture.name === "THREE FINGERS") {

            setParticleMode("star");

        } else if (colorGesture.name === "ROCK SIGN") {

            setParticleMode("galaxy");
        }

        if (lastColorGesture !== colorGesture.name) {

            objectToControl.material.color.setHex(
                colorGesture.color
            );

            console.log(
                colorGesture.name + " - Color changed!"
            );
        }

        lastColorGesture = colorGesture.name;

        updateGestureDisplay(1, colorGesture.name);

        status.textContent =
            colorGesture.name + " - " +
            objectToControl.name + " color changed";

        previousHandX = null;
        previousHandY = null;

        return;
    }

    colorGestureCandidate = null;
    colorGestureConfirmFrames = 0;
    lastColorGesture = null;

    // ======================================
    // 25. OPEN HAND - SPREAD / ROTATE
    // ======================================

    manuallySelectedParticlePreset = false;
    setParticleMode("spread");

    updateGestureDisplay(1, "OPEN HAND");

    const objectToRotate = selectedObject || cube;

    if (settings.gestures.openPalm && previousHandX !== null) {

        const movementX = index.x - previousHandX;
        const movementY = index.y - previousHandY;

        objectToRotate.rotation.y += movementX * 8;
        objectToRotate.rotation.x += movementY * 8;
    }

    previousHandX = settings.gestures.openPalm ? index.x : null;
    previousHandY = settings.gestures.openPalm ? index.y : null;

    status.textContent = settings.gestures.openPalm
        ? "Open Hand - " + objectToRotate.name
        : "Open palm rotation is disabled in gesture settings";
}

// ==========================================
// 26. ANIMATION LOOP
// ==========================================

function animate() {

    requestAnimationFrame(animate);
    fpsFrameCount += 1;
    const now = performance.now();

    if (now - fpsLastUpdate >= 1000) {
        const fps = Math.round(
            fpsFrameCount * 1000 / (now - fpsLastUpdate)
        );
        fpsDisplay.textContent = `${fps} FPS`;
        fpsFrameCount = 0;
        fpsLastUpdate = now;
    }

    if (!isReducedMotionEnabled()) {
        cube.rotation.y += 0.002;
        sphere.rotation.y += 0.002;
        torus.rotation.x += 0.002;
        torus.rotation.y += 0.002;
    }

    // PARTICLE ANIMATION

    updateParticleAnimation();

    // OBJECT MOVEMENT

    if (selectedObject) {

        selectedObject.position.lerp(
            targetObjectPosition,
            0.40
        );
    }

    if (selectionHelper) {
        selectionHelper.update();
    }

    updateObjectPanel();

    detectHands();

    renderer.render(scene, camera);
}

animate();

// ==========================================
// 27. RESPONSIVE WINDOW
// ==========================================

window.addEventListener("resize", () => {

    const width = container.clientWidth;
    const height = container.clientHeight;

    if (!width || !height) {
        return;
    }

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    renderer.setSize(width, height);

    renderer.setPixelRatio(
        Math.min(
            window.devicePixelRatio,
            settings.quality === "high" ? 1.5 : 1
        )
    );
});

// ==========================================
// 28. RESET ENVIRONMENT
// ==========================================

resetButton.addEventListener("click", () => {

    selectObject(null);

    cube.position.set(-3, 0, 0);
    sphere.position.set(0, 0, 0);
    torus.position.set(3, 0, 0);

    objects.forEach(object => {

        object.rotation.set(0, 0, 0);
        object.scale.set(1, 1, 1);
        object.material.emissive.setHex(0x000000);

        object.material.color.setHex(
            originalColors.get(object)
        );
    });

    camera.position.set(0, 0, 6);

    previousHandX = null;
    previousHandY = null;
    smoothedIndex = null;

    initialTwoHandDistance = null;

    wasPinching = false;
    wasFist = false;

    pinchStartDistance = null;
    pinchStartScale = 1;

    currentObjectScale = 1;
    lastColorGesture = null;

    targetObjectPosition.set(0, 0, 0);

    handAnchorEnabled = false;

    anchorButton.textContent = "ENABLE PALM ANCHOR";
    anchorStatus.textContent = "Palm anchor is off";

    lastVideoTime = -1;
    lastDetectionTime = 0;

    // RESET PARTICLES

    manuallySelectedParticlePreset = false;
    setParticleMode("spread");
    settings.theme = DEFAULT_SETTINGS.theme;
    applySceneTheme(settings.theme);
    persistSettings();

    particleSystem.position.set(0, 0, 0);
    particleSystem.rotation.set(0, 0, 0);

    particleMaterial.size = 0.045;

    updateGestureDisplay(0, "WAITING");

    status.textContent = cameraStarted
        ? "Environment reset. Show your hand!"
        : "Environment reset. Enable camera to begin.";

    updateObjectPanel();
});

function saveSceneLayout() {
    const layout = {
        objects: objects.map(object => ({
            name: object.name,
            position: object.position.toArray(),
            rotation: object.rotation.toArray(),
            scale: object.scale.x,
            color: object.material.color.getHex()
        })),
        cameraZ: camera.position.z,
        particleMode,
        theme: settings.theme
    };

    try {
        localStorage.setItem(SCENE_STORAGE_KEY, JSON.stringify(layout));
        loadLayoutButton.disabled = false;
        status.textContent = "Scene saved in this browser.";
    } catch (error) {
        console.error("Could not save scene:", error);
        status.textContent = "Scene could not be saved in this browser.";
    }
}

function loadSceneLayout() {
    let layout;

    try {
        const stored = localStorage.getItem(SCENE_STORAGE_KEY);
        if (!stored) {
            status.textContent = "No saved scene was found in this browser.";
            return;
        }
        layout = JSON.parse(stored);
    } catch (error) {
        console.error("Could not read the saved scene:", error);
        status.textContent = "Saved scene data is unavailable or invalid.";
        return;
    }

    if (!layout || !Array.isArray(layout.objects)) {
        status.textContent = "Saved scene data is invalid.";
        return;
    }

    const isFiniteArray = (value, length) =>
        Array.isArray(value) &&
        value.length >= length &&
        value.slice(0, length).every(Number.isFinite);

    layout.objects.forEach(savedObject => {
        if (!savedObject || typeof savedObject !== "object") return;
        const object = objects.find(item => item.name === savedObject.name);
        if (!object) return;

        if (isFiniteArray(savedObject.position, 3)) {
            object.position.set(
                ...savedObject.position.slice(0, 3).map(value =>
                    THREE.MathUtils.clamp(value, -4, 4)
                )
            );
        }

        if (isFiniteArray(savedObject.rotation, 3)) {
            object.rotation.set(
                ...savedObject.rotation.slice(0, 3).map(value =>
                    THREE.MathUtils.clamp(value, -Math.PI * 10, Math.PI * 10)
                )
            );
        }

        if (Number.isFinite(savedObject.scale)) {
            object.scale.setScalar(
                THREE.MathUtils.clamp(savedObject.scale, 0.5, 2)
            );
        }

        if (Number.isInteger(savedObject.color) &&
            savedObject.color >= 0 &&
            savedObject.color <= 0xffffff) {
            object.material.color.setHex(savedObject.color);
        }
    });

    if (Number.isFinite(layout.cameraZ)) {
        camera.position.z = THREE.MathUtils.clamp(layout.cameraZ, 4, 12);
    }

    if (["spread", "gather", "heart", "star", "galaxy"].includes(layout.particleMode)) {
        setParticleMode(layout.particleMode);
    }

    if (["aurora", "ocean", "ember"].includes(layout.theme)) {
        settings.theme = layout.theme;
        applySceneTheme(layout.theme);
        persistSettings();
    }

    if (selectedObject) {
        currentObjectScale = THREE.MathUtils.clamp(
            selectedObject.scale.x / 1.08,
            MIN_OBJECT_SCALE,
            MAX_OBJECT_SCALE
        );
        targetObjectPosition.copy(selectedObject.position);
    }

    status.textContent = "Saved scene loaded.";
}

saveLayoutButton.addEventListener("click", saveSceneLayout);
loadLayoutButton.addEventListener("click", loadSceneLayout);
try {
    loadLayoutButton.disabled = !localStorage.getItem(SCENE_STORAGE_KEY);
} catch (error) {
    console.error("Could not check for a saved scene:", error);
    loadLayoutButton.disabled = true;
}

// ==========================================
// 29. LIVE GESTURE GUIDE HIGHLIGHT
// ==========================================

const liveGestureElement =
    document.getElementById("current-gesture");

const liveGestureCards =
    document.querySelectorAll(".guide-card");

const gestureCardMapping = {

    "PINCH": "PINCH",
    "FIST": "FIST",
    "OPEN HAND": "OPEN PALM",
    "PEACE SIGN": "PEACE SIGN",
    "THREE FINGERS": "THREE FINGERS",
    "ROCK SIGN": "ROCK SIGN",
    "TWO-HAND ZOOM": "TWO HANDS"
};

function updateLiveGestureHighlight() {

    if (!liveGestureElement) return;

    const detectedGesture =
        liveGestureElement.textContent.trim().toUpperCase();

    const matchingCard =
        gestureCardMapping[detectedGesture];

    liveGestureCards.forEach(card => {

        const heading = card.querySelector("h4");

        if (!heading) return;

        const cardName =
            heading.textContent.trim().toUpperCase();

        card.classList.toggle(
            "active-gesture",
            Boolean(matchingCard && cardName === matchingCard)
        );
    });
}

if (liveGestureElement) {

    const gestureObserver = new MutationObserver(() => {
        updateLiveGestureHighlight();
    });

    gestureObserver.observe(liveGestureElement, {
        childList: true,
        characterData: true,
        subtree: true
    });

    updateLiveGestureHighlight();
}
