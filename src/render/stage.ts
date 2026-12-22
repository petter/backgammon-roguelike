import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import type { Player } from "../core/board.ts";
import { redraw, redrawNow, stageFrames } from "./frame.hot.ts";
import { type PickTarget, pickAt, TRAY_W, TRAY_X } from "./layout.ts";
import { clothTexture, vignetteTexture } from "./textures.ts";

/** Height of the table top the board rests on: the underside of the board. */
const TABLE_Y = -0.5;

const VIEW_TARGET = new THREE.Vector3((TRAY_X + TRAY_W / 2 - 7) / 2, 0, 0);
const VIEW_HALF_W = 8.4;
const VIEW_HALF_H = 7.2;
/** How far back the camera stands for every unit it stands above the board. */
const VIEW_LEAN = 0.4;
/**
 * How much of the board's width a phone held upright shows while it is a backdrop: about as
 * much as lets the felt fill the screen from top to bottom.
 */
const BACKDROP_CROP = 0.38;
/** The same for a tablet held upright. */
const TABLET_CROP = 0.6;

/** What it takes to hold something up in front of the camera, at a spot on the screen. */
export interface Lens {
  /** The canvas, in client pixels. */
  bounds: () => DOMRect;
  /** The world point `depth` units in front of the camera, under a position in client pixels. */
  point: (clientX: number, clientY: number, depth: number, out: THREE.Vector3) => THREE.Vector3;
  /** How many world units one client pixel spans, `depth` units in front of the camera. */
  pixel: (depth: number) => number;
  /** The camera's orientation: something turned by it faces the viewer square on. */
  facing: THREE.Quaternion;
  /** The angle in radians by which the table leans away from facing the viewer. */
  lean: number;
}

export interface Stage {
  /** Everything that shakes together: board and checkers. */
  world: THREE.Group;
  /** Puts the camera on that player's side of the board, so their home is nearest. */
  setSeat: (player: Player) => void;
  /** What sits on the playfield under a pointer position, if anything. */
  pick: (clientX: number, clientY: number) => PickTarget | null;
  /**
   * While the board is only scenery behind a menu, a tall screen crops it instead of
   * shrinking it to a strip: the felt fills the screen behind the menu.
   */
  setBackdrop: (on: boolean) => void;
  /** Where a spot on the playfield is on screen, in client pixels; `y` lifts it off the felt. */
  toScreen: (x: number, z: number, y?: number) => { x: number; y: number };
  lens: Lens;
}

/** How much of the board's width the backdrop keeps on a screen of this shape. */
function backdropCrop(aspect: number): number {
  if (aspect < 0.6) return BACKDROP_CROP;
  if (aspect < 0.8) return TABLET_CROP;
  return 1;
}

