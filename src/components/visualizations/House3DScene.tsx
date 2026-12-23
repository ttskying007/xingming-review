/**
 * House3DScene — 阳宅/住宅/门店统一 3D 场景（深色科技风）
 *
 * 由 FloorPlan 程序化生成：
 * - 挤出墙体（深蓝灰自发光 + 亮青描边），无 walls 数据时按房间边界推断（共享边去重）
 * - 地板网格 + 房间色块 + 房名标签
 * - 门窗开口（门=发光金框板，窗=半透明蓝板）
 * - 家具体块（按 kind 简化几何，InstancedMesh 按种类复用）
 * - 吉位/财位光柱 + 光圈脉动、煞位红色警示环（markers）
 * - 气流粒子沿 QiFlowPath 流动（main/branch）
 * - 右上评分面板（overallScore + 诊断）
 *
 * 顶点预算 <10 万三角形；卸载时 dispose 全部 geometry/material/renderer。
 */
import { useEffect, useRef, useState } from 'react';
// @ts-ignore
import * as THREE from 'three';
// @ts-ignore
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import type { FloorPlan, FurnitureItem, FurnitureKind } from '../../engine/fengshui/yang/floorplan_models';
import { ROOM_TYPE_COLORS, FURNITURE_KIND_LABELS } from '../../engine/fengshui/yang/floorplan_models';
import type { QiFlowResult } from '../../engine/fengshui/yang/qi_flow_physics';
import type { MarkerData } from './FengshuiMarkers';
import type { ExternalSha3D } from '../../engine/fengshui/yang/external_sha';
import type { ShaMarker3D } from '../../engine/fengshui/yang/sha_markers_3d';
import type { RoomLuckMapResult } from '../../engine/fengshui/yang/room_luck_map';
import type { EnergyMap } from '../../engine/fengshui/yang/residential_layout_engine';
import type { PlacementPlan } from '../../engine/fengshui/yang/remedy_placement_engine';
import { resolveRemedyVisual, type CatalogPart } from '../../engine/fengshui/yang/remedy_visual_catalog';
import {
  FS_LAYER, FURNITURE_HEIGHT_SCALE, applyCameraPreset, isSharedFsMaterial,
  getFloorMaterial, getWallMaterial, getEdgeMaterial, getDoorMaterial, getWindowMaterial,
  getRoomPlateMaterial, getFurnitureMaterial, getBeamMaterial, getRingMaterial,
  getRingMaterialByColor, getPillarMaterialByColor, getParticleMaterial,
  getDashLineMaterial, getTrailMaterial, getHeatPlaneMaterial, getRemedyItemMaterial, getWaterMaterial, PURPOSE_SEMANTIC, FS_COLORS,
} from './materials/fengshui_materials';
import type { FsSemantic, RemedyVisualKind } from './materials/fengshui_materials';
// P1-6 3D 纹理贴图：程序化材质库切换（get/set + 选项表；localStorage 持久化）
import { getSceneTextureMode, setSceneTextureMode } from './materials/fengshui_materials';
import { PROCEDURAL_TEXTURE_OPTIONS } from './materials/procedural_textures';
import { computePlacementGuide, buildPlacementGuideText } from './placement_marker_math';
import { isWebGLAvailable } from '../../utils/webgl_detect';
import { simplex2 } from '../../utils/simplex_noise';

// ═══════════════════════════════════════
// Props
// ═══════════════════════════════════════

interface House3DSceneProps {
  floorPlan: FloorPlan;
  qiFlowResult?: QiFlowResult | null;
  markers?: MarkerData[];
  shaMarkers3D?: ExternalSha3D[]; // ←新增：外部计算的煞位 3D 标记（门店外煞评估）
  cfdData?: any | null;          // ←新增：风场/光场 CFD 数据（可选）
  /** 叠加层模式：综合/风场/光场/人气（缺省 combined） */
  cfdMode?: 'combined' | 'wind' | 'light' | 'people';
  /** 光场网格（light_radiosity 结果优先于 cfdData.light）：0-1 二维数组 */
  lightGrid?: number[][] | null;
  /** 人气模型：活动热力 + 顾客动线（occupant_activity 输出） */
  peopleData?: {
    heat?: { grid: number[][]; rows: number; cols: number; cellSize: number };
    customerPaths?: Array<{ points: Array<{ x: number; y: number; z: number }>; type: string }>;
  } | null;
  /** 流年神煞星曜标注（generateLiunianStarMarkers 输出，常显与 cfdMode 无关） */
  liunianMarkers?: ShaMarker3D[];
  /** 覆盖评分（缺省取 qiFlowResult.overallScore） */
  overallScore?: number;
  /** 覆盖诊断（缺省取 qiFlowResult.diagnostics） */
  diagnostics?: string[];
  /** E2.5 房间级吉凶映射（V2.1 地板着色 + 悬浮星曜牌） */
  roomLuck?: RoomLuckMapResult | null;
  /** 九宫能量分布（residential_layout_engine energyDistribution：wind/light/qi 三通道） */
  energyMaps?: { wind: EnergyMap; light: EnergyMap; qi: EnergyMap } | null;
  /** 摆件趋吉避凶规划（remedy_placement_engine 输出；可辨识网格体 + purpose 色光环，点击弹理由卡） */
  placementPlans?: PlacementPlan[];
  /** 外部家具（自动布局/分析结果；缺省回退 floorPlan.furniture） */
  furniture?: FurnitureItem[] | null;
  width?: number;
  height?: number;
}

// ═══════════════════════════════════════
// 常量：深色科技风配色
// ═══════════════════════════════════════

const BG_COLOR = 0x0a1628;

const WALL_HEIGHT = 1.1;

/** A1：气流粒子拖尾长度（每粒子保留最近 N 个历史点 → N-1 条线段） */
const PARTICLE_TRAIL_LEN = 8;

/** 房间吉凶分 → 着色（与 FloorPlanEditor luckColor 同分档） */
function luckColor3D(score: number): string {
  if (score >= 70) return '#22c55e';
  if (score >= 55) return '#a3e635';
  if (score >= 45) return '#eab308';
  if (score >= 30) return '#f97316';
  return '#ef4444';
}

/** 家具种类 → 相对高度（场景单位；颜色由 fengshui_materials 五行低饱和色系提供） */
const FURNITURE_HEIGHT: Record<FurnitureKind, number> = {
  counter: 0.45,
  cashier_desk: 0.45,
  god_of_wealth: 0.6,
  mirror: 0.7,
  shelf: 0.85,
  aquarium: 0.35,
  bed: 0.25,
  sofa: 0.3,
  stove: 0.4,
  desk: 0.35,
  wardrobe: 0.9,
};

/** marker type → 语义材质/是否光柱（财=翡翠、吉=金、健康=天医蓝、凶=红） */
const MARKER_SEMANTIC: Record<string, { semantic: FsSemantic; beam: boolean }> = {
  wealth: { semantic: 'wealth', beam: true },
  auspicious: { semantic: 'auspicious', beam: true },
  health: { semantic: 'health', beam: true },
  inauspicious: { semantic: 'inauspicious', beam: false },
};

/** 摆件名 → 视觉材质类（关键字匹配，兼容“鱼缸（六条金鱼）”等后缀） */
function remedyVisualKind(item: string): RemedyVisualKind {
  if (item.startsWith('鱼缸') || item.includes('花瓶') || item.includes('影壁')) return 'glass-blue';
  if (item.includes('水晶')) return 'crystal';
  if (item.includes('镜')) return 'mirror';
  if (item.includes('地毯')) return 'red-cloth';
  if (item.includes('桃花')) return 'pink-plant';
  if (item.includes('牌位') || item.includes('招财树')) return 'wood';
  return 'bronze'; // 铜钱/葫芦/貔貅/文昌塔
}

