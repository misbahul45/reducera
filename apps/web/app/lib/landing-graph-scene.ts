import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  PerspectiveCamera,
  Quaternion,
  RedFormat,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { LandingConcept } from '~/lib/landing-graph';
import { prerequisiteEdges, sphereLayout } from '~/lib/landing-graph-layout';
import type { NodeState } from '~/lib/landing-story';

export interface GraphSceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly concepts: readonly LandingConcept[];
  readonly reducedMotion: boolean;
  readonly dark: boolean;
  readonly onAnchor: (x: number, y: number, facing: boolean) => void;
}

export interface GraphScene {
  setFrame(states: Readonly<Record<string, NodeState>>, focusId: string): void;
  setAssembly(progress: number): void;
  setPulse(value: number): void;
  setPointer(x: number, y: number): void;
  setDark(dark: boolean): void;
  dragBy(dx: number): void;
  release(): void;
  resize(): void;
  start(): void;
  stop(): void;
  dispose(): void;
}

const RADIUS = 1.6;
const NODE_SIZE = 0.062;
const ARC_STEPS = 14;

const LEVEL_TINT_LIGHT: Record<number, string> = { 1: '#B9D6FF', 2: '#F7C5DF', 3: '#FFE08F', 4: '#FFC7AD' };
const LEVEL_TINT_DARK: Record<number, string> = { 1: '#4A5F92', 2: '#7A4A68', 3: '#7D6A35', 4: '#82513F' };
const STATE_COLOR: Record<Exclude<NodeState, 'locked'>, string> = {
  mastered: '#58CC02',
  recovery: '#FF7A45',
  next: '#2E5BFF',
  available: '#7CC4FF',
};
const STATE_SCALE: Record<NodeState, number> = { next: 2, recovery: 1.8, mastered: 1.4, available: 1.15, locked: 0.85 };

function arcPoints(from: Vector3, to: Vector3): Vector3[] {
  const a = from.clone().normalize();
  const b = to.clone().normalize();
  const angle = Math.acos(MathUtils.clamp(a.dot(b), -1, 1));
  const lift = 1 + Math.min(0.22, angle * 0.12);
  const points: Vector3[] = [];
  for (let step = 0; step <= ARC_STEPS; step += 1) {
    const t = step / ARC_STEPS;
    const point =
      angle < 1e-4
        ? a.clone()
        : a.clone().multiplyScalar(Math.sin((1 - t) * angle) / Math.sin(angle)).add(b.clone().multiplyScalar(Math.sin(t * angle) / Math.sin(angle)));
    const radius = MathUtils.lerp(from.length(), to.length(), t) * (1 + (lift - 1) * Math.sin(Math.PI * t));
    points.push(point.normalize().multiplyScalar(radius));
  }
  return points;
}

function segmentGeometry(paths: readonly Vector3[][]): BufferGeometry {
  const vertices: number[] = [];
  for (const path of paths) {
    for (let index = 0; index < path.length - 1; index += 1) {
      vertices.push(path[index]!.x, path[index]!.y, path[index]!.z, path[index + 1]!.x, path[index + 1]!.y, path[index + 1]!.z);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertices), 3));
  return geometry;
}

function toonRamp(): DataTexture {
  const ramp = new DataTexture(new Uint8Array([90, 170, 255]), 3, 1, RedFormat);
  ramp.minFilter = NearestFilter;
  ramp.magFilter = NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}

const easeBack = (t: number) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

