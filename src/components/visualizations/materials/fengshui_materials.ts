/**
 * fengshui_materials — 风水语义材质系统（W4b）
 *
 * 目标：
 * - 集中材质表：模块级共享实例（懒创建 + 语义 key 缓存），杜绝 House3DScene 逐对象 new
 * - 语义色板：吉位金、凶位红、煞紫、气青、脉琥珀、财位翡翠、文昌青蓝、桃花粉
 * - 家具按五行着色但降低饱和度与高度感（FURNITURE_HEIGHT_SCALE）
 * - 吉凶标记层永远在家具之上：FS_LAYER renderOrder 分层 + 标记材质 depthTest=false
 * - 俯视/平视双预设机位（applyCameraPreset）
 *
 * 共享材质带 userData.fsShared=true 标记，场景 dispose 时必须跳过（见 isSharedFsMaterial）。
 */
// @ts-ignore
import * as THREE from 'three';
import type { FurnitureKind } from '../../../engine/fengshui/yang/floorplan_models';
// P1-6 3D 纹理贴图：程序化材质库（木纹/砖纹/大理石/石纹/瓦纹，无外部资源）
import { createProceduralTexture } from './procedural_textures';

// ═══════════════════════════════════════
// 语义色板
// ═══════════════════════════════════════

export const FS_COLORS = {
  /** 吉位金 */
  auspicious: 0xfbbf24,
  /** 凶位红 */
  inauspicious: 0xef4444,
  /** 煞紫 */
  sha: 0xa855f7,
  /** 气青（粒子流） */
  qi: 0x22d3ee,
  /** 脉琥珀（流光/动线） */
  vein: 0xf59e0b,
  /** 财位翡翠 */
  wealth: 0x10b981,
  /** 文昌青蓝 */
  wenchang: 0x38bdf8,
  /** 桃花粉 */
  peach: 0xf472b6,
  /** 健康天医蓝 */
  health: 0x60a5fa,
} as const;

export type FsSemantic = keyof typeof FS_COLORS;

/** renderOrder 分层：吉凶标记(≥MARKER)永远压过家具/结构 */
export const FS_LAYER = {
  GROUND: 0,
  ROOM: 1,
  STRUCTURE: 2,
  FURNITURE: 3,
  HEAT: 4,
  QI: 8,
  MARKER: 10,
  LABEL: 20,
} as const;

// ═══════════════════════════════════════
// 五行低饱和家具色系（降饱和 + 降高度感）
// ═══════════════════════════════════════

/** 家具视觉高度整体缩放（"降低高度感"） */
export const FURNITURE_HEIGHT_SCALE = 0.85;

export type Wuxing = '金' | '木' | '水' | '火' | '土';

/** 五行低饱和色（深色场景下的哑光色） */
export const WUXING_SOFT_COLORS: Record<Wuxing, number> = {
  金: 0xb0a888, // 哑金
  木: 0x5f7a62, // 灰绿
  水: 0x5b7a99, // 灰蓝
  火: 0x9a5b52, // 砖红
  土: 0x8a7a5c, // 赭土
};

/** 家具种类 → 五行归属 */
export const FURNITURE_WUXING: Record<FurnitureKind, Wuxing> = {
  counter: '土',
  cashier_desk: '金',
  god_of_wealth: '金',
  mirror: '水',
  shelf: '木',
  aquarium: '水',
  bed: '木',
  sofa: '木',
  stove: '火',
  desk: '木',
  wardrobe: '木',
};

// ═══════════════════════════════════════
// 结构色（沿用深色科技风）
// ═══════════════════════════════════════

const FLOOR_COLOR = 0x0f1e35;
const WALL_COLOR = 0x1e293b;
const WALL_EMISSIVE = 0x334155;
const EDGE_COLOR = 0x38bdf8;
const DOOR_COLOR = 0xfbbf24;
const WINDOW_COLOR = 0x60a5fa;

// ═══════════════════════════════════════
// 共享材质缓存
// ═══════════════════════════════════════

