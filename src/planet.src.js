// Source for ../planet.js. Bundled with three@0.170.0 and esbuild@0.24.0:
//   esbuild planet.src.js --bundle --minify --format=iife --loader:.json=text --outfile=../planet.js
// planet-model.json is "Stylized planet" by cmzw (CC BY 4.0) as a single glTF file.
import { AmbientLight, DirectionalLight, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import model from "./planet-model.json";

const holder = document.getElementById("planet");
const still = matchMedia("(prefers-reduced-motion: reduce)");

try {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const camera = new PerspectiveCamera(45, 1, 0.1, 200);
  camera.position.set(-4, 0, 6.7);
  const scene = new Scene();
  scene.add(new AmbientLight(0xffffff, 2));
  const light = new DirectionalLight(0xffffff, 1.2);
  light.position.set(-3, 6, 5);
  scene.add(light);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableZoom = controls.enablePan = false;
  controls.minPolarAngle = controls.maxPolarAngle = Math.PI / 2;
  controls.autoRotate = !still.matches;

  const render = () => {
    controls.update();
    renderer.render(scene, camera);
  };
  const resize = new ResizeObserver(() => {
    renderer.setSize(holder.clientWidth, holder.clientHeight);
    camera.aspect = holder.clientWidth / holder.clientHeight;
    camera.updateProjectionMatrix();
    render();
  });
  const visible = new IntersectionObserver(([entry]) => {
    renderer.setAnimationLoop(entry.isIntersecting ? render : null);
  });
  new GLTFLoader().parse(model, "", (gltf) => {
    gltf.scene.scale.setScalar(2);
    scene.add(gltf.scene);
    holder.append(renderer.domElement);
    resize.observe(holder);
    visible.observe(holder);
    holder.dataset.ready = "true";
  }, (error) => console.warn("The planet could not be loaded.", error));
} catch (error) {
  console.warn("3D is not available in this browser.", error);
}