// ═══════════════════════════════════════
// 工具
// ═══════════════════════════════════════

/** 催动物品目录部件 → THREE 网格（remedy_visual_catalog 30+ 专属造型） */
function buildCatalogPart(part: CatalogPart): THREE.Mesh | null {
  const mat = new THREE.MeshStandardMaterial({ color: part.color ?? '#c8a24a', metalness: 0.55, roughness: 0.35 });
  let geo: THREE.BufferGeometry | null = null;
  const [a, b, c] = part.size;
  switch (part.kind) {
    case 'box': geo = new THREE.BoxGeometry(a, b, c); break;
    case 'cylinder': geo = new THREE.CylinderGeometry(a, b, c, 10); break;
    case 'sphere': geo = new THREE.SphereGeometry(a, 14, 10); break;
    case 'cone': geo = new THREE.ConeGeometry(a, b, 10); break;
    case 'torus': geo = new THREE.TorusGeometry(a, b, 8, 20); break;
    case 'ring': geo = new THREE.RingGeometry(a, b, 24); break;
    case 'plane': geo = new THREE.PlaneGeometry(a, b); break;
    case 'circle': geo = new THREE.CircleGeometry(a, 16); break;
    case 'icosa': geo = new THREE.IcosahedronGeometry(a, 0); break;
    case 'octa': geo = new THREE.OctahedronGeometry(a, 0); break;
    default: geo = null;
  }
  if (!geo) return null;
  const mesh = new THREE.Mesh(geo, mat);
  if (part.pos) mesh.position.set(part.pos[0], part.pos[1], part.pos[2]);
  if (part.rot) mesh.rotation.set(part.rot[0], part.rot[1], part.rot[2]);
  // 特殊细节：coin 用环形浮雕感（双层圆环叠加太贵，用 emissive 提亮）
  if (part.detail === 'coin') {
    (mat as THREE.MeshStandardMaterial).emissive = new THREE.Color('#8a6d1a');
    (mat as THREE.MeshStandardMaterial).emissiveIntensity = 0.5;
  } else if (part.detail === 'glow') {
    (mat as THREE.MeshStandardMaterial).emissive = new THREE.Color('#b08dff');
    (mat as THREE.MeshStandardMaterial).emissiveIntensity = 0.7;
  } else if (part.detail === 'water') {
    (mat as THREE.MeshStandardMaterial).transparent = true;
    (mat as THREE.MeshStandardMaterial).opacity = 0.5;
    (mat as THREE.MeshStandardMaterial).metalness = 0.1;
  } else if (part.detail === 'plant') {
    mat.color.set('#4caf50');
  }
  return mesh;
}

