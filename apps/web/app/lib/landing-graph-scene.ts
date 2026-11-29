import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  Fog,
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
  Raycaster,
  RedFormat,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { LandingConcept } from '~/lib/landing-graph';
import { constellationLayout, prerequisiteEdges } from '~/lib/landing-graph-layout';
import type { NodeState } from '~/lib/landing-story';

export interface ProjectedPoint {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export interface GraphSceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly concepts: readonly LandingConcept[];
  readonly reducedMotion: boolean;
  readonly onProject: (points: readonly ProjectedPoint[]) => void;
}

export interface GraphScene {
  setFrame(states: Readonly<Record<string, NodeState>>, focusId: string): void;
  setAssembly(progress: number): void;
  setPulse(value: number): void;
  setPointer(x: number, y: number): void;
  setHover(id: string | null): void;
  pick(x: number, y: number): string | null;
  dragBy(dx: number): void;
  release(): void;
  resize(): void;
  start(): void;
  stop(): void;
  dispose(): void;
}

const LAYOUT_WIDTH = 8;
const NODE_SIZE = 0.08;
const FOV = 30;
const RING_POOL = 8;
const PATH_POOL = 10;

const COLOR: Record<NodeState, string> = {
  mastered: '#65D900',
  recovery: '#FF8054',
  next: '#4563FF',
  available: '#93D2FF',
  locked: '#3B4566',
};
const SCALE: Record<NodeState, number> = { next: 1.9, recovery: 1.75, mastered: 1.4, available: 1.15, locked: 0.82 };
const LIT: ReadonlySet<NodeState> = new Set(['mastered', 'recovery', 'next']);
const TRACKED: ReadonlySet<NodeState> = new Set(['mastered', 'recovery', 'next', 'available']);