export function createGraphScene(options: GraphSceneOptions): GraphScene {
  const { canvas, concepts, reducedMotion, onAnchor } = options;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(36, 1, 0.1, 50);
  camera.position.set(0, 0.15, 6.1);
  camera.lookAt(0, 0, 0);

  scene.add(new AmbientLight(0xffffff, 1.15));
  const sun = new DirectionalLight(0xffffff, 1.9);
  sun.position.set(3, 4, 6);
  scene.add(sun);

  const globe = new Group();
  scene.add(globe);

  const layout = sphereLayout(concepts, RADIUS);
  const rank = layout.rank;
  const positions = new Map([...layout.positions].map(([id, point]) => [id, new Vector3(point.x, point.y, point.z)] as const));
  const ids = concepts.map((concept) => concept.id);
  const levelOf = new Map(concepts.map((concept) => [concept.id, concept.level] as const));

  const ramp = toonRamp();
  const nodeGeometry = new SphereGeometry(1, 22, 16);
  const nodeMaterial = new MeshToonMaterial({ color: 0xffffff, gradientMap: ramp });
  const nodes = new InstancedMesh(nodeGeometry, nodeMaterial, ids.length);
  nodes.frustumCulled = false;
  globe.add(nodes);

  const allPaths = prerequisiteEdges(concepts);
  const baseGeometry = segmentGeometry(allPaths.map((edge) => arcPoints(positions.get(edge.from)!, positions.get(edge.to)!)));
  const baseMaterial = new LineBasicMaterial({ color: 0xc3cdea, transparent: true, opacity: 0.9 });
  const baseLines = new LineSegments(baseGeometry, baseMaterial);
  globe.add(baseLines);
  const baseVertexCount = baseGeometry.getAttribute('position').count;

  const pathMaterial = new LineBasicMaterial({ color: 0x2e5bff, transparent: true, opacity: 1 });
  let pathLines = new LineSegments(new BufferGeometry(), pathMaterial);
  globe.add(pathLines);

  const ringMaterial = new MeshBasicMaterial({ color: 0x2e5bff, transparent: true, opacity: 0.85 });
  const ring = new Mesh(new TorusGeometry(1, 0.075, 12, 64), ringMaterial);
  globe.add(ring);

  const current = new Map<string, { color: Color; scale: number }>();
  const target = new Map<string, { color: Color; scale: number }>();
  let dark = options.dark;
  let states: Readonly<Record<string, NodeState>> = {};
  let focusId = ids[0]!;
  let assembly = reducedMotion ? 1 : 0;
  let pulse = 0;
  let width = 1;
  let height = 1;
  let frame = 0;
  let running = false;
  let last = 0;
  let clock = 0;
  let yaw = 0;
  let pitch = 0;
  let yawTarget = 0;
  let pitchTarget = 0;
  let dragOffset = 0;
  let dragging = false;
  const pointer = { x: 0, y: 0 };
  const smoothPointer = { x: 0, y: 0 };

  const matrix = new Matrix4();
  const quaternion = new Quaternion();
  const scaleVector = new Vector3();
  const world = new Vector3();

  function colorFor(id: string): Color {
    const state = states[id] ?? 'locked';
    if (state === 'locked') return new Color((dark ? LEVEL_TINT_DARK : LEVEL_TINT_LIGHT)[levelOf.get(id) ?? 1]!);
    return new Color(STATE_COLOR[state]);
  }

  function retarget(immediate: boolean) {
    for (const id of ids) {
      const next = { color: colorFor(id), scale: STATE_SCALE[states[id] ?? 'locked'] };
      target.set(id, next);
      if (immediate || !current.has(id)) current.set(id, { color: next.color.clone(), scale: next.scale });
    }
  }

  function aimAt(id: string) {
    const position = positions.get(id);
    if (!position) return;
    const horizontal = Math.hypot(position.x, position.z);
    yawTarget = -Math.atan2(position.x, position.z) + 0.38;
    pitchTarget = Math.atan2(position.y, horizontal) * 0.72;
  }

  function rebuildPath() {
    const lit = new Set(ids.filter((id) => ['mastered', 'next', 'recovery'].includes(states[id] ?? 'locked')));
    const paths = allPaths.filter((edge) => lit.has(edge.from) && lit.has(edge.to)).map((edge) => arcPoints(positions.get(edge.from)!, positions.get(edge.to)!));
    globe.remove(pathLines);
    pathLines.geometry.dispose();
    pathLines = new LineSegments(segmentGeometry(paths), pathMaterial);
    globe.add(pathLines);
  }

  function applyPalette() {
    baseMaterial.color.set(dark ? 0x3a4670 : 0xc3cdea);
    baseMaterial.opacity = dark ? 0.85 : 0.9;
    pathMaterial.color.set(dark ? 0x7d9bff : 0x2e5bff);
    ringMaterial.color.set(dark ? 0x7d9bff : 0x2e5bff);
  }

  function step(delta: number) {
    clock += delta;
    const smoothing = reducedMotion ? 1 : 1 - Math.exp(-delta * 5);
    for (const id of ids) {
      const now = current.get(id)!;
      const goal = target.get(id)!;
      now.color.lerp(goal.color, smoothing);
      now.scale = MathUtils.lerp(now.scale, goal.scale, smoothing);
    }

    smoothPointer.x = MathUtils.lerp(smoothPointer.x, pointer.x, reducedMotion ? 1 : 1 - Math.exp(-delta * 3));
    smoothPointer.y = MathUtils.lerp(smoothPointer.y, pointer.y, reducedMotion ? 1 : 1 - Math.exp(-delta * 3));
    if (!dragging) dragOffset = MathUtils.lerp(dragOffset, 0, reducedMotion ? 1 : 1 - Math.exp(-delta * 0.9));
    const drift = reducedMotion ? 0 : Math.sin(clock * 0.35) * 0.16;
    const turn = reducedMotion ? 1 : 1 - Math.exp(-delta * 2.2);
    yaw = MathUtils.lerp(yaw, yawTarget, turn);
    pitch = MathUtils.lerp(pitch, pitchTarget, turn);
    globe.rotation.set(pitch + smoothPointer.y * 0.12, yaw + drift + dragOffset + smoothPointer.x * 0.18, 0);

    ids.forEach((id, index) => {
      const appear = MathUtils.clamp((assembly * 1.35 - rank.get(id)!) / 0.35, 0, 1);
      const size = NODE_SIZE * current.get(id)!.scale * (appear === 0 ? 0 : easeBack(appear));
      scaleVector.setScalar(Math.max(size, 1e-5));
      matrix.compose(positions.get(id)!, quaternion.identity(), scaleVector);
      nodes.setMatrixAt(index, matrix);
      nodes.setColorAt(index, current.get(id)!.color);
    });
    nodes.instanceMatrix.needsUpdate = true;
    if (nodes.instanceColor) nodes.instanceColor.needsUpdate = true;

    const visibleVertices = Math.floor((baseVertexCount / 2) * MathUtils.clamp(assembly * 1.15 - 0.1, 0, 1)) * 2;
    baseGeometry.setDrawRange(0, visibleVertices);
    pathMaterial.opacity = MathUtils.clamp(assembly * 2 - 1, 0, 1);

    const focus = positions.get(focusId)!;
    const focusScale = NODE_SIZE * (current.get(focusId)?.scale ?? 1);
    ring.position.copy(focus);
    globe.updateMatrixWorld();
    ring.quaternion.copy(globe.quaternion).invert().multiply(camera.quaternion);
    ring.scale.setScalar(focusScale * (1.75 + pulse * 0.9));
    ringMaterial.opacity = (0.9 - pulse * 0.75) * MathUtils.clamp(assembly * 2 - 1, 0, 1);
    ringMaterial.color.set(states[focusId] === 'recovery' ? 0xff7a45 : dark ? 0x7d9bff : 0x2e5bff);

    renderer.render(scene, camera);

    world.copy(focus).applyMatrix4(globe.matrixWorld);
    const facing = world.z > 0.15;
    world.project(camera);
    onAnchor(((world.x + 1) / 2) * width, ((1 - world.y) / 2) * height, facing && assembly > 0.85);
  }

  function loop(time: number) {
    if (!running) return;
    const delta = last ? Math.min(0.05, (time - last) / 1000) : 0.016;
    last = time;
    step(delta);
    frame = requestAnimationFrame(loop);
  }

  function renderOnce() {
    if (!running) step(0.016);
  }

  retarget(true);
  applyPalette();

  return {
    setFrame(nextStates, nextFocus) {
      states = nextStates;
      focusId = positions.has(nextFocus) ? nextFocus : ids[0]!;
      retarget(reducedMotion);
      rebuildPath();
      aimAt(focusId);
      if (reducedMotion) {
        yaw = yawTarget;
        pitch = pitchTarget;
      }
      renderOnce();
    },
    setAssembly(progress) {
      assembly = progress;
      renderOnce();
    },
    setPulse(value) {
      pulse = value;
    },
    setPointer(x, y) {
      pointer.x = x;
      pointer.y = y;
    },
    setDark(next) {
      dark = next;
      applyPalette();
      retarget(true);
      renderOnce();
    },
    dragBy(dx) {
      dragging = true;
      dragOffset = MathUtils.clamp(dragOffset + dx * 0.008, -2.4, 2.4);
      renderOnce();
    },
    release() {
      dragging = false;
    },
    resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = width / height < 0.9 ? 7.2 : 6.1;
      camera.updateProjectionMatrix();
      renderOnce();
    },
    start() {
      if (running || reducedMotion) {
        renderOnce();
        return;
      }
      running = true;
      last = 0;
      frame = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
    },
    dispose() {
      running = false;
      cancelAnimationFrame(frame);
      nodeGeometry.dispose();
      nodeMaterial.dispose();
      ramp.dispose();
      baseGeometry.dispose();
      baseMaterial.dispose();
      pathLines.geometry.dispose();
      pathMaterial.dispose();
      ring.geometry.dispose();
      ringMaterial.dispose();
      renderer.dispose();
    },
  };
}