export function createStage(container: HTMLElement): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = vignetteTexture("#2a1f17", "#0b0908");
  // A soft studio room, reflected in the lacquer of the checkers and the frame.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight(0xf6e6ce, 0x1e140e, 0.4));
  // A warm key from low over one shoulder, so checkers and rails throw real shadows.
  const sun = new THREE.DirectionalLight(0xffe6c7, 2.1);
  sun.position.set(-8.5, 10.5, 6.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2.5;
  const shadowCam = sun.shadow.camera;
  shadowCam.left = -10.5;
  shadowCam.right = 10.5;
  shadowCam.top = 8.5;
  shadowCam.bottom = -8.5;
  shadowCam.far = 40;
  scene.add(sun);
  // A soft rim from the far side, picking out the edges of the dark checkers.
  const rim = new THREE.DirectionalLight(0xd8c8b4, 0.3);
  rim.position.set(8, 7, -7);
  scene.add(rim);

  // The table, outside `world` so it stays put while the board shakes on it.
  const weave = clothTexture("#a8a8a8", 31);
  weave.repeat.set(20, 20);
  const table = new THREE.Mesh(
    new THREE.CircleGeometry(30, 64),
    new THREE.MeshStandardMaterial({ color: 0x4a3528, map: weave, roughness: 0.95 }),
  );
  table.rotation.x = -Math.PI / 2;
  table.position.y = TABLE_Y;
  table.receiveShadow = true;
  // A dark falloff over the cloth, as if one lamp hangs over the board.
  const dusk = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({
      map: vignetteTexture("rgba(0,0,0,0)", "rgba(0,0,0,0.9)", 0.5),
      transparent: true,
      depthWrite: false,
    }),
  );
  dusk.rotation.x = -Math.PI / 2;
  dusk.position.set(VIEW_TARGET.x, TABLE_Y + 0.005, 0);
  scene.add(table, dusk);

  const world = new THREE.Group();
  scene.add(world);
  // Whatever is put on the board or taken off it shows in the next frame.
  world.addEventListener("childadded", redraw);
  world.addEventListener("childremoved", redraw);

  const viewDir = new THREE.Vector3();
  let side = 1;
  let backdrop = false;

  let sizedW = -1;
  let sizedH = -1;
  const resize = () => {
    viewDir.set(0, 1, VIEW_LEAN * side).normalize();
    const { clientWidth: w, clientHeight: h } = container;
    // Setting the size clears the canvas, so it is set only when it has changed.
    const resized = w !== sizedW || h !== sizedH;
    if (resized) renderer.setSize(w, h);
    sizedW = w;
    sizedH = h;
    camera.aspect = w / h;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitWidth = VIEW_HALF_W / (tan * camera.aspect);
    // As scenery on a tall screen, show about the middle half of the board's width.
    const width = backdrop ? fitWidth * backdropCrop(camera.aspect) : fitWidth;
    const distance = Math.max(VIEW_HALF_H / tan, width);
    camera.position.copy(VIEW_TARGET).addScaledVector(viewDir, distance);
    camera.lookAt(VIEW_TARGET);
    camera.updateProjectionMatrix();
    // Now rather than at the next frame, so `toScreen` is right straight after a change.
    camera.updateMatrixWorld();
    // A canvas just cleared is drawn before the browser can show it empty.
    if (resized) redrawNow();
    else redraw();
  };
  stageFrames(renderer, scene, camera);
  resize();
  // On a window resize at once, ahead of anything that places itself with `toScreen` then;
  // and whenever the container changes size on its own, such as when the start screen hands
  // the whole window to the board behind it.
  window.addEventListener("resize", resize);
  new ResizeObserver(resize).observe(container);
  // A browser may throw away the picture of a page left in the background, and the
  // graphics context with it. Nothing else would draw the board again once it is back.
  renderer.domElement.addEventListener("webglcontextrestored", redraw);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) redraw();
  });

  const raycaster = new THREE.Raycaster();
  const playfield = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const aim = (clientX: number, clientY: number) => {
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray;
  };

  return {
    world,
    setSeat(player) {
      side = player === "white" ? 1 : -1;
      // The light moves with the camera, so both players see the checkers lit the same way.
      sun.position.set(-8.5 * side, 10.5, 6.5 * side);
      rim.position.set(8 * side, 7, -7 * side);
      resize();
    },
    setBackdrop(on) {
      if (backdrop === on) return;
      backdrop = on;
      resize();
    },
    pick(clientX, clientY) {
      if (!aim(clientX, clientY).intersectPlane(playfield, hitPoint)) return null;
      return pickAt(hitPoint.x, hitPoint.z);
    },
    toScreen(x, z, height = 0) {
      const at = projected.set(x, height, z).project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return {
        x: rect.left + ((at.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - at.y) / 2) * rect.height,
      };
    },
    lens: {
      bounds: () => renderer.domElement.getBoundingClientRect(),
      point(clientX, clientY, depth, out) {
        const { origin, direction } = aim(clientX, clientY);
        const along = depth / direction.dot(camera.getWorldDirection(forward));
        return out.copy(origin).addScaledVector(direction, along);
      },
      pixel(depth) {
        const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        return (2 * depth * tan) / renderer.domElement.getBoundingClientRect().height;
      },
      facing: camera.quaternion,
      lean: Math.atan(VIEW_LEAN),
    },
  };
}
