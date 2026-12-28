"use client";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import assets from "@/public/models/locker/index.json";
import catalog from "@/data/locker-catalog.json";
import accessoryHairFit from "@/data/accessory-hair-fit.json";
import { paintFace, usesLayeredMuzzle, usesMuzzleEyes } from "@/lib/local-face";
import type { Look } from "@/lib/local-look";
import type { Orbit } from "@/lib/orbit-atlas";

export type PlayerPreviewHandle = {
  capture: (expectedConfig?: Look) => string;
};
export type PlayerMotion = "idle" | "still" | "bounce" | "cheer";
const loader = new GLTFLoader();
let numberFont: Promise<FontFace> | undefined;
function loadNumberFont() {
  numberFont ??= new FontFace(
    "Varsity Team",
    "url(/fonts/VarsityTeam-Bold.otf)",
  )
    .load()
    .then((font) => {
      document.fonts.add(font);
      return font;
    });
  return numberFont;
}
const models = new Map<string, Promise<THREE.Group>>();
function model(url: string) {
  let promise = models.get(url);
  if (!promise) {
    promise = loader
      .loadAsync(url)
      .then((g) => g.scene)
      .catch((error) => {
        models.delete(url);
        throw error;
      });
    models.set(url, promise);
  }
  return promise.then((g) => g.clone(true));
}
const dict = (v: unknown): Look =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Look) : {};
const num = (c: Look, k: string, d = 0.5) =>
  typeof c[k] === "number" ? Number(c[k]) : d;
