import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const host = document.querySelector("#scene");
const progressValue = document.querySelector("#progress-value");
const progressOverlay = document.querySelector("#loading-progress");
const scene = new THREE.Scene();
scene.background = new THREE.Color("#ffffff");

const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 100);
camera.position.set(0, 1.4, 4.5);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.60;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe5edff, 0x443b36, 1.04));
const keyLight = new THREE.DirectionalLight(0xfff3dd, 2.31);
keyLight.position.set(-3.5, 6, 5);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0xc0d5ff, 2.00);
fillLight.position.set(4, 3, -4);
scene.add(fillLight);
const rimLight = new THREE.DirectionalLight(0xffd797, 0.51);
rimLight.position.set(1, 4, 4);
scene.add(rimLight);

const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
const environment = pmrem.fromScene(room, 0.04);
scene.environment = environment.texture;
scene.environmentIntensity = 0.67;
room.dispose();
pmrem.dispose();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.screenSpacePanning = true;
controls.enablePan = true;
controls.enableZoom = true;
controls.enableRotate = true;
controls.rotateSpeed = 0.72;
controls.panSpeed = 0.9;
controls.zoomSpeed = 0.8;
controls.mouseButtons = {
  LEFT: THREE.MOUSE.ROTATE,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.PAN,
};
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
};

let modelHeight = 2;
let introAnimation = null;

function resize() {
  const width = Math.max(host.clientWidth, 1);
  const height = Math.max(host.clientHeight, 1);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function fitModel(object) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.y -= box.min.y;
  object.position.z -= center.z;

  modelHeight = Math.max(size.y, 0.5);
  controls.target.set(0, modelHeight * 0.49, 0);
  const distance = (modelHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * 1.48;
  camera.position.set(modelHeight * 0.08, modelHeight * 0.55, distance);
  camera.near = Math.max(modelHeight / 1000, 0.001);
  camera.far = modelHeight * 40;
  controls.minDistance = modelHeight * 0.48;
  controls.maxDistance = modelHeight * 5.5;
  controls.maxPolarAngle = Math.PI * 0.93;
  const endPosition = camera.position.clone();
  const direction = endPosition.clone().sub(controls.target);
  const startPosition = controls.target.clone().add(direction.multiplyScalar(7));
  camera.position.copy(startPosition);
  return { startPosition, endPosition };
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(host);
resize();

new GLTFLoader().load(
  "./avatarruning.glb",
  (gltf) => {
    const model = gltf.scene;
    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
    model.visible = false;
    scene.add(model);
    const intro = fitModel(model);
    progressValue.textContent = "100%";
    progressOverlay.classList.add("is-hidden");
    progressOverlay.addEventListener("transitionend", (event) => {
      if (event.propertyName !== "opacity") return;
      progressOverlay.remove();
      model.visible = true;
      controls.enabled = false;
      introAnimation = { ...intro, start: performance.now() };
    }, { once: true });
  },
  (event) => {
    if (event.lengthComputable && event.total > 0) {
      const percent = Math.min(99, Math.floor((event.loaded / event.total) * 100));
      progressValue.textContent = `${percent}%`;
    }
  },
  (error) => console.error("Could not load avatarruning.glb", error),
);

function animate() {
  requestAnimationFrame(animate);
  if (introAnimation) {
    const progress = Math.min((performance.now() - introAnimation.start) / 2400, 1);
    const eased = 1 - (1 - progress) ** 4;
    camera.position.lerpVectors(introAnimation.startPosition, introAnimation.endPosition, eased);
    if (progress >= 1) {
      camera.position.copy(introAnimation.endPosition);
      introAnimation = null;
      controls.enabled = true;
      controls.update();
      controls.saveState();
    }
  }
  controls.update();
  renderer.render(scene, camera);
}
animate();

window.addEventListener("pagehide", () => {
  resizeObserver.disconnect();
  controls.dispose();
  renderer.dispose();
  environment.dispose();
});