const cache = new Map<string, THREE.Material>();

function acquire<T extends THREE.Material>(key: string, factory: () => T): T {
  let mat = cache.get(key) as T | undefined;
  if (!mat) {
    mat = factory();
    mat.userData.fsShared = true;
    cache.set(key, mat);
  }
  return mat;
}

/** 场景 dispose 时跳过共享材质（否则下个场景拿到已 dispose 的实例） */
export function isSharedFsMaterial(mat: THREE.Material | null | undefined): boolean {
  return Boolean(mat && (mat as any).userData?.fsShared);
}

/** 当前共享材质实例数（性能预算断言用） */
export function sharedFsMaterialCount(): number {
  return cache.size;
}

/** 全量释放（仅供热更/测试） */
export function disposeSharedFsMaterials(): void {
  for (const mat of cache.values()) {
    (mat as any).map?.dispose?.();
    mat.dispose();
  }
  cache.clear();
}

// ═══════════════════════════════════════
// 纹理贴图模式（P1-6：程序化材质库，localStorage 持久化）
// ═══════════════════════════════════════

/** 当前纹理模式（'none'=纯色科技风；wood/brick/marble/stone/tile 见 procedural_textures） */
let sceneTextureMode = 'none';

/** 当前纹理模式 id */
export function getSceneTextureMode(): string {
  return sceneTextureMode;
}

/** 切换纹理模式：先释放旧模式实例（含 map），新模式由后续 acquire 自然生成 */
export function setSceneTextureMode(mode: string): void {
  if (mode === sceneTextureMode) return;
  for (const [key, mat] of cache) {
    if (key.startsWith('tex:')) {
      (mat as any).map?.dispose?.();
      mat.dispose();
      cache.delete(key);
    }
  }
  sceneTextureMode = mode;
}

/** 结构材质缓存 key：纹理模式下加前缀隔离，切换模式自动换实例 */
function texKey(inner: string): string {
  return sceneTextureMode === 'none' ? inner : `tex:${sceneTextureMode}:${inner}`;
}

/** 附加程序化纹理（mode='none' 返回 null，保持纯色） */
function attachTexture(mode: string, mat: THREE.MeshStandardMaterial, repeatX = 1, repeatY = 1): void {
  if (mode === 'none') return;
  const map = createProceduralTexture(mode, repeatX, repeatY);
  if (map) {
    mat.map = map;
    mat.color.set(0xffffff); // 纹理本色优先（避免纯色乘算压暗）
  }
}

const hex = (c: number | string): string =>
  typeof c === 'number' ? c.toString(16).padStart(6, '0') : String(c);

// ═══════════════════════════════════════
// 结构材质
// ═══════════════════════════════════════

export function getFloorMaterial(): THREE.MeshStandardMaterial {
  const mode = sceneTextureMode;
  return acquire(texKey('floor'), () => {
    const mat = new THREE.MeshStandardMaterial({ color: FLOOR_COLOR, roughness: 0.9, metalness: 0.2 });
    attachTexture(mode, mat, 6, 6); // P1-6：大平面纹理 repeat 6×6
    return mat;
  });
}

/** 墙体：normal=实体半透明 / xray=透视线框感（半透明度更低、不写深度） */
export function getWallMaterial(xray = false): THREE.MeshStandardMaterial {
  const mode = sceneTextureMode;
  return xray
    ? acquire(texKey('wall:xray'), () =>
        new THREE.MeshStandardMaterial({
          color: WALL_COLOR, emissive: WALL_EMISSIVE, emissiveIntensity: 0.55,
          roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.22, depthWrite: false,
        }))
    : acquire(texKey('wall'), () => {
        const mat = new THREE.MeshStandardMaterial({
          color: WALL_COLOR, emissive: WALL_EMISSIVE, emissiveIntensity: 0.4,
          roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.88,
        });
        attachTexture(mode, mat, 2, 2); // P1-6：墙体贴图 repeat 2×2
        return mat;
      });
}