const color = (value: unknown, fallback: string) =>
  new THREE.Color("#" + String(value ?? fallback).replace(/^#/, ""));
const radians = (v: number) => (v * Math.PI) / 180;
function applySavedGradient(material: THREE.MeshToonMaterial, gradient: Look, mount: THREE.Matrix4, bounds: THREE.Box3) {
  const bottom = typeof gradient.b === "string"
    ? color(gradient.b, "ffffff") : material.color.clone().multiplyScalar(0.6);
  material.customProgramCacheKey = () => "saved-height-gradient";
  material.onBeforeCompile = shader => {
    shader.uniforms.gradientMount = { value: mount };
    shader.uniforms.gradientRange = { value: new THREE.Vector2(bounds.min.y, Math.max(0.0001, bounds.max.y - bounds.min.y)) };
    shader.uniforms.gradientFade = { value: new THREE.Vector2(num(gradient, "fs", 0), Math.max(0.0001, num(gradient, "fe", 1) - num(gradient, "fs", 0))) };
    shader.uniforms.gradientBottom = { value: bottom };
    shader.vertexShader = "uniform mat4 gradientMount;\nvarying float gradientHeight;\n" +
      shader.vertexShader.replace("#include <project_vertex>",
        "#include <project_vertex>\ngradientHeight = (gradientMount * vec4(transformed, 1.0)).y;");
    shader.fragmentShader = "uniform vec2 gradientRange, gradientFade;\nuniform vec3 gradientBottom;\nvarying float gradientHeight;\n" +
      shader.fragmentShader.replace("#include <color_fragment>",
        "#include <color_fragment>\nfloat gradientY = (gradientHeight - gradientRange.x) / gradientRange.y;\nfloat gradientT = clamp((gradientY - gradientFade.x) / gradientFade.y, 0.0, 1.0);\ndiffuseColor.rgb = mix(gradientBottom, diffuseColor.rgb, gradientT);");
  };
}

const smooth = (value: number) => {
  const t = THREE.MathUtils.clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};
const pulse = (phase: number, start: number, peak: number, end: number) =>
  phase < peak ? smooth((phase - start) / (peak - start)) : 1 - smooth((phase - peak) / (end - peak));

function tuckHairUnderCap(hair: THREE.Group, cap: THREE.Group) {
  cap.updateWorldMatrix(true, true);
  const brim = new THREE.Box3().setFromObject(cap).min.y;
  const surface = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const capMeshes: THREE.Mesh[] = [];
  cap.traverse(node => {
    if (!(node instanceof THREE.Mesh) || !node.visible) return;
    const mesh = new THREE.Mesh(node.geometry, surface);
    mesh.matrixWorld.copy(node.matrixWorld);
    capMeshes.push(mesh);
  });
  const ray = new THREE.Raycaster();
  const origin = new THREE.Vector3(0, 1.5, 0);
  const point = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const hits: THREE.Intersection[] = [];

  hair.traverse(node => {
    if (!(node instanceof THREE.Mesh) || !node.visible) return;
    let geometry = node.geometry;
    let positions = geometry.getAttribute("position");
    const inverse = node.matrixWorld.clone().invert();
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld);
      if (point.y < brim - 0.006) continue;
      direction.subVectors(point, origin);
      const radius = direction.length();
      ray.set(origin, direction.normalize());
      ray.far = radius + 0.024;
      hits.length = 0;
      ray.intersectObjects(capMeshes, false, hits);
      const hit = hits[0];
      if (!hit) continue;
      // Leave room for the hair's ink outline as well as the hair surface.
      const tuckedRadius = hit.distance - 0.024;
      if (tuckedRadius >= radius) continue;
      if (!node.userData.fittedHairGeometry) {
        geometry = geometry.clone();
        node.geometry = geometry;
        node.userData.fittedHairGeometry = true;
        positions = geometry.getAttribute("position");
      }
      point.copy(origin).addScaledVector(direction, tuckedRadius).applyMatrix4(inverse);
      positions.setXYZ(i, point.x, point.y, point.z);
    }
    if (node.userData.fittedHairGeometry) {
      positions.needsUpdate = true;
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
  });
  surface.dispose();
}

function fitHeadwear(parts: { object: THREE.Group; kind: string; item?: Look }[]) {
  const hair = parts.find(part => part.kind === "hair")?.object;
  const headwear = parts.filter(part => part.item && /^head[23]?$/.test(part.kind));
  if (!headwear.length) return;

  const fitMode = (item?: Look) =>
    accessoryHairFit[String(item?.id) as keyof typeof accessoryHairFit];
  const covered = headwear.some(part => fitMode(part.item) === "full_covered");
  if (covered && hair) hair.visible = false;
  const hairBounds = hair?.visible ? new THREE.Box3().setFromObject(hair) : undefined;
  const hairSize = hairBounds?.getSize(new THREE.Vector3());

  for (const { object, item } of headwear) {
    if (!item) continue;
    if (item.id === "achromatic" && num(item, "pz") === 0.5) {
      // The spikes frame the back of the head. Clear the hair at the ring.
      const rear = new THREE.Vector3(0, 0, -0.075).applyEuler(object.rotation);
      object.position.add(rear);
      continue;
    }
    if (!hairBounds || !hairSize || hairBounds.isEmpty()) continue;
    const mode = fitMode(item);
    if (mode !== "fit" && mode !== "sit") continue;
    const bounds = new THREE.Box3().setFromObject(object);
    if (bounds.isEmpty()) continue;

    // Keep deliberate placement and scale edits from imported or saved looks.
    if (mode === "sit" && num(item, "py") === 0.5) {
      object.position.y += THREE.MathUtils.clamp(hairBounds.max.y - bounds.min.y, 0, 0.09);
    }
    if (mode === "fit" && ["sc", "sx", "sz"].every(key => num(item, key) === 0.5)) {
      const size = bounds.getSize(new THREE.Vector3());
      const clearance = THREE.MathUtils.clamp(
        Math.max(hairSize.x / Math.max(size.x, 0.01), hairSize.z / Math.max(size.z, 0.01)),
        1,
        1.14,
      );
      object.scale.x *= clearance;
      object.scale.z *= clearance;
    }
    if (mode === "fit" && hair?.visible) tuckHairUnderCap(hair, object);
  }
}

// Joint heights in the unscaled body export. The body, kit and outlines share
// this coordinate system, so every layer follows the same bend.
const hipHeight = 1.39;
const kneeHeight = 0.82;
const ankleHeight = 0.30;

type JumpMesh = { position: THREE.BufferAttribute; rest: THREE.BufferAttribute };

function bodyPartName(mesh: THREE.Mesh) {
  return mesh.parent?.name.startsWith("body__") && !mesh.name.startsWith("body__")
    ? mesh.parent.name
    : mesh.name;
}

function bendJumpLegs(meshes: JumpMesh[], bend: number) {
  const ankleLift = 0.30 * bend * bend;
  const kneeTravel = 0.36 * bend;
  for (const { position, rest } of meshes) {
    for (let index = 0; index < rest.count; index++) {
      const y = rest.getY(index);
      const height = smooth((y - ankleHeight) / (hipHeight - ankleHeight));
      const knee = pulse(y, ankleHeight, kneeHeight, hipHeight);
      // Preserve the depth order of coincident clothing layers as the knee
      // moves forward. The shoe stays rigid below the ankle.
      position.setXYZ(
        index,
        rest.getX(index),
        y + ankleLift * (1 - height),
        rest.getZ(index) + kneeTravel * knee,
      );
    }
    position.needsUpdate = true;
  }
  return ankleLift;
}

function prepareJumpMesh(mesh: THREE.Mesh, extendLongHem: boolean): JumpMesh {
  const geometry = mesh.geometry.clone();
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const vertex = new THREE.Vector3();
  // Apply the selected body and outfit morphs before bending. Adding their
  // original, unbent offsets after the pose can push cloth through the leg.
  for (let index = 0; index < position.count; index++) {
    mesh.getVertexPosition(index, vertex);
    if (extendLongHem) {
      // Extend only the lower leg openings. Keep the waistband and rise intact.
      vertex.y -= 0.14 * smooth((1.25 - vertex.y) / 0.20);
    }
    position.setXYZ(index, vertex.x, vertex.y, vertex.z);
  }
  geometry.morphAttributes = {};
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  mesh.morphTargetInfluences = undefined;
  mesh.geometry = geometry;
  mesh.userData.jumpGeometry = true;
  position.setUsage(THREE.DynamicDrawUsage);
  return { position, rest: position.clone() };
}

function fitLayersUnderShorts(layers: JumpMesh[], shorts: THREE.Mesh[]) {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const surfaces = shorts.map(({ geometry }) => new THREE.Mesh(geometry, material));
  const ray = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const hits: THREE.Intersection[] = [];
  for (const skin of layers) {
    for (let i = 0; i < skin.rest.count; i++) {
      const y = skin.rest.getY(i);
      if (y < 0.65 || y > 1.52) continue;
      const x = skin.rest.getX(i);
      const z = skin.rest.getZ(i);
      // Use separate leg axes below the crotch and a shared waist axis above it.
      origin.set(Math.sign(x) * 0.24 * (1 - smooth((y - 1.06) / 0.26)), y, 0);
      direction.set(x - origin.x, 0, z);
      const radius = direction.length();
      if (radius < 0.001) continue;
      direction.divideScalar(radius);
      ray.set(origin, direction);
      hits.length = 0;
      ray.intersectObjects(surfaces, false, hits);
      const surface = hits.at(-1);
      if (!surface || surface.distance >= radius + 0.045) continue;
      direction.multiplyScalar(Math.max(0, surface.distance - 0.045)).add(origin);
      skin.rest.setXYZ(i, direction.x, y, direction.z);
      skin.position.setXYZ(i, direction.x, y, direction.z);
    }
    skin.position.needsUpdate = true;
  }
  material.dispose();
}

function fitScarfCollar(object: THREE.Group, item: Look) {
  object.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(object);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const wrapsNeck = center.y >= 0.80 && center.y <= 1.33 &&
    size.x >= 0.43 && Math.abs(center.x) <= 0.10;
  const coversShoulder = Math.abs(object.rotation.z) > 0.40 &&
    Math.abs(num(item, "px") - 0.5) < 0.14;
  if (!wrapsNeck && !coversShoulder) return;
  const vertex = new THREE.Vector3();
  object.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const inverse = mesh.matrixWorld.clone().invert();
    mesh.geometry = mesh.geometry.clone();
    mesh.userData.fittedScarfGeometry = true;
    const position = mesh.geometry.getAttribute("position");
    for (let index = 0; index < position.count; index++) {
      vertex.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld);
      const front = smooth((vertex.z - center.z) / (size.z * 0.35));
      const collar = smooth((vertex.y - 0.78) / 0.19);
      if (!coversShoulder) {
        vertex.z += 0.085 * front * collar;
      } else {
        // A rolled scarf can form a shoulder panel. Lift its visible surface
        // off the jersey from the side and back as well as from the front.
        const radius = Math.hypot(vertex.x, vertex.z);
        const clearance = 0.105 * smooth((vertex.y - 0.68) / 0.25);
        const scale = 1 + clearance / Math.max(0.10, radius);
        vertex.x *= scale;
        vertex.z *= scale;
        vertex.y += clearance * 0.45;
      }
      vertex.applyMatrix4(inverse);
      position.setXYZ(index, vertex.x, vertex.y, vertex.z);
    }
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  });
}