/** 文字 Sprite（canvas 纹理，常朝相机；scene.fog 提供距离淡出；onTop=吉凶标签压过家具） */
function makeTextSprite(text: string, color = '#94a3b8', fontPx = 28, onTop = false): THREE.Sprite {  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = `${fontPx}px sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 16;
  canvas.width = w;
  canvas.height = fontPx + 14;
  const c2 = canvas.getContext('2d')!;
  c2.font = `${fontPx}px sans-serif`;
  c2.fillStyle = 'rgba(10,22,40,0.55)';
  c2.fillRect(0, 0, canvas.width, canvas.height);
  c2.fillStyle = color;
  c2.textBaseline = 'middle';
  c2.fillText(text, 8, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: !onTop });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = FS_LAYER.LABEL;
  const aspect = canvas.width / canvas.height;
  sprite.scale.set(0.5 * aspect, 0.5, 1);
  return sprite;
}

/** 递归 dispose 场景对象（共享语义材质跳过，由材质表统一持有） */
function disposeObject(obj: THREE.Object3D): void {
  obj.traverse(node => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = (mesh as any).material;
    const disposeMat = (m: THREE.Material) => {
      if (isSharedFsMaterial(m)) return;
      (m as any).map?.dispose?.();
      m.dispose();
    };
    if (Array.isArray(mat)) mat.forEach(disposeMat);
    else if (mat) disposeMat(mat);
  });
}

// ═══════════════════════════════════════
// 组件
// ═══════════════════════════════════════

export default function House3DScene({
  floorPlan,
  qiFlowResult = null,
  markers = [],
  shaMarkers3D = [],
  cfdData = null,
  cfdMode = 'combined',
  lightGrid = null,
  peopleData = null,
  liunianMarkers = [],
  overallScore,
  diagnostics,
  roomLuck = null,
  energyMaps = null,
  placementPlans = [],
  furniture = null,
  width = 780,
  height = 480,
}: House3DSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  /** X-Ray 墙体透视模式（不重建场景，仅换共享墙材质） */
  const [xray, setXray] = useState(false);
  const xrayRef = useRef(xray);
  /** P1-6 纹理贴图模式（'none'=纯色科技风；切换时重建场景换共享材质实例） */
  const [textureMode, setTextureMode] = useState<string>(() => {
    const saved = localStorage.getItem('house3d_texture');
    const mode = saved && PROCEDURAL_TEXTURE_OPTIONS.some(o => o.id === saved) ? saved : 'none';
    // 同步模块级状态（防组件重建后模块态与 UI 态漂移）
    if (getSceneTextureMode() !== mode) setSceneTextureMode(mode);
    return mode;
  });
  /** 点击选中的摆件方案（理由卡） */
  const [selectedPlan, setSelectedPlan] = useState<PlacementPlan | null>(null);
  /** 机位/墙体控制句柄（主 effect 内建场时填充） */
  const viewCtlRef = useRef<{ camera: THREE.PerspectiveCamera; controls: any; wallMeshes: THREE.Mesh[] } | null>(null);

  const score = overallScore ?? qiFlowResult?.overallScore;
  const diagList = (diagnostics ?? qiFlowResult?.diagnostics ?? []).slice(0, 4); // trunc-ok: 变量赋值（渲染处 L1155 已给「另有 N 条」）

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !floorPlan) return;
    // B3.2：WebGL 不可用时跳过场景构建（防 WebGLRenderer 构造抛错，由父级 2D 视图接管）
    if (!isWebGLAvailable()) return;

    // ── 坐标换算：像素 → 场景（中心归零，y-up，像素 y → 场景 z）──
    const dimW = Math.max(1, floorPlan.dimensions.width);
    const dimH = Math.max(1, floorPlan.dimensions.height);
    const S = 14 / Math.max(dimW, dimH);
    const toScene = (px: number, py: number, h = 0): THREE.Vector3 =>
      new THREE.Vector3(px * S - dimW * S / 2, h, py * S - dimH * S / 2);

    // ── 渲染器 / 场景 / 相机 ──
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BG_COLOR);
    scene.fog = new THREE.Fog(BG_COLOR, 30, 70);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 200);
    camera.position.set(10, 12, 12);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.minDistance = 4;
    controls.maxDistance = 45;

    scene.add(new THREE.AmbientLight(0x8899bb, 0.7));
    const keyLight = new THREE.DirectionalLight(0xaaccff, 1.0);
    keyLight.position.set(8, 15, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.35);
    rimLight.position.set(-10, 6, -8);
    scene.add(rimLight);

    // ── 地板网格 ──
    const groundGroup = new THREE.Group();
    const floorPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(dimW * S + 4, dimH * S + 4),
      getFloorMaterial(),
    );
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = -0.02;
    groundGroup.add(floorPlane);
    const grid = new THREE.GridHelper(Math.max(dimW, dimH) * S + 4, 28, 0x1e3a5f, 0x14283f);
    grid.position.y = -0.01;
    groundGroup.add(grid);
    scene.add(groundGroup);

    // ── 房间色块 + 标签（roomLuck 存在时按吉凶分着色 + 悬浮星曜牌，V2.1）──
    const roomGroup = new THREE.Group();
    const luckById = new Map((roomLuck?.rooms ?? []).map(r => [r.roomId, r]));
    for (const room of floorPlan.rooms) {
      const luck = luckById.get(room.id);
      const colorHex = luck ? luckColor3D(luck.score) : (ROOM_TYPE_COLORS[room.type] ?? '#334155');
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(room.width * S, room.height * S),
        getRoomPlateMaterial(colorHex, Boolean(luck)),
      );
      plate.renderOrder = FS_LAYER.ROOM;
      plate.rotation.x = -Math.PI / 2;
      const c = toScene(room.x + room.width / 2, room.y + room.height / 2, 0.005);
      plate.position.copy(c);
      roomGroup.add(plate);

      const label = makeTextSprite(luck ? `${room.name} ${luck.score}分` : room.name, '#cbd5e1');
      label.position.copy(toScene(room.x + room.width / 2, room.y + room.height / 2, WALL_HEIGHT + 0.35));
      roomGroup.add(label);

      // 悬浮九宫星曜牌（billboard）：山向星 + 八宅星
      if (luck) {
        const starText = `山${luck.dominantStars.mountain} 向${luck.dominantStars.facing}${luck.bazhaiStar ? ` ${luck.bazhaiStar}` : ''}`;
        const starPlate = makeTextSprite(starText, luckColor3D(luck.score), 24);
        starPlate.position.copy(toScene(room.x + room.width / 2, room.y + room.height / 2, WALL_HEIGHT + 0.7));
        roomGroup.add(starPlate);
      }
    }
    scene.add(roomGroup);

    // ── 墙体（walls 优先，缺省房间边界推断 + 共享边去重）──
    const wallGroup = new THREE.Group();
    const wallMeshes: THREE.Mesh[] = [];
    const wallMat = getWallMaterial(xrayRef.current);
    const edgeMat = getEdgeMaterial();

    type Seg = { x1: number; y1: number; x2: number; y2: number; thickness: number };
    let segments: Seg[];
    if (floorPlan.walls && floorPlan.walls.length > 0) {
      segments = floorPlan.walls.map(w => ({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, thickness: w.thickness }));
    } else {
      // 房间四边推断，归一化 key 去重（共享边只画一次）
      const segMap = new Map<string, Seg>();
      const addSeg = (x1: number, y1: number, x2: number, y2: number) => {
        const a = [Math.round(x1), Math.round(y1)];
        const b = [Math.round(x2), Math.round(y2)];
        const key = (a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]))
          ? `${a[0]},${a[1]}-${b[0]},${b[1]}` : `${b[0]},${b[1]}-${a[0]},${a[1]}`;
        if (!segMap.has(key)) segMap.set(key, { x1, y1, x2, y2, thickness: 6 });
      };
      for (const r of floorPlan.rooms) {
        addSeg(r.x, r.y, r.x + r.width, r.y);
        addSeg(r.x + r.width, r.y, r.x + r.width, r.y + r.height);
        addSeg(r.x + r.width, r.y + r.height, r.x, r.y + r.height);
        addSeg(r.x, r.y + r.height, r.x, r.y);
      }
      segments = [...segMap.values()];
    }

    for (const seg of segments) {
      const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1) * S;
      if (len < 0.01) continue;
      const thick = Math.max(0.06, seg.thickness * S);
      const geo = new THREE.BoxGeometry(len, WALL_HEIGHT, thick);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.renderOrder = FS_LAYER.STRUCTURE;
      const mid = toScene((seg.x1 + seg.x2) / 2, (seg.y1 + seg.y2) / 2, WALL_HEIGHT / 2);
      mesh.position.copy(mid);
      mesh.rotation.y = -Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
      wallGroup.add(mesh);
      wallMeshes.push(mesh);
      // 亮青描边
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      edges.position.copy(mesh.position);
      edges.rotation.copy(mesh.rotation);
      wallGroup.add(edges);
    }
    scene.add(wallGroup);

    // ── 门（发光金框板）/ 窗（半透明蓝板）──
    const openingGroup = new THREE.Group();
    for (const door of floorPlan.doors ?? []) {
      const w = Math.max(door.width, door.height) * S;
      const alongX = door.direction === 'north' || door.direction === 'south';
      const mat = getDoorMaterial(Boolean(door.isMain));
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.4, w), WALL_HEIGHT * 0.85), mat);
      panel.position.copy(toScene(door.x + door.width / 2, door.y + door.height / 2, WALL_HEIGHT * 0.42));
      if (!alongX) panel.rotation.y = Math.PI / 2;
      openingGroup.add(panel);
      if (door.isMain) {
        const tag = makeTextSprite('大门', '#fbbf24');
        tag.position.copy(panel.position.clone().setY(WALL_HEIGHT + 0.15));
        openingGroup.add(tag);
      }
    }
    const winMat = getWindowMaterial();
    for (const win of floorPlan.windows ?? []) {
      const alongX = win.width >= win.height;
      const w = Math.max(win.width, win.height) * S;
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.35, w), WALL_HEIGHT * 0.5), winMat);
      panel.position.copy(toScene(win.x + win.width / 2, win.y + win.height / 2, WALL_HEIGHT * 0.55));
      if (!alongX) panel.rotation.y = Math.PI / 2;
      openingGroup.add(panel);
    }
    scene.add(openingGroup);

    // ── 家具（InstancedMesh 按 kind 复用单位盒几何；外部 furniture 优先，缺省回退 floorPlan.furniture）──
    const furnitureGroup = new THREE.Group();
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const byKind = new Map<FurnitureKind, FurnitureItem[]>();
    for (const item of furniture ?? floorPlan.furniture ?? []) {
      if (!byKind.has(item.kind)) byKind.set(item.kind, []);
      byKind.get(item.kind)!.push(item);
    }
    const tmpMatrix = new THREE.Matrix4();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    for (const [kind, items] of byKind) {
      if (!items || items.length === 0) continue;
      const baseH = FURNITURE_HEIGHT[kind] * FURNITURE_HEIGHT_SCALE;
      const inst = new THREE.InstancedMesh(unitBox, getFurnitureMaterial(kind), items.length);
      inst.renderOrder = FS_LAYER.FURNITURE;
      items.forEach((item, i) => {
        // realHeightCm>180 视觉增高（太极分割级）
        const h = item.realHeightCm && item.realHeightCm > 180
          ? Math.min(WALL_HEIGHT * 0.95, baseH * 1.6) : baseH;
        const pos = toScene(item.x + item.width / 2, item.y + item.height / 2, h / 2);
        tmpQuat.setFromEuler(new THREE.Euler(0, -((item.rotation ?? 0) * Math.PI / 180), 0));
        tmpScale.set(Math.max(0.15, item.width * S), h, Math.max(0.15, item.height * S));
        tmpMatrix.compose(pos, tmpQuat, tmpScale);
        inst.setMatrixAt(i, tmpMatrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      furnitureGroup.add(inst);
      // 财神位/收银台加名称标签
      if (kind === 'god_of_wealth' || kind === 'cashier_desk') {
        for (const item of items) {
          const tag = makeTextSprite(item.label ?? FURNITURE_KIND_LABELS[kind], '#fcd34d', 24);
          tag.position.copy(toScene(item.x + item.width / 2, item.y + item.height / 2, baseH + 0.4));
          furnitureGroup.add(tag);
        }
      }
    }
    scene.add(furnitureGroup);

    // ── 水景（外部水体/池塘，A2：2 正弦行进波半透明水面）──
    // 数据源：floorPlan.externalFeatures(kind==='water')，与 qi_flow_physics 的 waterFeatures {x,y,radius} 语义同源（中心=box 中心、半径=max(w,h)/2）
    const waterGroup = new THREE.Group();
    const waterWaveMats = new Set<THREE.ShaderMaterial>();
    const waterFeatures = floorPlan.externalFeatures?.filter(f => f.kind === 'water') ?? [];
    for (const wf of waterFeatures) {
      const wPx = wf.width, hPx = wf.height;
      // R-A2：32×32 细分单 mesh 为上限，超大水面自动降级 16×16
      const seg = wPx * hPx > 90000 ? 16 : 32;
      const wMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(wPx * S, hPx * S, seg, seg),
        getWaterMaterial(),
      );
      wMesh.position.copy(toScene(wf.x + wPx / 2, wf.y + hPx / 2, 0.05)); // 贴地略抬高防 z-fight
      wMesh.rotation.x = -Math.PI / 2;
      wMesh.renderOrder = FS_LAYER.HEAT;
      waterGroup.add(wMesh);
      waterWaveMats.add(wMesh.material as THREE.ShaderMaterial);
    }
    if (waterGroup.children.length > 0) scene.add(waterGroup);

    // ── 吉位光柱 + 光圈 / 煞位警示环（脉动动画）──
    const markerGroup = new THREE.Group();
    const pulseRings: THREE.Mesh[] = [];
    const pulseMats = new Set<THREE.MeshBasicMaterial>();
    for (const m of markers ?? []) {
      const style = MARKER_SEMANTIC[m.type];
      if (!style) continue;
      const base = toScene(m.worldX, m.worldY, 0.03);
      if (style.beam) {
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.16, 2.6, 12, 1, true),
          getBeamMaterial(style.semantic),
        );
        beam.renderOrder = FS_LAYER.MARKER;
        beam.position.copy(base.clone().setY(1.3));
        markerGroup.add(beam);
      }
      const ringMat = getRingMaterial(style.semantic);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 32), ringMat);
      ring.renderOrder = FS_LAYER.MARKER;
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(base);
      markerGroup.add(ring);
      pulseRings.push(ring);
      pulseMats.add(ringMat);

      const tag = makeTextSprite(
        m.label + (m.subLabel ? `·${m.subLabel}` : ''),
        style.beam ? '#a7f3d0' : '#fca5a5', 24, true,
      );
      tag.position.copy(base.clone().setY(style.beam ? 2.85 : 0.7));
      markerGroup.add(tag);
    }
    scene.add(markerGroup);

    // ── 外煞 3D 标记（红色光圈 + 方向箭头）──
    if (shaMarkers3D && shaMarkers3D.length > 0) {
      const shaGroup = new THREE.Group();
      for (const sha of shaMarkers3D) {
        const pos = new THREE.Vector3(...sha.position3D);
        
        // 光圈
        const ringRadius = sha.vizConfig?.ringRadius ?? 1.0;
        const ringGeo = new THREE.RingGeometry(ringRadius, ringRadius * 1.5, 32);
        const ring = new THREE.Mesh(ringGeo, getRingMaterialByColor(sha.vizConfig?.ringColor ?? 0xef4444));
        ring.renderOrder = FS_LAYER.MARKER;
        ring.rotation.x = -Math.PI / 2;
        ring.position.copy(pos);
        shaGroup.add(ring);
        
        // 方向箭头（指向门店原点）
        if (sha.vizConfig?.arrowDirection) {
          const arrow = new THREE.ArrowHelper(
            new THREE.Vector3(0, 0, -1), // 朝向北（假设）
            pos.clone().setY(0.5),
            ringRadius * 1.8,
            sha.vizConfig?.ringColor ?? 0xef4444
          );
          shaGroup.add(arrow);
        }
      }
      scene.add(shaGroup);
    }

    // ── 气流粒子（沿 QiFlowPath main/branch 流动）──
    const qiGroup = new THREE.Group();
    // A1：湍流（Simplex 偏移）/拖尾/速度色带仅在 qi 粒子启用；people 粒子保持线性推进
    type ParticleTrack = {
      points: THREE.Points;
      path: THREE.Vector3[];
      offsets: number[];
      speed: number;
      phases?: Float32Array;
      turbulence?: number;
      trail?: THREE.LineSegments | null;
      trailHistory?: Float32Array;
      trailCursor?: Uint8Array;
      trailAttr?: THREE.BufferAttribute | null;
    };
    const tracks: ParticleTrack[] = [];
    // A1：轨迹上限 24→48（更完整的流场覆盖）
    const flowPaths = (qiFlowResult?.paths ?? [])
      .filter(p => (p.type === 'main' || p.type === 'branch') && p.points.length >= 2)
      .slice(0, 48); // trunc-ok: 3D 粒子轨迹性能配额（48 条，非列表展示）
    for (const fp of flowPaths) {
      const scenePts = fp.points.map(p => toScene(p.x, p.y, 0.35 + (p.z ?? 0) * S));
      // A1：粒子数 main 14→30、branch 8→20
      const count = fp.type === 'main' ? 30 : 20;
      const positions = new Float32Array(count * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      // A1：顶点色缓冲（按速度映射色带，每帧更新）
      const colors = new Float32Array(count * 3);
      const colAttr = new THREE.BufferAttribute(colors, 3);
      geo.setAttribute('color', colAttr);
      // CFD 风速缩放因子：取起点最近流线的 velocity（0.3~1.0），缺省 1
      let windVel = 1;
      const streamlines = cfdData?.wind?.streamlines;
      if (streamlines && streamlines.length > 0) {
        const p0 = fp.points[0];
        let bestD = Infinity;
        for (const sl of streamlines) {
          const q = sl.points?.[0];
          if (!q) continue;
          const d = (q.x - p0.x) ** 2 + (q.y - p0.y) ** 2;
          if (d < bestD) { bestD = d; windVel = sl.velocity ?? 1; }
        }
      }
      const pts = new THREE.Points(geo, getParticleMaterial(fp.type === 'main' ? 'qi-main' : 'qi-branch'));
      pts.renderOrder = FS_LAYER.QI;
      qiGroup.add(pts);
      // A1：湍流相位（粒子间错开）与幅度（主脉大、支脉小）
      const phases = new Float32Array(count);
      for (let i = 0; i < count; i++) phases[i] = ((i * 0.618) % 1) + (i % 3) * 0.11;
      const turbulence = fp.type === 'main' ? 0.05 : 0.03;
      // A1：拖尾 LineSegments（环形历史缓冲，每粒子 N-1 条线段）
      const trailHist = new Float32Array(count * PARTICLE_TRAIL_LEN * 3);
      const trailCursor = new Uint8Array(count);
      const trailPos = new Float32Array(count * (PARTICLE_TRAIL_LEN - 1) * 2 * 3);
      const trailAttr = new THREE.BufferAttribute(trailPos, 3);
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', trailAttr);
      const trail = new THREE.LineSegments(trailGeo, getTrailMaterial(fp.type === 'main' ? 'qi-main' : 'qi-branch'));
      trail.renderOrder = FS_LAYER.QI;
      qiGroup.add(trail);
      // 预填拖尾历史为初始位置（8 槽同值，首帧不从原点拉线）
      for (let i = 0; i < count; i++) {
        const t0 = (i / count) * (scenePts.length - 1);
        const idx0 = Math.min(scenePts.length - 2, Math.floor(t0));
        const f0 = t0 - idx0;
        const pa = scenePts[idx0];
        const pb = scenePts[idx0 + 1];
        const ix = pa.x + (pb.x - pa.x) * f0;
        const iy = pa.y + (pb.y - pa.y) * f0;
        const iz = pa.z + (pb.z - pa.z) * f0;
        for (let k = 0; k < PARTICLE_TRAIL_LEN; k++) {
          const hi = (i * PARTICLE_TRAIL_LEN + k) * 3;
          trailHist[hi] = ix; trailHist[hi + 1] = iy; trailHist[hi + 2] = iz;
        }
      }
      tracks.push({
        points: pts, path: scenePts,
        offsets: Array.from({ length: count }, (_, i) => i / count),
        // CFD 风速映射到粒子推进速度（材质共享后 size 不再逐轨迹缩放）
        speed: (fp.type === 'main' ? 0.0035 : 0.0022) * (0.5 + windVel * 0.5),
        phases, turbulence,
        trail, trailHistory: trailHist, trailCursor, trailAttr,
      });
      // 路径虚线底线
      const lineGeo = new THREE.BufferGeometry().setFromPoints(scenePts);
      const line = new THREE.Line(lineGeo, getDashLineMaterial(fp.type === 'main' ? 'qi-main' : 'qi-branch'));
      line.computeLineDistances();
      qiGroup.add(line);
    }
    // 风场叠加层显隐（wind/combined 显示）
    qiGroup.visible = cfdMode === 'wind' || cfdMode === 'combined';
    scene.add(qiGroup);

    // ── 热力贴地平面构建器（顶点着色，光场/人气共用）──
    const buildHeatPlane = (
      rows: number, cols: number, valueAt: (r: number, c: number) => number,
      colorLow: number, colorHigh: number, opacity: number, yOffset: number,
    ): THREE.Mesh | null => {
      if (rows < 2 || cols < 2) return null;
      const geo = new THREE.PlaneGeometry(dimW * S, dimH * S, cols - 1, rows - 1);
      const colors = new Float32Array(rows * cols * 3);
      const low = new THREE.Color(colorLow);
      const high = new THREE.Color(colorHigh);
      const tmp = new THREE.Color();
      let vi = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          tmp.copy(low).lerp(high, Math.max(0, Math.min(1, valueAt(r, c))));
          colors[vi * 3] = tmp.r; colors[vi * 3 + 1] = tmp.g; colors[vi * 3 + 2] = tmp.b;
          vi++;
        }
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mesh = new THREE.Mesh(geo, getHeatPlaneMaterial(opacity));
      mesh.renderOrder = FS_LAYER.HEAT;
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = yOffset;
      return mesh;
    };

    // ── 光场热力（蓝→黄；lightGrid 优先于 cfdData.light）──
    const lightGroup = new THREE.Group();
    {
      let rows = 0, cols = 0;
      let valueAt: ((r: number, c: number) => number) | null = null;
      if (lightGrid && lightGrid.length > 1 && lightGrid[0].length > 1) {
        rows = lightGrid.length; cols = lightGrid[0].length;
        valueAt = (r, c) => lightGrid[r]?.[c] ?? 0;
      } else if (cfdData?.light?.cells?.length) {
        rows = cfdData.light.gridRows; cols = cfdData.light.gridCols;
        const maxLux = cfdData.light.maxLux || 1;
        const lut = new Map<number, number>();
        for (const cell of cfdData.light.cells) lut.set(cell.row * cols + cell.col, cell.lux / maxLux);
        valueAt = (r, c) => lut.get(r * cols + c) ?? 0;
      }
      if (valueAt) {
        const plane = buildHeatPlane(rows, cols, valueAt, 0x1e3a8a, 0xfde047, 0.5, 0.035); // A4：透明度上调
        if (plane) lightGroup.add(plane);
      }
    }
    lightGroup.visible = cfdMode === 'light' || cfdMode === 'combined';
    scene.add(lightGroup);

    // ── 人气：活动热力第二层平面（红橙色系，y 略高错开）+ 顾客动线琥珀粒子流 ──
    const peopleGroup = new THREE.Group();
    const heatData = peopleData?.heat;
    if (heatData?.grid?.length) {
      const plane = buildHeatPlane(
        heatData.rows, heatData.cols,
        (r, c) => heatData.grid[r]?.[c] ?? 0,
        0x450a0a, 0xf97316, 0.42, 0.07, // A4：透明度上调
      );
      if (plane) peopleGroup.add(plane);
    }
    for (const cp of (peopleData?.customerPaths ?? []).slice(0, 12)) { // trunc-ok: 3D 动线性能配额（12 条，非列表展示）
      if (!cp.points || cp.points.length < 2) continue;
      const scenePts = cp.points.map(p => toScene(p.x, p.y, 0.18));
      const count = cp.type === 'main' ? 12 : 7;
      const positions = new Float32Array(count * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pts = new THREE.Points(geo, getParticleMaterial(cp.type === 'main' ? 'people-main' : 'people-branch'));
      pts.renderOrder = FS_LAYER.QI;
      peopleGroup.add(pts);
      tracks.push({
        points: pts, path: scenePts,
        offsets: Array.from({ length: count }, (_, i) => i / count),
        speed: 0.003,
      });
      const lineGeo = new THREE.BufferGeometry().setFromPoints(scenePts);
      const line = new THREE.Line(lineGeo, getDashLineMaterial('people'));
      line.computeLineDistances();
      peopleGroup.add(line);
    }
    peopleGroup.visible = cfdMode === 'people' || cfdMode === 'combined';
    scene.add(peopleGroup);

    // ── 九宫能量热力（energyDistribution 三通道；3x3 双线性升采样平滑）──
    const energyGroup = new THREE.Group();
    if (energyMaps) {
      // 3x3 九宫双线性采样（u,v ∈ [0,1]）
      const sample3 = (g: number[][], u: number, v: number): number => {
        const x = u * 2, y = v * 2;
        const x0 = Math.min(1, Math.floor(x)), y0 = Math.min(1, Math.floor(y));
        const fx = x - x0, fy = y - y0;
        const v00 = g[y0]?.[x0] ?? 50, v10 = g[y0]?.[x0 + 1] ?? v00;
        const v01 = g[y0 + 1]?.[x0] ?? v00, v11 = g[y0 + 1]?.[x0 + 1] ?? v10;
        return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
      };
      const N = 21; // A4：双线性采样分辨率 13→21，热力平面更精细
      // 光场九宫仅作降级（已有精细 lightGrid/cfd 光场时不叠）
      const hasFineLight = !!(lightGrid && lightGrid.length > 1) || !!cfdData?.light?.cells?.length;
      const channels: Array<{ map: EnergyMap; low: number; high: number; yOff: number; show: boolean }> = [
        { map: energyMaps.qi, low: 0x312e81, high: 0x22d3ee, yOff: 0.02, show: cfdMode === 'combined' },
        { map: energyMaps.wind, low: 0x0c4a6e, high: 0x7dd3fc, yOff: 0.025, show: cfdMode === 'wind' },
        { map: energyMaps.light, low: 0x1e3a8a, high: 0xfde047, yOff: 0.03, show: cfdMode === 'light' && !hasFineLight },
      ];
      for (const ch of channels) {
        if (!ch.map?.grid?.length) continue;
        const plane = buildHeatPlane(
          N, N, (r, c) => sample3(ch.map.grid, c / (N - 1), r / (N - 1)) / 100,
          ch.low, ch.high, 0.45, ch.yOff, // A4：透明度上调
        );
        if (plane) { plane.visible = ch.show; energyGroup.add(plane); }
      }
      // 气场峰位/弱位标注（九宫格中心 → 户型像素坐标）
      const cellPx = (p: { x: number; y: number }) =>
        [((p.x + 0.5) / 3) * dimW, ((p.y + 0.5) / 3) * dimH] as const;
      const [px1, py1] = cellPx(energyMaps.qi.peakPosition);
      const peakTag = makeTextSprite('✦ 气聚', '#67e8f9', 24);
      peakTag.position.copy(toScene(px1, py1, 0.55));
      energyGroup.add(peakTag);
      const [px2, py2] = cellPx(energyMaps.qi.weakPosition);
      const weakTag = makeTextSprite('◌ 气弱', '#64748b', 24);
      weakTag.position.copy(toScene(px2, py2, 0.55));
      energyGroup.add(weakTag);
    }
    scene.add(energyGroup);

    // ── 流年神煞星曜：环绕户型外圈小型光柱 + 文字 sprite（吉=绿字、凶=红字，常显）──
    const liunianGroup = new THREE.Group();
    for (const lm of liunianMarkers ?? []) {
      // 标注位置为户型像素坐标（x/z=px，y=场景高度提示）
      const base = toScene(lm.position.x, lm.position.z, 0);
      const isJi = lm.category === 'liunian_ji';
      const pillarH = lm.isWarning ? 1.6 : 1.2;
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.09, pillarH, 10, 1, true),
        getPillarMaterialByColor(lm.color, Boolean(lm.isWarning)),
      );
      pillar.renderOrder = FS_LAYER.MARKER;
      pillar.position.copy(base.clone().setY(pillarH / 2));
      liunianGroup.add(pillar);

      const tag = makeTextSprite(`${lm.label}·${lm.direction}`, isJi ? '#22c55e' : '#f87171', 24, true);
      tag.position.copy(base.clone().setY(pillarH + 0.25));
      liunianGroup.add(tag);
    }
    scene.add(liunianGroup);

    // ── 摆件趋吉避凶规划（可辨识网格体 + purpose 色光环 + 点击理由卡）──
    const remedyGroup = new THREE.Group();
    const remedyPickMeshes: THREE.Mesh[] = [];
    const cmToY = WALL_HEIGHT / 280; // 墙高 1.1 ≈ 2.8m
    const remedyBottomY = new Map<string, number>(); // plan.id → 摆件几何实际底部（世界 y），高度线对齐用
    for (const plan of placementPlans ?? []) {
      const semantic = (PURPOSE_SEMANTIC[plan.purpose] ?? 'qi') as FsSemantic;
      const mat = getRemedyItemMaterial(remedyVisualKind(plan.item));
      const base = toScene(plan.position.x, plan.position.y, 0);
      const yBase = Math.min(WALL_HEIGHT * 0.92, plan.heightCm * cmToY);
      const g = new THREE.Group();

      // 可辨识几何：优先催动物品目录（remedy_visual_catalog 30+ 专属造型），回退旧分支
      const item = plan.item;
      const catalogSpec = resolveRemedyVisual(item);
      if (catalogSpec) {
        const scale = catalogSpec.scale;
        for (const part of catalogSpec.parts) {
          const mesh = buildCatalogPart(part);
          if (!mesh) continue;
          mesh.scale.setScalar(scale);
          g.add(mesh);
        }
      } else if (item.startsWith('鱼缸')) {
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.28), mat));
      } else if (item.includes('文昌塔')) {
        for (let i = 0; i < 4; i++) {
          const r = 0.16 - i * 0.035;
          const tier = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, 0.12, 8), mat);
          tier.position.y = -0.24 + i * 0.13;
          g.add(tier);
        }
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), mat);
        tip.position.y = 0.34;
        g.add(tip);
      } else if (item.includes('八卦镜')) {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.14, 8), mat);
        disc.rotation.y = Math.PI; // 镜面朝外
        g.add(disc);
      } else if (item.includes('葫芦')) {
        const lower = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mat);
        const upper = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mat);
        upper.position.y = 0.15;
        g.add(lower, upper);
      } else if (item.includes('钱')) {
        g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16), mat));
      } else if (item.includes('地毯')) {
        const rug = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), mat);
        rug.rotation.x = -Math.PI / 2;
        g.add(rug);
      } else if (item.includes('花瓶')) {
        g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 10), mat));
      } else if (item.includes('影壁')) {
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.06), mat));
      } else if (item.includes('牌位')) {
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.48, 0.06), mat));
      } else if (item.includes('树') || item.includes('盆栽')) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.22, 8), getRemedyItemMaterial('wood'));
        const foliage = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat);
        foliage.position.y = 0.24;
        g.add(trunk, foliage);
      } else if (item.includes('水晶')) {
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mat));
      } else {
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.16), mat));
      }
      g.position.copy(base.clone().setY(Math.max(0.1, yBase + 0.1)));
      // 量取几何包围盒底部：鱼缸/文昌塔等几何有下探（-0.15/-0.30），需与高度线顶点对齐
      g.updateWorldMatrix(true, true);
      remedyBottomY.set(plan.id, new THREE.Box3().setFromObject(g).min.y);
      g.traverse(node => {
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.renderOrder = FS_LAYER.FURNITURE;
          mesh.userData.plan = plan;
          remedyPickMeshes.push(mesh);
        }
      });
      remedyGroup.add(g);

      // purpose 色光环（落地）+ 名称标签
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.44, 32), getRingMaterial(semantic));
      halo.renderOrder = FS_LAYER.MARKER;
      halo.rotation.x = -Math.PI / 2;
      halo.position.copy(base.clone().setY(0.04));
      remedyGroup.add(halo);
      pulseRings.push(halo);
      pulseMats.add(halo.material as THREE.MeshBasicMaterial);

      const tagColor = `#${(FS_COLORS[semantic] as number).toString(16).padStart(6, '0')}`;
      const tag = makeTextSprite(`${item}·${plan.purpose}${plan.downgraded ? '(降级)' : ''}`, tagColor, 22, true);
      tag.position.copy(base.clone().setY(yBase + 0.75));
      remedyGroup.add(tag);
    }
    scene.add(remedyGroup);

    // ── 摆件摆放标识：朝向箭头 + 离地高度基准线（"具体怎么摆"）──
    // 朝向箭头依赖 facing 方位词（无则跳过）；高度线独立计算，顶点对齐摆件实际底部（包围盒）。
    // 真实数据 facing 多为自由文本（如"缸面朝屋内聚气"），不得因无方位词而连带抑制高度线
    for (const plan of placementPlans ?? []) {
      const base = toScene(plan.position.x, plan.position.y, 0.02);
      const guide = computePlacementGuide(plan.facing, plan.heightCm, cmToY);
      if (guide?.arrow) {
        const arrowLen = 1.2;
        const tip = new THREE.Vector3(
          base.x + guide.arrow.dx * arrowLen,
          base.y + 0.05,
          base.z + guide.arrow.dz * arrowLen,
        );
        const arrowGeo = new THREE.BufferGeometry().setFromPoints([base, tip]);
        const arrowLine = new THREE.Line(arrowGeo, new THREE.LineBasicMaterial({ color: 0xfcd34d }));
        arrowLine.renderOrder = 70;
        scene.add(arrowLine);
        const tipTag = makeTextSprite('朝向', '#fcd34d', 20);
        tipTag.position.copy(tip);
        tipTag.position.y += 0.25;
        scene.add(tipTag);
      }
      const hLen = plan.heightCm ? plan.heightCm * cmToY : 0;
      if (hLen > 0.02) {
        // 顶点=摆件实际底部（含几何下探），回退到 yBase 理论值
        const bottomY = remedyBottomY.get(plan.id) ?? base.y + hLen;
        const top = new THREE.Vector3(base.x, Math.max(bottomY, base.y + 0.05), base.z);
        const hGeo = new THREE.BufferGeometry().setFromPoints([base, top]);
        const hLine = new THREE.Line(hGeo, new THREE.LineBasicMaterial({ color: 0x67e8f9 }));
        hLine.renderOrder = 70;
        scene.add(hLine);
        const hTag = makeTextSprite(`离地 ${plan.heightCm}cm`, '#67e8f9', 20);
        hTag.position.copy(top);
        hTag.position.x += 0.3;
        scene.add(hTag);
      }
    }

    // 摆件点击拾取（小位移阈值区分旋转拖拽）
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downXY: [number, number] | null = null;
    const onPointerDown = (e: PointerEvent) => { downXY = [e.clientX, e.clientY]; };
    const onPointerUp = (e: PointerEvent) => {
      if (!downXY || Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > 5) { downXY = null; return; }
      downXY = null;
      if (remedyPickMeshes.length === 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(remedyPickMeshes, false);
      setSelectedPlan(hits.length > 0 ? (hits[0].object.userData.plan as PlacementPlan) : null);
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // 机位/墙体控制句柄（X-Ray 切换与预设机位不重建场景）
    viewCtlRef.current = { camera, controls, wallMeshes };

    // B2644：实机探针钩子（与阴宅 __yin3dDebug 同款诚实口径）——粒子轨迹/机位/规模计数，
    // 供 Playwright 周期性复检读取；生产环境同样挂载（只读快照，无性能影响）
    (window as unknown as { __yang3dDebug?: unknown }).__yang3dDebug = {
      trackCount: tracks.length,
      particleTotal: tracks.reduce((s, t) => s + t.offsets.length, 0),
      flowPathMax: flowPaths.length,
      wallMeshes: wallMeshes?.length ?? 0,
      hasCamera: !!camera,
      hasControls: !!controls,
      snapshot: () => ({
        trackCount: tracks.length,
        particleTotal: tracks.reduce((s, t) => s + t.offsets.length, 0),
        cameraPos: camera.position.toArray().map((v) => Math.round(v * 100) / 100),
        elapsed: Math.round(elapsed * 100) / 100,
      }),
    };

    // ── 动画循环（阶段2 W4：可见性感知——页面隐藏/组件离屏时挂起 rAF）──
    let rafId = 0;
    let elapsed = 0;
    let intersecting = true;
    // A1：流畅度修复——以真实帧间隔驱动（clamp 0.05s），消除掉帧时粒子“漂移速度不一致”
    const clock = new THREE.Clock();
    // A1：速度色带基色（慢=青蓝 → 快=金黄），每帧复用 Color 避免 GC 抖动
    const speedColorBase = new THREE.Color(0x14a0ff);
    const speedColorHot = new THREE.Color(0xffd250);
    const speedColorTmp = new THREE.Color();
    const animate = () => {
      if (!intersecting || document.hidden) { rafId = 0; return; } // 挂起：不再自续
      rafId = requestAnimationFrame(animate);
      elapsed += Math.min(0.05, clock.getDelta());
      controls.update();
      // 光圈脉动（scale 逐环 + 共享材质 opacity 呼吸）
      const pulse = 1 + Math.sin(elapsed * 2.4) * 0.25;
      for (const ring of pulseRings) {
        ring.scale.set(pulse, pulse, 1);
      }
      const breathe = 0.45 + Math.sin(elapsed * 2.4) * 0.25;
      for (const mat of pulseMats) {
        mat.opacity = breathe;
      }
      // 气流粒子推进（A1：qi 粒子启用 Simplex 湍流偏移 + 速度色带 + 拖尾；其余保持线性推进）
      for (const track of tracks) {
        const posAttr = track.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        const n = track.path.length;
        const isTurbulent = !!(track.phases && track.turbulence && track.trailAttr && track.trailHistory && track.trailCursor);
        const colAttr = isTurbulent ? (track.points.geometry.getAttribute('color') as THREE.BufferAttribute) : null;
        for (let i = 0; i < track.offsets.length; i++) {
          track.offsets[i] = (track.offsets[i] + track.speed) % 1;
          const t = track.offsets[i] * (n - 1);
          const idx = Math.min(n - 2, Math.floor(t));
          const frac = t - idx;
          const a = track.path[idx];
          const b = track.path[idx + 1];
          let px = a.x + (b.x - a.x) * frac;
          let py = a.y + (b.y - a.y) * frac;
          let pz = a.z + (b.z - a.z) * frac;
          if (isTurbulent) {
            // Simplex 噪声湍流偏移（相位错开 → 气流涡旋感；垂直分量减半防飘出墙顶）
            const ph = track.phases![i];
            const amp = track.turbulence!;
            const w = elapsed * 2.2 + ph * 7.0;
            const tt = t * 0.9 + elapsed * 1.6;
            px += simplex2(ph * 3.1 + tt, w) * amp;
            py += simplex2(ph * 5.3 + tt, w + 3.7) * amp;
            pz += simplex2(ph * 7.7 + tt, w + 7.1) * amp * 0.5;
            // 速度色带：慢=青蓝 → 快=金黄，叠加相位微闪
            const vNorm = Math.min(1, track.speed / 0.005);
            speedColorTmp.copy(speedColorBase).lerp(speedColorHot, vNorm);
            const mod = 0.75 + 0.25 * Math.sin(ph * 9.0 + elapsed * 3.0);
            colAttr!.setXYZ(i, speedColorTmp.r * mod, speedColorTmp.g * mod, speedColorTmp.b * mod);
            // 拖尾环形历史：写入当前点，游标前移
            const cur = track.trailCursor![i] % PARTICLE_TRAIL_LEN;
            const hi = (i * PARTICLE_TRAIL_LEN + cur) * 3;
            track.trailHistory![hi] = px;
            track.trailHistory![hi + 1] = py;
            track.trailHistory![hi + 2] = pz;
            track.trailCursor![i] = (cur + 1) % PARTICLE_TRAIL_LEN;
          }
          posAttr.setXYZ(i, px, py, pz);
        }
        posAttr.needsUpdate = true;
        if (colAttr) colAttr.needsUpdate = true;
        if (isTurbulent) {
          // 重建拖尾线段顶点：环形相邻历史点两两连段（每粒子 N-1 条线段 × 2 顶点）
          const attr = track.trailAttr!;
          const hist = track.trailHistory!;
          for (let pi = 0; pi < track.offsets.length; pi++) {
            const cur = track.trailCursor![pi] % PARTICLE_TRAIL_LEN; // 写入后的下一槽 = 最旧点
            let vi = pi * (PARTICLE_TRAIL_LEN - 1) * 2;
            for (let k = 0; k < PARTICLE_TRAIL_LEN - 1; k++) {
              const h0 = (pi * PARTICLE_TRAIL_LEN + (cur + k) % PARTICLE_TRAIL_LEN) * 3;
              const h1 = (pi * PARTICLE_TRAIL_LEN + (cur + k + 1) % PARTICLE_TRAIL_LEN) * 3;
              attr.setXYZ(vi, hist[h0], hist[h0 + 1], hist[h0 + 2]);
              attr.setXYZ(vi + 1, hist[h1], hist[h1 + 1], hist[h1 + 2]);
              vi += 2;
            }
          }
          attr.needsUpdate = true;
        }
      }
      // A2：水波前进（uTime 全局时钟，共享材质一次更新）
      for (const m of waterWaveMats) m.uniforms.uTime.value = elapsed * 0.8;
      renderer.render(scene, camera);
    };
    clock.getDelta(); // A1：丢弃首次 delta（场景构建耗时不计入粒子漂移）
    animate();

    // 可见性恢复：挂起期间 rafId=0，重新可见时重启循环
    const resumeAnim = () => { if (rafId === 0 && intersecting && !document.hidden) animate(); };
    const io = new IntersectionObserver(entries => {
      intersecting = entries[0]?.isIntersecting ?? true;
      resumeAnim();
    });
    io.observe(renderer.domElement);
    document.addEventListener('visibilitychange', resumeAnim);

    // ── 清理 ──
    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener('visibilitychange', resumeAnim);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      viewCtlRef.current = null;
      controls.dispose();
      disposeObject(scene);
      scene.clear();
      // 断开 animate 闭包持有的引用，避免卸载后滞留
      tracks.length = 0;
      pulseRings.length = 0;
      unitBox.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [floorPlan, qiFlowResult, markers, shaMarkers3D, cfdData, cfdMode, lightGrid, peopleData, liunianMarkers, roomLuck, energyMaps, placementPlans, furniture, width, height, textureMode]);

  // X-Ray 切换：仅换共享墙材质，不重建场景
  useEffect(() => {
    xrayRef.current = xray;
    const ctl = viewCtlRef.current;
    if (!ctl) return;
    const mat = getWallMaterial(xray);
    for (const mesh of ctl.wallMeshes) mesh.material = mat;
  }, [xray]);

  const setPreset = (preset: 'top' | 'side') => {
    const ctl = viewCtlRef.current;
    if (ctl) applyCameraPreset(ctl.camera, ctl.controls, preset, 9);
  };

  // P1-6 纹理模式切换：先释放旧模式共享材质，再重建场景（主 effect 依赖 textureMode）
  const changeTextureMode = (mode: string) => {
    if (mode === textureMode) return;
    setSceneTextureMode(mode);
    localStorage.setItem('house3d_texture', mode);
    setTextureMode(mode);
  };

  return (
    <div className="relative" style={{ width, height }}>
      <div ref={containerRef} className="w-full h-full rounded-lg overflow-hidden" />
      {/* B3.2：WebGL 不可用降级提示（3D 户型禁用，父级等轴测 2D 视图接管） */}
      {!isWebGLAvailable() && (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg"
          style={{ background: 'rgba(10,10,26,0.88)', color: '#fcd34d', fontSize: 11, zIndex: 20 }}>
          ⚠ 当前环境不支持 WebGL，3D 户型已禁用（请使用 2D/等轴测视图）
        </div>
      )}
      {/* 左上视图控制：俯视/平视机位 + 墙体 X-Ray */}
      <div className="absolute top-2 left-2 flex gap-1">
        <button
          onClick={() => setPreset('top')}
          className="px-2 py-0.5 text-[11px] rounded border border-cyan-500/30 bg-[#0a1628]/85 text-slate-300 hover:text-cyan-300 hover:border-cyan-400/50"
        >俯视</button>
        <button
          onClick={() => setPreset('side')}
          className="px-2 py-0.5 text-[11px] rounded border border-cyan-500/30 bg-[#0a1628]/85 text-slate-300 hover:text-cyan-300 hover:border-cyan-400/50"
        >平视</button>
        <button
          onClick={() => setXray(v => !v)}
          className={`px-2 py-0.5 text-[11px] rounded border bg-[#0a1628]/85 ${xray ? 'border-cyan-400/70 text-cyan-300' : 'border-cyan-500/30 text-slate-300 hover:text-cyan-300 hover:border-cyan-400/50'}`}
        >X-Ray</button>
      </div>
      {/* P1-6 材质贴图：程序化材质库（木纹/砖纹/大理石/石纹/瓦纹，localStorage 持久化） */}
      <div className="absolute top-8 left-2 flex flex-wrap gap-1 max-w-[220px]">
        {PROCEDURAL_TEXTURE_OPTIONS.map(o => (
          <button
            key={o.id}
            onClick={() => changeTextureMode(o.id)}
            title={`材质：${o.label}`}
            className={`px-1.5 py-0.5 text-[11px] rounded border bg-[#0a1628]/85 ${textureMode === o.id ? 'border-cyan-400/70 text-cyan-300' : 'border-cyan-500/30 text-slate-400 hover:text-cyan-300 hover:border-cyan-400/50'}`}
          >{o.label}</button>
        ))}
      </div>
      {/* 右上评分面板 */}
      <div className="absolute top-2 right-2 bg-[#0a1628]/85 border border-cyan-500/25 rounded-lg px-3 py-2 max-w-[240px] pointer-events-none">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[11px] text-slate-500">气场评分</span>
          <span className={`text-lg font-bold ${score == null ? 'text-slate-600' : score >= 70 ? 'text-emerald-400' : score >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
            {score == null ? '--' : Math.round(score)}
          </span>
          {score != null && <span className="text-[11px] text-slate-500">/100</span>}
        </div>
        {diagList.length > 0 && (
          <ul className="mt-1 space-y-0.5">
            {diagList.map((d, i) => (
              <li key={i} className="text-[11px] text-slate-400 leading-tight">· {d}</li>
            ))}
            {/* B4823：诊断只列前 4 条 —— 必须明说还有更多 */}
            {((diagnostics ?? qiFlowResult?.diagnostics ?? []) as unknown[]).length > 4 && (
              <li className="text-[11px] text-slate-600 italic" data-testid="house3d_diag_more">
                …另有 {((diagnostics ?? qiFlowResult?.diagnostics ?? []) as unknown[]).length - 4} 条
              </li>
            )}
          </ul>
        )}
      </div>
      {/* 左下操作提示 */}
      <div className="absolute bottom-2 left-2 text-[11px] text-slate-600 pointer-events-none">
        拖拽旋转 · 滚轮缩放 · 右键平移{(placementPlans?.length ?? 0) > 0 ? ' · 点击摆件看理由' : ''}
      </div>
      {/* 摆件理由卡（点击摆件网格体弹出）：buildPlacementGuideText 完整文案 + 依据 */}
      {selectedPlan && (
        <div className="absolute bottom-2 right-2 w-[260px] bg-[#0a1628]/92 border border-cyan-500/30 rounded-lg px-3 py-2 text-left">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-cyan-300">{selectedPlan.item}</span>
            <button onClick={() => setSelectedPlan(null)} className="text-slate-500 hover:text-slate-300 text-[10px] cursor-pointer">✕</button>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 leading-snug whitespace-pre-line">
            {buildPlacementGuideText(selectedPlan)}
          </div>
          <p className="text-[11px] text-slate-300 mt-1 leading-snug">{selectedPlan.reason}</p>
        </div>
      )}
    </div>
  );
}