export function getEdgeMaterial(): THREE.LineBasicMaterial {
  return acquire('edge', () =>
    new THREE.LineBasicMaterial({ color: EDGE_COLOR, transparent: true, opacity: 0.55 }));
}

export function getDoorMaterial(isMain: boolean): THREE.MeshStandardMaterial {
  return acquire(`door:${isMain ? 'main' : 'sub'}`, () =>
    new THREE.MeshStandardMaterial({
      color: DOOR_COLOR, emissive: DOOR_COLOR,
      emissiveIntensity: isMain ? 0.9 : 0.45,
      transparent: true, opacity: 0.75, side: THREE.DoubleSide,
    }));
}

export function getWindowMaterial(): THREE.MeshStandardMaterial {
  return acquire('window', () =>
    new THREE.MeshStandardMaterial({
      color: WINDOW_COLOR, emissive: WINDOW_COLOR, emissiveIntensity: 0.3,
      transparent: true, opacity: 0.35, side: THREE.DoubleSide,
    }));
}

/** 房间色块（按吉凶/类型色缓存，色带只有 5+N 档不会膨胀） */
export function getRoomPlateMaterial(color: string, hasLuck: boolean): THREE.MeshStandardMaterial {
  return acquire(`room:${color}:${hasLuck ? 1 : 0}`, () => {
    const c = new THREE.Color(color);
    return new THREE.MeshStandardMaterial({
      color: c, transparent: true, opacity: hasLuck ? 0.22 : 0.14, roughness: 0.8,
      emissive: c, emissiveIntensity: 0.15, depthWrite: false,
    });
  });
}

// ═══════════════════════════════════════
// 家具材质（五行低饱和）
// ═══════════════════════════════════════

export function getFurnitureMaterial(kind: FurnitureKind): THREE.MeshStandardMaterial {
  const wx = FURNITURE_WUXING[kind] ?? '木';
  const translucent = kind === 'aquarium' || kind === 'mirror';
  // 半透明类（鱼缸/镜子）单独缓存，其余按五行五份共享
  const key = translucent ? `furniture:${kind}` : `furniture:wx:${wx}`;
  const mode = sceneTextureMode;
  return acquire(texKey(key), () => {
    const mat = new THREE.MeshStandardMaterial({
      color: WUXING_SOFT_COLORS[wx], roughness: 0.65, metalness: wx === '金' ? 0.45 : 0.2,
      transparent: translucent,
      opacity: kind === 'aquarium' ? 0.55 : kind === 'mirror' ? 0.75 : 1,
    });
    // P1-6：实体家具贴纹理（鱼缸/镜子半透明类保持纯色语义材质）
    if (!translucent) attachTexture(mode, mat, 1, 1);
    return mat;
  });
}

// ═══════════════════════════════════════
// 摆件（remedy_placement_engine PlacementPlan）视觉材质
// ═══════════════════════════════════════

/** 摆件 purpose → 语义色（光环/标签用） */
export const PURPOSE_SEMANTIC: Record<string, FsSemantic> = {
  催财: 'wealth',
  挡煞: 'sha',
  催文昌: 'wenchang',
  催桃花: 'peach',
  催丁: 'health',
  催官: 'auspicious',
  化五黄: 'inauspicious',
  镇宅: 'vein',
  其他: 'qi',
};

export type RemedyVisualKind =
  | 'glass-blue'   // 鱼缸/清水花瓶/水影壁
  | 'bronze'       // 六帝铜钱/铜葫芦/铜制貔貅/文昌塔
  | 'wood'         // 祖先牌位/招财树
  | 'crystal'      // 黄水晶球
  | 'mirror'       // 八卦镜
  | 'red-cloth'    // 红色地毯
  | 'pink-plant';  // 桃花盆栽