function makeKnucklesMuzzle(accessories: Look[]) {
  const group = new THREE.Group();
  const tone = (id: string, fallback: string) => {
    const colours = accessories.find(item => item.id === id)?.cols;
    return color(Array.isArray(colours) ? colours[0] : undefined, fallback);
  };
  const surface = (position: [number, number, number], size: [number, number, number], tint: THREE.Color) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 20),
      new THREE.MeshToonMaterial({ color: tint }),
    );
    mesh.position.set(...position);
    mesh.scale.set(...size);
    mesh.userData.customMuzzle = true;
    group.add(mesh);
  };
  surface([0, 1.345, 0.215], [0.198, 0.126, 0.125], tone("facemask", "ffc892"));
  surface([-0.047, 1.395, 0.332], [0.060, 0.038, 0.031], tone("headscrew", "2b1134"));
  return group;
}

function dispose(group: THREE.Object3D) {
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      if (o.userData.fittedHairGeometry || o.userData.fittedScarfGeometry || o.userData.jumpGeometry || o.userData.customMuzzle) o.geometry.dispose();
      for (const material of Array.isArray(o.material)
        ? o.material
        : [o.material])
        material.dispose();
    }
  });
}

export function LocalPlayerPreview({
  config,
  outfit = "uniform",
  view = "full",
  orbit,
  onOrbit,
  onImage,
  onError,
  onReady,
  motion = "still",
  fitFullView = false,
  ref,
}: {
  config: Look;
  outfit?: string;
  view?: string;
  orbit: Orbit;
  onOrbit?: (v: Orbit) => void;
  onImage?: (image: string) => void;
  onError?: (message: string) => void;
  onReady?: () => void;
  motion?: PlayerMotion;
  fitFullView?: boolean;
  ref?: Ref<PlayerPreviewHandle>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onOrbit, onImage, onError, onReady });
  const framing = useRef({ view, motion });
  useEffect(() => {
    callbacks.current = { onOrbit, onImage, onError, onReady };
  }, [onOrbit, onImage, onError, onReady]);
  useEffect(() => {
    framing.current = { view, motion };
  }, [view, motion]);
  const state = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    root: THREE.Group;
    face?: THREE.Texture;
    number?: THREE.Texture;
    draw: () => void;
    loadedConfig?: Look;
    hands?: { mesh: THREE.Object3D; rest: THREE.Vector3; side: number }[];
    jumpMeshes?: JumpMesh[];
    bodyScale?: number;
    standScale?: number;
    fullZoom?: number;
  } | null>(null);
  useImperativeHandle(
    ref,
    () => ({
      capture: (expectedConfig) => {
        const s = state.current;
        if (!s) throw Error("The 3D player is still loading");
        if (expectedConfig && s.loadedConfig !== expectedConfig)
          throw Error(
            "Your look is still loading. Try the download again in a moment.",
          );
        const size = s.renderer.getSize(new THREE.Vector2());
        const scale = Math.max(1, 1240 / (size.y * s.renderer.getPixelRatio()));
        try {
          s.renderer.setSize(size.x * scale, size.y * scale, false);
          s.draw();
          return s.renderer.domElement.toDataURL("image/png");
        } finally {
          s.renderer.setSize(size.x, size.y, false);
          s.draw();
        }
      },
    }),
    [],
  );
  useEffect(() => {
    if (!host.current) return;
    const element = host.current;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        stencil: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      callbacks.current.onError?.(
        "This browser cannot create a WebGL preview. Try a browser with hardware acceleration enabled.",
      );
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0xf3f3fb, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.cssText =
      "display:block;width:100%;height:100%;touch-action:none";
    renderer.domElement.setAttribute("aria-label", "Interactive 3D player");
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
    camera.position.set(0, 1.05, 4.4);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.05, 0);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = false;
    controls.minPolarAngle = radians(40);
    controls.maxPolarAngle = radians(140);
    controls.rotateSpeed = 0.75;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9b8e82, 1));
    const light = new THREE.DirectionalLight(0xffffff, 1);
    light.position.set(-3, 5, 6);
    scene.add(light);
    const root = new THREE.Group();
    scene.add(root);
    const draw = () => renderer.render(scene, camera);
    state.current = { renderer, scene, camera, controls, root, draw };
    controls.addEventListener("change", draw);
    controls.addEventListener("end", () => {
      callbacks.current.onOrbit?.({
        yaw: -THREE.MathUtils.radToDeg(controls.getAzimuthalAngle()),
        pitch: 90 - THREE.MathUtils.radToDeg(controls.getPolarAngle()),
      });
      callbacks.current.onImage?.(renderer.domElement.toDataURL("image/png"));
    });
    const resize = new ResizeObserver(() => {
      const w = element.clientWidth,
        h = element.clientHeight;
      if (w && h) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        draw();
      }
    });
    resize.observe(element);
    controls.update();
    return () => {
      resize.disconnect();
      controls.dispose();
      dispose(root);
      state.current?.face?.dispose();
      state.current?.number?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      state.current = null;
    };
  }, []);
  useEffect(() => {
    const s = state.current;
    if (!s || motion === "still") return;
    if (motion === "idle" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const animate = (now: number) => {
      frame = requestAnimationFrame(animate);
      if (!s.loadedConfig) return;
      const zoom = view === "full" ? (s.fullZoom ?? 1) * (motion === "bounce" ? 0.87 : 1) : 1;
      if (s.camera.zoom !== zoom) {
        s.camera.zoom = zoom;
        s.camera.updateProjectionMatrix();
      }
      const elapsed = (now - start) / 1000;
      const blend = smooth(elapsed / 0.22);
      const duration = motion === "bounce" ? 1.6 : motion === "cheer" ? 2.35 : 3.8;
      const phase = (elapsed / duration) % 1;
      const sway = Math.sin(phase * Math.PI * 2);
      const prep = motion === "bounce" ? pulse(phase, 0.025, 0.18, 0.25) : 0;
      const airTime = THREE.MathUtils.clamp((phase - 0.25) / 0.39, 0, 1);
      const air = motion === "bounce" ? 4 * airTime * (1 - airTime) : 0;
      const landing = motion === "bounce" ? pulse(phase, 0.64, 0.73, 0.94) : 0;
      const cheer = motion === "cheer" ? pulse(phase, 0.06, 0.34, 0.92) : 0;
      const breath = motion === "idle" ? (1 - Math.cos(phase * Math.PI * 2)) / 2 : 0;
      const standScale = s.standScale ?? 1;
      if (motion === "bounce") {
        const tuck = pulse(airTime, 0.12, 0.46, 0.88);
        const bend = blend * (prep * 0.68 + tuck * 0.39 + landing * 0.59);
        const ankleLift = bendJumpLegs(s.jumpMeshes ?? [], bend);
        s.root.position.y = blend * air * 0.28 - ankleLift * (s.bodyScale ?? 0) * standScale;
      } else {
        s.root.position.y = blend * cheer * 0.025;
        s.root.rotation.z = blend * sway * (motion === "idle" ? 0.016 : 0.035 * cheer);
        s.root.scale.set(standScale, standScale * (1 + blend * breath * 0.009), standScale);
      }
      for (const { mesh, rest, side } of s.hands ?? []) {
        const wave = Math.sin(phase * Math.PI * 6 + side * 0.8) * cheer;
        mesh.position.set(
          rest.x + blend * side * (cheer * 0.095 + wave * 0.025),
          rest.y + blend * (cheer * 0.55 + wave * 0.07 + air * 0.12 - prep * 0.06 + breath * 0.014),
          rest.z + blend * (air * 0.11 - prep * 0.08 + cheer * 0.07),
        );
      }
      s.draw();
    };
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      s.root.position.y = 0;
      s.root.rotation.set(0, 0, 0);
      s.root.scale.setScalar(s.standScale ?? 1);
      if (motion === "bounce") bendJumpLegs(s.jumpMeshes ?? [], 0);
      s.camera.zoom = view === "full" ? s.fullZoom ?? 1 : 1;
      s.camera.updateProjectionMatrix();
      for (const { mesh, rest } of s.hands ?? []) mesh.position.copy(rest);
      if (state.current === s) s.draw();
    };
  }, [motion, view]);
  useEffect(() => {
    const s = state.current;
    if (!s) return;
    let cancelled = false;
    const gear =
      outfit === "uniform" ? config : { ...config, ...dict(config.gg) };
    const accessories = Object.entries(dict(config.acc)).map(([slot, value]) => [slot, dict(value)] as const);
    // Portrait adjustments: tsukishima yamaguchi kiyoko-shimizu hitoka-yachi killua-zoldyck
    // The game uses contrast and fine face details missing in the web materials.
    // Work on render inputs only so capture, editing and export keep the source look.
    const kitKey = [config.hair, config.hcol, config.num].join("/");
    const tsuki = kitKey === "dai/d9c077/11";
    const shimizu = kitKey === "ruri/1e222d/13";
    const yachi = kitKey === "hairf15/f3d687/14";
    const killua = kitKey === "shrimpy/ffffff/1" && config.hdc === "30397c";
    if (tsuki || shimizu) {
      for (let i = accessories.length - 1; i >= 0; i--) {
        const item = accessories[i][1];
        if (item.sc === 0 && (item.id === "headscrew" || (shimizu && item.id === "headphones"))) accessories.splice(i, 1);
      }
    }
    const darkKit = Array.isArray(config.kh) && config.kh[0] === "27282d" && config.kh[3] === "252525";
    const lightKit = Array.isArray(config.kh) && config.kh[0] === "fafafa" && config.kh[3] === "ffffff";
    const numberInk = (tsuki || yachi) && darkKit ? "ffffff" : killua && lightKit ? "000758" : undefined;
    const whiteEyes = (tsuki || kitKey === "brother/3e473d/12") && config.es === 19 && config.eyc === "ffffff";
    const face = whiteEyes ? { ...config, eyc: tsuki ? "6e583a" : "524332", ...(tsuki ? { eh: 0.45 } : {}) } : config;
    // End portrait adjustments
    const customMuzzle = config.hair === "wynd" && usesMuzzleEyes(config) &&
      accessories.some(([, item]) => item.id === "headscrew");
    // This look uses extra visors and bands tucked under the face/hair in the
    // native portrait. The flattened web mounts expose them at the cheek.
    const cloudLook = config.hair === "shrimpy" && config.num === 8 && config.ms === 9 &&
      accessories.some(([, item]) => item.id === "halo") &&
      accessories.filter(([, item]) => item.id === "sleekvisor").length === 3;
    const urls: [string, string, Look?][] = [
      [outfit === "uniform" ? assets.body : assets.gym, "body"],
    ];
    const hair = assets.hair[String(config.hair) as keyof typeof assets.hair];
    if (hair) urls.push([hair, "hair"]);
    const beard = assets.beard[String(config.fh) as keyof typeof assets.beard];
    if (beard) urls.push([beard, "beard"]);
    for (const [slot, item] of accessories) {
      if (customMuzzle && ["facemask", "eyepatch", "swirlglasses", "headscrew"].includes(String(item.id))) continue;
      if (cloudLook && ["head", "head2", "face2", "face3"].includes(slot)) continue;
      const url =
        assets.accessories[String(item.id) as keyof typeof assets.accessories];
      if (url) urls.push([url, slot, item]);
    }
    Promise.all([
      Promise.all(
        urls.map(async ([url, kind, item]) => ({
          object: await model(url),
          kind,
          item,
        })),
      ),
      paintFace(face),
      loadNumberFont(),
    ])
      .then(([parts, faceCanvas]) => {
        if (cancelled) return;
        const old = s.root.children.slice();
        s.root.clear();
        old.forEach(dispose);
        s.face?.dispose();
        s.number?.dispose();
        s.face = new THREE.CanvasTexture(faceCanvas);
        s.face.colorSpace = THREE.SRGBColorSpace;
        s.face.flipY = false;
        const numberCanvas = document.createElement("canvas");
        numberCanvas.width = 256;
        numberCanvas.height = 256;
        const nc = numberCanvas.getContext("2d")!;
        nc.fillStyle =
          "#" +
          String(
            numberInk ?? (Array.isArray(config.kh) ? config.kh[3] : undefined) ?? "ffffff",
          );
        nc.textAlign = "center";
        nc.textBaseline = "middle";
        nc.font = '190px "Varsity Team", sans-serif';
        nc.fillText(String(config.num ?? 1), 128, 134);
        s.number = new THREE.CanvasTexture(numberCanvas);
        s.number.colorSpace = THREE.SRGBColorSpace;
        s.number.flipY = false;
        const kit =
          outfit === "uniform" && Array.isArray(config.kh)
            ? config.kh
            : [
                config.gt ?? "ecebe3",
                config.gs ?? "618fd6",
                "ffffff",
                "ffffff",
              ];
        const zones =
          [
            ["accent", "pants_accent"],
            ["jerseyfront"],
            ["jerseyback"],
            ["jerseycollar", "pantswaist"],
            ["jerseycollar", "pantshem", "pantswaist"],
            ["accent", "jerseycollar", "pants_accent", "pantshem"],
            ["jerseyfront", "pantshem"],
            [],
          ][Number(config.kst ?? 0)] ?? [];
        const skinOptions = catalog.fields.find((f) => f.key === "skin")
          ?.options as { value: unknown; color?: string }[] | undefined;
        const skin = config.skx
          ? String(config.skc ?? "ffdeba")
          : (skinOptions?.find((o) => o.value === config.skin)?.color ??
            "ffdeba");
        let headRadius = 0.3;
        const layeredMuzzle = usesLayeredMuzzle(config);
        const eyePatches = parts.filter(({ item }) => item?.id === "eyepatch");
        const mirroredFaceMarks = eyePatches.length === 2 && eyePatches.some(({ item }) => item?.fl === true);
        const hands: { mesh: THREE.Object3D; rest: THREE.Vector3; side: number }[] = [];
        parts[0].object.traverse(node => {
          if (node.name.includes("headmesh")) {
            headRadius = new THREE.Box3().setFromObject(node).getSize(new THREE.Vector3()).x / 2 || headRadius;
          }
          if (/Hand[LR]/.test(node.name)) hands.push({ mesh: node, rest: node.position.clone(), side: Math.sign(node.position.x) });
        });
        for (const { object, kind, item } of parts) {
          let accessoryMaterial = 0;
          const gradients = kind === "hair" ? config.hgrad : item?.grads;
          const gradientBounds = Array.isArray(gradients) && gradients.some(value => dict(value).on)
            ? new THREE.Box3().setFromObject(object) : null;
          object.traverse((node) => {
            if (!(node instanceof THREE.Mesh)) return;
            node.frustumCulled = false;
            const partName = bodyPartName(node);
            if (node.morphTargetDictionary && node.morphTargetInfluences) {
              const head = ["", "sharp", "square", "round"][
                Number(config.hs ?? 0)
              ];
              const shorts = ["", "short", "long", "supershort"][
                Number(gear.sl ?? 0)
              ];
              for (const [key, index] of Object.entries(
                node.morphTargetDictionary,
              )) {
                const lower = key.toLowerCase();
                node.morphTargetInfluences[index] =
                  lower === "heavy"
                    ? Math.max(0, (num(config, "w") - 0.5) * 2)
                    : lower === "slim"
                      ? Math.max(0, (0.5 - num(config, "w")) * 2)
                      : ["sharp", "square", "round"].includes(lower)
                        ? Number(lower === head)
                        : node.name.includes("earsmesh")
                          ? Number(lower === String(config.ear).toLowerCase())
                          : partName.includes("shortsmesh")
                            ? Number(lower === shorts)
                            : node.name.includes("sockmesh")
                              ? Number(key === "Short" && gear.skl === 0)
                              : ["tanktop", "sports bra"].includes(lower)
                                ? Number(
                                    outfit !== "uniform" &&
                                      lower ===
                                        ["", "tanktop", "sports bra"][
                                          Number(config.gsh)
                                        ],
                                  )
                                : 0;
              }
            }
            const convert = (source: THREE.Material) => {
              const old = source as THREE.MeshStandardMaterial;
              const name = source.name.replace(/\d+$/, "");
              const material = new THREE.MeshToonMaterial({
                color: old.color ?? 0xffffff,
                map: old.map,
                transparent: old.transparent,
                opacity: old.opacity,
                side: old.side,
                alphaTest: old.transparent ? 0.05 : 0,
              });
              material.name = source.name;
              if (name === "outline" || /Outline/.test(node.name)) {
                material.color.set(0x111119);
                material.side = THREE.BackSide;
                return material;
              }
              if (kind === "hair" || kind === "beard") {
                const cols = Array.isArray(
                  config[kind === "hair" ? "hcols" : "fhcols"],
                )
                  ? (config[kind === "hair" ? "hcols" : "fhcols"] as string[])
                  : [];
                // The exporter appends a digit to duplicate material names
                // (for example hair_slot_02 is another surface of slot 0).
                const slot = Number(source.name.match(/_slot_([0-9])/)?.[1] ?? 0);
                material.color.copy(color(cols[slot] || config.hcol, "211a14"));
                const gradient = dict(Array.isArray(gradients) ? gradients[slot] : undefined);
                if (gradientBounds && gradient.on) applySavedGradient(material, gradient, node.matrixWorld.clone(), gradientBounds);
              } else if (item) {
                const colors = Array.isArray(item.cols) ? item.cols : [];
                const surface = accessoryMaterial++;
                // The bandana has separate ribbon and wrap meshes, but the
                // game exposes them as a single colour slot.
                const slot = item.id === "bandana" ? 0 : surface;
                if (item.id === "fishbowl") {
                  node.userData.transparentAccessory = true;
                  material.transparent = true;
                  material.depthWrite = false;
                  material.color.set(slot === 0 ? 0xf2faff : 0x66b6ed);
                  material.opacity = slot === 0 ? 0.06 : 0.30;
                  node.renderOrder = slot === 0 ? 4 : 3;
                  if (slot === 0) {
                    material.customProgramCacheKey = () => "fishbowl-glass";
                    material.onBeforeCompile = shader => {
                      shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>",
                        "#include <normal_fragment_begin>\nfloat glassRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);\ndiffuseColor.a += glassRim * 0.34;");
                    };
                  }
                  return material;
                }
                if (colors[slot])
                  material.color.copy(
                    color(colors[slot], "ffffff"),
                  );
                const gradient = dict(Array.isArray(gradients) ? gradients[slot] : undefined);
                if (gradientBounds && gradient.on) applySavedGradient(material, gradient, node.matrixWorld.clone(), gradientBounds);
              } else if (
                name === "skin" ||
                name === "body" ||
                /Hand[LR]/.test(node.name)
              )
                material.color.copy(color(skin, "ffdeba"));
              else if (name.includes("jersey") || name === "accent")
                material.color.copy(
                  color(zones.includes(name) ? kit[2] : kit[0], "4b83d5"),
                );
              else if (name === "shorts" || name.startsWith("pants"))
                material.color.copy(
                  color(zones.includes(name) ? kit[2] : kit[1], "17171c"),
                );
              else if (name === "socks")
                material.color.copy(color(gear.sk, "17171c"));
              else if (name === "kneepad")
                material.color.copy(
                  color(
                    node.name.includes("_l") && !gear.kpm ? gear.kpl : gear.kp,
                    "17171c",
                  ),
                );
              else if (name === "shoes")
                material.color.copy(
                  color(
                    node.name.includes("_l") && gear.shm === false ? gear.shl : gear.sh,
                    "17171c",
                  ),
                );
              if (name === "kneepad") {
                material.opacity = 1;
                material.transparent = false;
              }
              if (name === "hoodie")
                material.color.copy(
                  color(config.hdx ? config.hdc : kit[0], "4d8cf2"),
                );
              if (name === "face_tex") {
                if (usesMuzzleEyes(config)) node.position.z += 0.008;
                node.renderOrder = 2;
                material.dispose();
                return new THREE.MeshBasicMaterial({
                  map: s.face!, transparent: true, alphaTest: 0.05,
                  side: THREE.DoubleSide, depthWrite: false,
                });
              }
              if (name.startsWith("practice_jersey")) {
                material.opacity = outfit === "pinny" ? 1 : 0;
                if (outfit === "pinny")
                  material.color.copy(
                    color(
                      Array.isArray(config.kh) ? config.kh[0] : undefined,
                      "4d8cf2",
                    ),
                  );
                material.transparent = true;
              }
              if (name === "number_tex") {
                material.map = s.number!;
                material.color.set(0xffffff);
                material.transparent = true;
                material.depthWrite = false;
                material.opacity = outfit === "casual" ? 0 : 1;
              }
              return material;
            };
            node.material = Array.isArray(node.material)
              ? node.material.map(convert)
              : convert(node.material);
            if (node.name.includes("hood"))
              node.visible = outfit !== "uniform" && Number(gear.gsh) === 3;
            if (node.name.includes("sockmesh"))
              node.visible = gear.gso !== false;
            if (node.name.includes("kneepad")) {
              const left = node.name.includes("_l"),
                style = Number(left && !gear.kpm ? gear.kpsl : gear.kps) || 0;
              const match =
                style === 1
                  ? /kneepad_[lr]__/.test(node.name)
                  : node.name.includes("kneepad_short_");
              node.visible =
                gear.gkp !== false &&
                match &&
                (num(gear, "kpw", 0) === 0 ||
                  node.name.includes(num(gear, "kpw", 0) === 1 ? "_r" : "_l"));
            }
            if (node.name.includes("earsmesh")) {
              node.visible = config.ear !== "None";
            }
          });
          if (item) {
            // The exported meshes already include the game's default mount.
            const pivot = new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
            for (const child of object.children) child.position.sub(pivot);
            object.position.copy(pivot);
            const offset = (key: string) => num(item, key) - 0.5;
            const mirror = item.fl ? -1 : 1;
            object.position.add(
              new THREE.Vector3(
                mirror * offset("px") * headRadius,
                offset("py") * headRadius,
                offset("pz") * headRadius,
              ),
            );
            object.rotation.set(
              offset("rx") * Math.PI / 2,
              mirror * offset("ry") * Math.PI / 2,
              mirror * offset("rz") * Math.PI / 2,
              "YXZ",
            );
            const scale = 1 + offset("sc") * (offset("sc") < 0 ? 0.4 : 0.6);
            const axis = (key: string) => THREE.MathUtils.clamp(
              scale * (1 + offset(key) * (offset(key) < 0 ? 0.8 : 1.2)), 0.35, 2.2,
            );
            object.scale.set(
              mirror * axis("sx"),
              axis("sy"),
              axis("sz"),
            );
            if (item.id === "scarf") fitScarfCollar(object, item);
            if (cloudLook && item.id === "adventurebackpack" && kind === "extra") {
              object.position.z -= 0.12;
              object.rotation.x += 0.12;
            }
            if (cloudLook && item.id === "halo") {
              object.rotation.x -= 0.24;
              object.position.y -= 0.06;
              object.scale.multiplyScalar(0.91);
            }
            if (layeredMuzzle && item.id === "swirlglasses") object.position.z += 0.026;
            if (layeredMuzzle && item.id === "facemask") object.position.z += 0.018;
            const muzzlePiece = layeredMuzzle && ["facemask", "eyepatch", "swirlglasses", "headscrew"].includes(String(item.id));
            const faceMark = mirroredFaceMarks && item.id === "eyepatch";
            const cloudHarness = cloudLook && item.id === "adventurebackpack" && kind === "extra";
            if (muzzlePiece || faceMark || cloudHarness) {
              // These three pieces form one muzzle. Their individual expanded
              // outlines would poke through the adjoining coloured surfaces.
              object.updateMatrixWorld(true);
              object.traverse(node => {
                if (!(node instanceof THREE.Mesh)) return;
                node.userData.layeredMuzzle = true;
                const materials: THREE.Material[] = Array.isArray(node.material) ? node.material : [node.material];
                for (const material of materials) {
                  const mount = node.matrixWorld.clone();
                  const muzzleBase = muzzlePiece && item.id === "facemask";
                  const clipKey = cloudHarness ? "cloud-harness" : muzzleBase ? "muzzle-base" : muzzlePiece ? "layered-muzzle" : "mirrored-face-mark";
                  const baseKey = material.customProgramCacheKey();
                  const compile = material.onBeforeCompile;
                  material.customProgramCacheKey = () => baseKey + clipKey;
                  material.onBeforeCompile = (shader, renderer) => {
                    compile.call(material, shader, renderer);
                    shader.uniforms.muzzleMount = { value: mount };
                    shader.vertexShader = "uniform mat4 muzzleMount;\nvarying vec3 muzzlePosition;\n" + shader.vertexShader.replace(
                      "#include <project_vertex>",
                      "#include <project_vertex>\nmuzzlePosition = (muzzleMount * vec4(transformed, 1.0)).xyz;",
                    );
                    shader.fragmentShader = "varying vec3 muzzlePosition;\n" + shader.fragmentShader.replace(
                      "#include <clipping_planes_fragment>",
                      cloudHarness
                        ? "#include <clipping_planes_fragment>\nif (muzzlePosition.z > mix(-0.035, 0.12, smoothstep(1.13, 1.23, muzzlePosition.y))) discard;"
                        : muzzleBase
                        ? "#include <clipping_planes_fragment>\nfloat cheek = smoothstep(0.045, 0.11, abs(muzzlePosition.x)) * (1.0 - smoothstep(1.32, 1.40, muzzlePosition.y));\nif (muzzlePosition.z < 0.19 + 0.038 * cheek) discard;"
                        : muzzlePiece
                        ? "#include <clipping_planes_fragment>\nfloat side = smoothstep(0.045, 0.16, abs(muzzlePosition.x));\nfloat low = 1.0 - smoothstep(1.27, 1.39, muzzlePosition.y);\nfloat muzzleEdge = 0.18 + side * (0.033 + 0.05 * low);\nif (muzzlePosition.z < muzzleEdge) discard;"
                        : "#include <clipping_planes_fragment>\nif (muzzlePosition.z < 0.06) discard;",
                    );
                  };
                }
              });
            }
            if (item.back && (item.id === "baseballcap" || item.id === "catbaseballcap")) {
              const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
              object.position.applyQuaternion(turn);
              object.quaternion.premultiply(turn);
            }
            if (
              item.id === "backscythe" &&
              hair &&
              ["px", "py", "pz", "rx", "ry", "rz", "sc", "sx", "sy", "sz"].every(
                key => num(item, key) === 0.5,
              ) &&
              !item.back
            ) {
              // Keep the upper blade behind the hair on the default mount.
              object.position.z -= 0.065;
            }
            if (
              outfit !== "uniform" &&
              Number(gear.gsh) === 3 &&
              item.id === "batwings" &&
              ["py", "pz", "rx", "ry", "rz"].every(key => num(item, key) === 0.5) &&
              !item.back
            ) {
              // The gym hoodie adds bulk at the wing roots behind the shoulders.
              object.position.y -= 0.018;
              object.position.z -= 0.045;
            }
          }
          if (kind === "hair" && config.hfl) object.scale.x *= -1;
          if (kind === "beard") {
            // The exported meshes already include the neutral mount. Rotate around the facial hair itself.
            const pivot = new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
            for (const child of object.children) child.position.sub(pivot);
            object.position.copy(pivot);
            object.position.add(
              new THREE.Vector3(
                (num(config, "fpx") - 0.5) * 0.5 * headRadius,
                (num(config, "fpy") - 0.5) * 0.6 * headRadius,
                (num(config, "fpz") - 0.5) * 0.5 * headRadius,
              ),
            );
            object.rotation.set(
              radians((num(config, "frx") - 0.5) * 50),
              radians((num(config, "fry") - 0.5) * 50),
              radians((num(config, "frz") - 0.5) * 50),
              "YXZ",
            );
            const scaleAt = (key: string) => {
              const offset = num(config, key) - 0.5;
              return 1 + offset * (offset < 0 ? 0.8 : 1.2);
            };
            const scale = scaleAt("fsc");
            const axis = (key: string) => THREE.MathUtils.clamp(scale * scaleAt(key), 0.35, 2.2);
            object.scale.set(axis("fsx"), axis("fsy"), axis("fsz"));
          }
          s.root.add(object);
        }
        if (customMuzzle) s.root.add(makeKnucklesMuzzle(accessories.map(([, item]) => item)));
        s.root.scale.setScalar(1);
        s.root.updateMatrixWorld(true);
        fitHeadwear(parts);
        s.standScale = 1 + (num(config, "h") - 0.5) * 0.12;
        s.root.scale.setScalar(s.standScale);
        s.root.updateMatrixWorld(true);
        const meshes: THREE.Mesh[] = [];
        s.root.traverse((node) => {
          if (node instanceof THREE.Mesh) meshes.push(node);
        });
        const jumpMeshes: JumpMesh[] = [];
        const shortsMeshes: THREE.Mesh[] = [];
        const shortsUnderlayers: JumpMesh[] = [];
        for (const mesh of meshes) {
          const partName = bodyPartName(mesh);
          if (/^body__(bodymesh|shortsmesh|sockmesh|kneepad|cleetmesh|jerseymesh|numbermesh)/.test(partName)) {
            const jumpMesh = prepareJumpMesh(
              mesh,
              Number(gear.sl) === 2 && partName.startsWith("body__shortsmesh"),
            );
            jumpMeshes.push(jumpMesh);
            if (partName.startsWith("body__shortsmesh")) shortsMeshes.push(mesh);
            if (partName.startsWith("body__bodymesh")) {
              shortsUnderlayers.push(jumpMesh);
              s.bodyScale = mesh.scale.y;
            }
            if (Number(gear.sl) === 2 && partName.startsWith("body__kneepad") && mesh.visible) {
              shortsUnderlayers.push(jumpMesh);
            }
          }
          if (!mesh.visible || mesh.parent?.visible === false || mesh.userData.layeredMuzzle || mesh.userData.customMuzzle || mesh.userData.transparentAccessory || /number|face__/i.test(partName)) continue;
          if (layeredMuzzle && partName.startsWith("body__headmesh")) continue;
          const hairSilhouette = layeredMuzzle && partName.startsWith("hair__");
          const materials = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          if (materials.every((material) => material.opacity === 0)) continue;
          const outline = new THREE.MeshToonMaterial({
            color: 0x111119,
            side: THREE.BackSide,
          });
          if (hairSilhouette) {
            for (const material of materials) {
              material.stencilWrite = true;
              material.stencilRef = 1;
              material.stencilZPass = THREE.ReplaceStencilOp;
            }
            outline.stencilWrite = true;
            outline.stencilRef = 1;
            outline.stencilFunc = THREE.NotEqualStencilFunc;
            outline.stencilWriteMask = 0;
            outline.depthWrite = false;
          }
          const thickness =
            ((hairSilhouette ? 0.011 : 0.018) / mesh.getWorldScale(new THREE.Vector3()).length()) *
            Math.sqrt(3);
          outline.onBeforeCompile = (shader) => {
            shader.uniforms.inkWidth = { value: thickness };
            shader.vertexShader =
              "uniform float inkWidth;\n" +
              shader.vertexShader.replace(
                "#include <project_vertex>",
                "transformed += normalize(objectNormal) * inkWidth;\n#include <project_vertex>",
              );
          };
          const shell = new THREE.Mesh(mesh.geometry, outline);
          shell.frustumCulled = false;
          shell.morphTargetInfluences = mesh.morphTargetInfluences;
          shell.renderOrder = hairSilhouette ? 1 : -1;
          mesh.add(shell);
        }
        if (shortsMeshes.length) fitLayersUnderShorts(shortsUnderlayers, shortsMeshes);
        if (fitFullView) {
          const bounds = new THREE.Box3().setFromObject(s.root);
          const vertical = Math.max(1.05 - bounds.min.y, bounds.max.y - 1.05);
          const lateral = Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x),
            Math.abs(bounds.min.z), Math.abs(bounds.max.z));
          // Reserve room for large hats and side-facing props, including on narrow screens.
          s.fullZoom = Math.min(1, 0.99 / vertical, 0.92 / lateral);
          if (framing.current.view === "full") {
            s.camera.zoom = s.fullZoom * (framing.current.motion === "bounce" ? 0.87 : 1);
            s.camera.updateProjectionMatrix();
          }
        }
        s.loadedConfig = config;
        s.hands = hands;
        s.jumpMeshes = jumpMeshes;
        s.draw();
        callbacks.current.onReady?.();
        callbacks.current.onImage?.(
          s.renderer.domElement.toDataURL("image/png"),
        );
      })
      .catch((error) => {
        if (!cancelled)
          callbacks.current.onError?.(
            error instanceof Error
              ? error.message
              : "Could not load the 3D player",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [config, outfit, fitFullView]);
  useEffect(() => {
    const s = state.current;
    if (!s) return;
    const target = view === "head" ? 1.5 : 1.05;
    const radius = view === "head" ? 1.8 : 4.4;
    s.camera.zoom = view === "head" ? 1 : s.fullZoom ?? 1;
    s.camera.updateProjectionMatrix();
    s.controls.target.set(0, target, 0);
    s.camera.position
      .setFromSpherical(
        new THREE.Spherical(
          radius,
          radians(90 - orbit.pitch),
          radians(-orbit.yaw),
        ),
      )
      .add(s.controls.target);
    s.controls.update();
    s.draw();
    if (s.loadedConfig) callbacks.current.onImage?.(s.renderer.domElement.toDataURL("image/png"));
  }, [orbit.yaw, orbit.pitch, view]);
  return <div ref={host} style={{ position: "absolute", inset: 0 }} />;
}