function toonRamp(): DataTexture {
  const ramp = new DataTexture(new Uint8Array([110, 190, 255]), 3, 1, RedFormat);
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
  const { canvas, concepts, reducedMotion, onProject } = options;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 80);
  scene.add(new AmbientLight(0xffffff, 1.05));
  const sun = new DirectionalLight(0xffffff, 1.8);
  sun.position.set(-3, 5, 7);
  scene.add(sun);

  const field = new Group();
  scene.add(field);

  const wideLayout = constellationLayout(concepts, LAYOUT_WIDTH, 0.27);
  const tallLayout = constellationLayout(concepts, LAYOUT_WIDTH, 0.5);
  let layout = wideLayout;
  const ids = concepts.map((concept) => concept.id);
  const positions = new Map([...layout.positions].map(([id, point]) => [id, new Vector3(point.x, point.y, point.z)] as const));
  const edges = prerequisiteEdges(concepts).sort((a, b) => layout.rank.get(a.to)! - layout.rank.get(b.to)!);

  const ramp = toonRamp();
  const nodeGeometry = new SphereGeometry(1, 20, 14);
  const nodeMaterial = new MeshToonMaterial({ color: 0xffffff, gradientMap: ramp });
  const nodes = new InstancedMesh(nodeGeometry, nodeMaterial, ids.length);
  nodes.frustumCulled = false;
  field.add(nodes);

  const edgeVertices = new Float32Array(edges.length * 6);
  const writeEdges = () =>
    edges.forEach((edge, index) => {
      const a = positions.get(edge.from)!;
      const b = positions.get(edge.to)!;
      edgeVertices.set([a.x, a.y, a.z, b.x, b.y, b.z], index * 6);
    });
  writeEdges();
  const edgeGeometry = new BufferGeometry();
  edgeGeometry.setAttribute('position', new BufferAttribute(edgeVertices, 3));
  const edgeMaterial = new LineBasicMaterial({ color: 0x3a4469, transparent: true, opacity: 0.75 });
  field.add(new LineSegments(edgeGeometry, edgeMaterial));

  const pathGeometry = new CylinderGeometry(1, 1, 1, 10, 1, true);
  const pathPool = Array.from({ length: PATH_POOL }, () => {
    const mesh = new Mesh(pathGeometry, new MeshBasicMaterial({ color: 0x4563ff, transparent: true }));
    mesh.visible = false;
    field.add(mesh);
    return mesh;
  });

  const ringGeometry = new TorusGeometry(1, 0.09, 10, 48);
  const focusRing = new Mesh(ringGeometry, new MeshBasicMaterial({ color: 0x4563ff, transparent: true }));
  field.add(focusRing);
  const ringPool = Array.from({ length: RING_POOL }, () => {
    const mesh = new Mesh(new TorusGeometry(1, 0.11, 8, 40), new MeshBasicMaterial({ color: 0x7f95ff, transparent: true, opacity: 0.95 }));
    mesh.visible = false;
    field.add(mesh);
    return mesh;
  });

  const current = new Map<string, { color: Color; scale: number }>();
  const target = new Map<string, { color: Color; scale: number }>();
  let states: Readonly<Record<string, NodeState>> = {};
  let focusId = ids[0]!;
  let hoverId: string | null = null;
  let tracked: string[] = [];
  let assembly = reducedMotion ? 1 : 0;
  let pulse = 0;
  let width = 1;
  let height = 1;
  let portrait = false;
  let frame = 0;
  let running = false;
  let last = 0;
  let clock = 0;
  let drag = 0;
  let dragging = false;
  let center = 0;
  let baseCenter = 0;
  let boost = 1;
  const pointer = { x: 0, y: 0 };
  const smooth = { x: 0, y: 0 };

  const matrix = new Matrix4();
  const identity = new Quaternion();
  const scaleVector = new Vector3();
  const world = new Vector3();
  const up = new Vector3(0, 1, 0);
  const raycaster = new Raycaster();
  const ndc = new Vector2();

  const stateOf = (id: string): NodeState => states[id] ?? 'locked';

  function retarget(immediate: boolean) {
    for (const id of ids) {
      const state = stateOf(id);
      const goal = { color: new Color(COLOR[state]), scale: SCALE[state] * (id === hoverId ? 1.3 : 1) };
      target.set(id, goal);
      if (immediate || !current.has(id)) current.set(id, { color: goal.color.clone(), scale: goal.scale });
    }
    tracked = ids.filter((id) => TRACKED.has(stateOf(id)) || id === hoverId);
  }

  function placePaths() {
    const lit = edges.filter((edge) => LIT.has(stateOf(edge.from)) && LIT.has(stateOf(edge.to)));
    pathPool.forEach((mesh, index) => {
      const edge = lit[index];
      mesh.visible = Boolean(edge);
      if (!edge) return;
      const a = positions.get(edge.from)!;
      const b = positions.get(edge.to)!;
      const length = a.distanceTo(b);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(up, world.copy(b).sub(a).normalize());
      mesh.scale.set(0.022, length, 0.022);
      const toState = stateOf(edge.to);
      (mesh.material as MeshBasicMaterial).color.set(COLOR[toState === 'mastered' ? 'mastered' : toState]);
    });
    const open = ids.filter((id) => stateOf(id) === 'available');
    ringPool.forEach((mesh, index) => {
      const id = open[index];
      mesh.visible = Boolean(id);
      if (id) mesh.position.copy(positions.get(id)!);
    });
  }

  function frameCamera() {
    const aspect = width / height;
    portrait = aspect < 1.3;
    boost = portrait ? 1.4 : 1;
    const nextLayout = portrait ? tallLayout : wideLayout;
    if (nextLayout !== layout) {
      layout = nextLayout;
      positions.forEach((vector, id) => {
        const point = layout.positions.get(id)!;
        vector.set(point.x, point.y, point.z);
      });
      writeEdges();
      edgeGeometry.getAttribute('position').needsUpdate = true;
      placePaths();
    }
    const tan = Math.tan(MathUtils.degToRad(FOV / 2));
    const visibleWidth = portrait ? layout.height + 0.8 : layout.width + 1.6;
    const visibleHeight = portrait ? layout.width + 2.6 : layout.height + 1.4;
    const distance = Math.max(visibleWidth / 2 / (tan * aspect), visibleHeight / 2 / tan);
    baseCenter = portrait ? 0 : (positions.get(focusId)?.x ?? 0) * 0.2;
    center = baseCenter;
    camera.aspect = aspect;
    camera.position.set(center, portrait ? 0.3 : 0.35, distance);
    camera.lookAt(center, portrait ? 0.3 : 0, 0);
    camera.updateProjectionMatrix();
    scene.fog = new Fog(0x171b30, distance - 0.6, distance + 4.5);
  }

  function step(delta: number) {
    clock += delta;
    const settle = reducedMotion ? 1 : 1 - Math.exp(-delta * 7);
    for (const id of ids) {
      const now = current.get(id)!;
      const goal = target.get(id)!;
      now.color.lerp(goal.color, settle);
      now.scale = MathUtils.lerp(now.scale, goal.scale, settle);
    }

    const follow = reducedMotion ? 1 : 1 - Math.exp(-delta * 3);
    smooth.x = MathUtils.lerp(smooth.x, pointer.x, follow);
    smooth.y = MathUtils.lerp(smooth.y, pointer.y, follow);
    if (!dragging) drag = MathUtils.lerp(drag, 0, reducedMotion ? 1 : 1 - Math.exp(-delta * 0.8));

    const turnRate = reducedMotion ? 1 : 1 - Math.exp(-delta * 2.4);
    center = MathUtils.lerp(center, baseCenter, turnRate);
    camera.position.x = center;
    camera.lookAt(center, portrait ? 0.3 : 0, 0);
    const idle = reducedMotion ? 0 : Math.sin(clock * 0.3) * 0.09;
    field.rotation.set((portrait ? 0.05 : 0.16) + smooth.y * 0.1, idle + drag + smooth.x * 0.16, portrait ? -Math.PI / 2 : 0);

    ids.forEach((id, index) => {
      const appear = MathUtils.clamp((assembly * 1.3 - layout.rank.get(id)!) / 0.3, 0, 1);
      const size = NODE_SIZE * boost * current.get(id)!.scale * (appear === 0 ? 0 : easeBack(appear));
      scaleVector.setScalar(Math.max(size, 1e-5));
      matrix.compose(positions.get(id)!, identity, scaleVector);
      nodes.setMatrixAt(index, matrix);
      nodes.setColorAt(index, current.get(id)!.color);
    });
    nodes.instanceMatrix.needsUpdate = true;
    if (nodes.instanceColor) nodes.instanceColor.needsUpdate = true;

    edgeGeometry.setDrawRange(0, Math.floor(edges.length * MathUtils.clamp(assembly * 1.2 - 0.05, 0, 1)) * 2);
    const lateFade = MathUtils.clamp(assembly * 2 - 1, 0, 1);
    pathPool.forEach((mesh) => ((mesh.material as MeshBasicMaterial).opacity = lateFade));

    field.updateMatrixWorld();
    const billboard = field.quaternion.clone().invert().multiply(camera.quaternion);
    const focusScale = NODE_SIZE * boost * (current.get(focusId)?.scale ?? 1);
    focusRing.position.copy(positions.get(focusId)!);
    focusRing.quaternion.copy(billboard);
    focusRing.scale.setScalar(focusScale * (1.6 + pulse * 1.1));
    const focusMaterial = focusRing.material as MeshBasicMaterial;
    focusMaterial.opacity = (0.95 - pulse * 0.85) * lateFade;
    focusMaterial.color.set(COLOR[stateOf(focusId) === 'recovery' ? 'recovery' : 'next']);
    ringPool.forEach((mesh) => {
      if (!mesh.visible) return;
      mesh.quaternion.copy(billboard);
      mesh.scale.setScalar(NODE_SIZE * boost * SCALE.available * 1.55);
      (mesh.material as MeshBasicMaterial).opacity = 0.95 * lateFade;
    });

    renderer.render(scene, camera);

    const points: ProjectedPoint[] = [];
    if (assembly > 0.8) {
      for (const id of tracked) {
        world.copy(positions.get(id)!).applyMatrix4(field.matrixWorld).project(camera);
        const x = ((world.x + 1) / 2) * width;
        const y = ((1 - world.y) / 2) * height;
        if (x > -20 && x < width + 20) points.push({ id, x, y });
      }
    }
    onProject(points);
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

  return {
    setFrame(nextStates, nextFocus) {
      states = nextStates;
      focusId = positions.has(nextFocus) ? nextFocus : ids[0]!;
      baseCenter = portrait ? 0 : positions.get(focusId)!.x * 0.2;
      if (reducedMotion) center = baseCenter;
      retarget(reducedMotion);
      placePaths();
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
    setHover(id) {
      if (id === hoverId) return;
      hoverId = id;
      retarget(false);
      renderOnce();
    },
    pick(x, y) {
      ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObject(nodes, false)[0];
      return hit?.instanceId !== undefined ? ids[hit.instanceId] ?? null : null;
    },
    dragBy(dx) {
      dragging = true;
      drag = MathUtils.clamp(drag + (dx / Math.max(width, 1)) * 1.4, -0.9, 0.9);
      renderOnce();
    },
    release() {
      dragging = false;
    },
    resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 640 ? 1.5 : 2));
      renderer.setSize(width, height, false);
      frameCamera();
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
      edgeGeometry.dispose();
      edgeMaterial.dispose();
      pathGeometry.dispose();
      pathPool.forEach((mesh) => (mesh.material as MeshBasicMaterial).dispose());
      ringGeometry.dispose();
      (focusRing.material as MeshBasicMaterial).dispose();
      ringPool.forEach((mesh) => {
        mesh.geometry.dispose();
        (mesh.material as MeshBasicMaterial).dispose();
      });
      renderer.dispose();
    },
  };
}