export function getRemedyItemMaterial(kind: RemedyVisualKind): THREE.MeshStandardMaterial {
  const conf: Record<RemedyVisualKind, THREE.MeshStandardMaterialParameters> = {
    'glass-blue': { color: 0x38bdf8, transparent: true, opacity: 0.5, roughness: 0.15, metalness: 0.1 },
    bronze: { color: 0xb08d57, roughness: 0.35, metalness: 0.8, emissive: 0x3d2f14, emissiveIntensity: 0.35 },
    wood: { color: 0x8a6844, roughness: 0.75, metalness: 0.05 },
    crystal: { color: 0xfde047, transparent: true, opacity: 0.85, roughness: 0.1, metalness: 0.3, emissive: 0xca8a04, emissiveIntensity: 0.4 },
    mirror: { color: 0xcbd5e1, roughness: 0.05, metalness: 0.95 },
    'red-cloth': { color: 0xb91c1c, roughness: 0.9, metalness: 0 },
    'pink-plant': { color: 0xf472b6, roughness: 0.7, metalness: 0, emissive: 0x9d2f5e, emissiveIntensity: 0.25 },
  };
  return acquire(`remedy:${kind}`, () => new THREE.MeshStandardMaterial(conf[kind]));
}

// ═══════════════════════════════════════
// 吉凶标记材质（AdditiveBlending + depthTest=false：永远压过家具）
// ═══════════════════════════════════════

/** 光柱（吉位金/财翡翠/文昌青蓝/桃花粉…） */
export function getBeamMaterial(semantic: FsSemantic): THREE.MeshBasicMaterial {
  return acquire(`beam:${semantic}`, () =>
    new THREE.MeshBasicMaterial({
      color: FS_COLORS[semantic], transparent: true, opacity: 0.32,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    }));
}

/** 光圈/警示环（脉动动画只改 mesh.scale 与 opacity 由调用方复制材质？——不：环体共享，脉动改 scale；opacity 脉动经 uniform 化简为固定值+scale 呼吸） */
export function getRingMaterial(semantic: FsSemantic): THREE.MeshBasicMaterial {
  return acquire(`ring:${semantic}`, () =>
    new THREE.MeshBasicMaterial({
      color: FS_COLORS[semantic], transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    }));
}

/** 任意色环（外煞 vizConfig 自定义色），按色值缓存 */
export function getRingMaterialByColor(color: number | string): THREE.MeshBasicMaterial {
  return acquire(`ring:#${hex(color)}`, () =>
    new THREE.MeshBasicMaterial({
      color: color as any, transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    }));
}

/** 流年星曜光柱（按色值 + 警示档缓存） */
export function getPillarMaterialByColor(color: number | string, warning: boolean): THREE.MeshBasicMaterial {
  return acquire(`pillar:#${hex(color)}:${warning ? 1 : 0}`, () =>
    new THREE.MeshBasicMaterial({
      color: color as any, transparent: true, opacity: warning ? 0.4 : 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    }));
}

// ═══════════════════════════════════════
// 气流/动线/热力材质
// ═══════════════════════════════════════

/** 粒子流：qi 主/支脉白色基底（A4：不干扰顶点色青蓝→金黄速度渐变）/ 人气琥珀 */
export function getParticleMaterial(kind: 'qi-main' | 'qi-branch' | 'people-main' | 'people-branch'): THREE.PointsMaterial {
  const conf = {
    'qi-main': { color: 0xffffff, size: 0.16, opacity: 0.9 },
    'qi-branch': { color: 0xffffff, size: 0.11, opacity: 0.85 },
    'people-main': { color: FS_COLORS.vein, size: 0.15, opacity: 0.9 },
    'people-branch': { color: FS_COLORS.vein, size: 0.11, opacity: 0.9 },
  }[kind];
  return acquire(`particle:${kind}`, () =>
    new THREE.PointsMaterial({
      color: conf.color, size: conf.size, transparent: true, opacity: conf.opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
      // A1：启用顶点色（气流粒子按速度映射色带）与透视尺寸衰减
      vertexColors: true, sizeAttenuation: true,
    }));
}

/** 虚线底线：气流路径/顾客动线（A4：高饱和青→金） */
export function getDashLineMaterial(kind: 'qi-main' | 'qi-branch' | 'people'): THREE.LineDashedMaterial {
  const conf = {
    'qi-main': { color: 0x22d3ee, dashSize: 0.2, gapSize: 0.15, opacity: 0.55 },
    'qi-branch': { color: 0xfbbf24, dashSize: 0.2, gapSize: 0.15, opacity: 0.5 },
    people: { color: 0xb45309, dashSize: 0.18, gapSize: 0.12, opacity: 0.5 },
  }[kind];
  return acquire(`dash:${kind}`, () =>
    new THREE.LineDashedMaterial({
      color: conf.color, dashSize: conf.dashSize, gapSize: conf.gapSize,
      transparent: true, opacity: conf.opacity,
    }));
}

/** 粒子拖尾光带（A1：AdditiveBlending 半透明，随粒子历史点重建；A4：青→金高饱和） */
export function getTrailMaterial(kind: 'qi-main' | 'qi-branch'): THREE.LineBasicMaterial {
  const color = kind === 'qi-main' ? 0x22d3ee : 0xfbbf24;
  return acquire(`trail:${kind}`, () =>
    new THREE.LineBasicMaterial({
      color, transparent: true, opacity: 0.4,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
}

/** 热力贴地平面（顶点着色共享，按透明度档位缓存） */
export function getHeatPlaneMaterial(opacity: number): THREE.MeshBasicMaterial {
  return acquire(`heat:${opacity}`, () =>
    new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity,
      depthWrite: false, side: THREE.DoubleSide,
    }));
}

/**
 * 水景水面（A2）：单 PlaneGeometry 顶点着色器叠加 2 个正弦行进波，半透明蓝青渐变。
 * - 波1：沿 X 单向推进；波2：对角行进（涡旋叠加感）
 * - 波峰高光白线 + 流向微光；GLSL1 语法 WebGL1/2 均兼容（R-A2：无需降级分支）
 * - 共享材质：多水景共用同一 uTime（全局时钟一致）
 */
export function getWaterMaterial(): THREE.ShaderMaterial {
  return acquire('water:wave', () =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float w1 = sin(pos.x * 4.0 + uTime * 1.6) * 0.05;
          float w2 = sin(pos.x * 2.5 + pos.y * 2.5 + uTime * 2.2) * 0.04;
          pos.z += w1 + w2;
          vWave = w1 + w2;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vec3 deep = vec3(0.02, 0.10, 0.30);
          vec3 cyan = vec3(0.06, 0.66, 0.88);
          vec3 col = mix(deep, cyan, vUv.y * 0.6 + 0.35);
          float ridge = smoothstep(0.03, 0.08, vWave);
          col += vec3(0.75, 0.92, 1.0) * ridge * 0.6;
          col += vec3(0.10, 0.32, 0.42) * (0.5 + 0.5 * sin(vUv.x * 22.0 - uTime * 1.3));
          gl_FragColor = vec4(col, 0.55);
        }
      `,
    }));
}

// ═══════════════════════════════════════
// 机位预设（俯视 / 平视）
// ═══════════════════════════════════════

export type CameraPreset = 'top' | 'side';

/**
 * 应用预设机位。radius 为场景外接半径（场景单位）。
 * top：近正上方俯视（保留微小偏移避免 OrbitControls 万向锁）
 * side：45° 平视环绕位
 */
export function applyCameraPreset(
  camera: THREE.PerspectiveCamera,
  controls: { target: THREE.Vector3; update: () => void },
  preset: CameraPreset,
  radius = 10,
): void {
  if (preset === 'top') {
    camera.position.set(0.01, radius * 2.1, 0.01);
  } else {
    camera.position.set(radius * 0.9, radius * 1.05, radius * 1.05);
  }
  controls.target.set(0, 0, 0);
  controls.update();
}
