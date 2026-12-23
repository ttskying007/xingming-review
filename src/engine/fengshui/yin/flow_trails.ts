/**
 * B4337 —— **nullschool 式流动尾迹**（纯数学层，不依赖 three，便于锁与单测）。
 *
 * 用户反馈：「风场粒子没有方向性、流动性；箭头不好看；叠加物太多，完全看不到卫星贴图材质」。
 * 参考 <https://earth.nullschool.net>：粒子沿矢量场**对流**，画成**短尾迹**（当前点 ← 上一点），
 * 低透明度叠加、按速度着色 —— 底图始终可见，方向与流速靠"运动 + 尾迹"表达，而不是静态几何。
 *
 * 本模块只做状态推进：
 *  - `createFlowTrails` 初始化位置（等距抖动，避免整齐排布）；
 *  - `stepFlowTrails` 按 `dirAt(cell)` × 局部速度推进，年龄到/出界即**回到上风边界重生**；
 *  - 每次都把"上一位置 ← 当前位置"留给渲染层，组成线段（尾迹）。
 */
export interface FlowTrailState {
  /** 当前格坐标（列/行，可为小数，便于平滑） */
  xs: Float32Array;
  ys: Float32Array;
  /** 上一帧位置（尾迹起点） */
  px: Float32Array;
  py: Float32Array;
  /** 年龄（秒） */
  age: Float32Array;
  /** 每次推进的"格/秒"基准（实际 = 基准 × 局部速度倍率） */
  speedCellsPerSec: number;
  maxAgeSec: number;
}

export interface StepOptions {
  dtSec: number;
  width: number;
  height: number;
  /** 该格的方向（单位向量，格坐标：x=列向、y=行向）；返回 null 表示该格无流向 ⇒ 重生 */
  dirAt: (c: number, r: number) => { x: number; y: number } | null;
  /** 该格的相对速度倍率（1 = 基准），缺省 1 */
  speedAt?: (c: number, r: number) => number;
  /** 重生位置（上风/上游边界），缺省随机边界 */
  respawnAt?: (i: number) => [number, number];
  /** 伪随机（默认 Math.random，测试可注入） */
  rand?: () => number;
}

/**
 * B4364 —— **尾迹密度/寿命的跨度补偿**（纯函数，便于单测）。
 *
 * 由来（用户反馈）：20km 视野下尾迹太稀。根因是粒子数按**格子数**给（`w*h*0.02`），
 * 而 2km 与 20km 的 DEM 都是 176–198 格 ⇒ 粒子数几乎不变，但每格米数差 10 倍 ⇒ 世界空间密度骤降。
 *
 * 口径：以 **2km** 为基准线性补偿（上限 2.5×）；寿命以 4km 为基准（上限 1.6×）。
 * **小跨度不许放大**（≤2km ⇒ 1.0，避免局部视图过密）；超大跨度由调用方再封顶粒子总数。
 */
export function flowTrailScale(bbox: [number, number, number, number]): { spanKm: number; densityMul: number; lifeMul: number } {
  const [w0, s0, e0, n0] = bbox;
  const midLat = (s0 + n0) / 2;
  const mPerDegLat = 110_540;
  const mPerDegLng = 111_320 * Math.cos((midLat * Math.PI) / 180);
  const wm = Math.abs(e0 - w0) * mPerDegLng;
  const hm = Math.abs(n0 - s0) * mPerDegLat;
  const spanKm = Math.max(wm, hm) / 1000;
  const densityMul = Math.max(1, Math.min(2.5, spanKm / 2));
  const lifeMul = Math.max(1, Math.min(1.6, spanKm / 4));
  return { spanKm, densityMul, lifeMul };
}

/**
 * B4372 —— **形家要素 → 3D 圆环规格**（纯函数，便于单测；不依赖 three/DOM）。
 *
 * 输入 `details.xingjiaElements`（`geometry{lat,lng,radiusKm}`）与 DEM bbox / 场景宽度，
 * 输出每个要素的 `{lat, lng, radiusScene, opacity}`。半径按"米 → 场景单位"换算，
 * 并夹在 `[3, terrainWidth*0.25]`（太小看不见、太大盖住整片地形）。
 */
export function xingjiaRingSpecs(
  elements: Array<{ geometry?: { lat: number; lng: number; radiusKm?: number }; score?: number }> | undefined,
  bbox: [number, number, number, number],
  terrainWidth: number,
): Array<{ lat: number; lng: number; radiusScene: number; opacity: number }> {
  const out: Array<{ lat: number; lng: number; radiusScene: number; opacity: number }> = [];
  const [w0, , e0] = bbox;
  for (const el of elements ?? []) {
    const g = el?.geometry;
    if (!g || !Number.isFinite(g.lat) || !Number.isFinite(g.lng)) continue;
    const metersPerDegLng = 111_320 * Math.cos((g.lat * Math.PI) / 180);
    const bboxMetersX = Math.max(1, Math.abs(e0 - w0) * metersPerDegLng);
    const scenePerMeter = terrainWidth / bboxMetersX;
    const radiusKm = Number(g.radiusKm);
    const rMeters = Number.isFinite(radiusKm) && radiusKm > 0 ? radiusKm * 1000 : 300;
    const radiusScene = Math.max(3, Math.min(terrainWidth * 0.25, rMeters * scenePerMeter));
    const score = Number(el?.score);
    const opacity = 0.35 + 0.5 * Math.max(0, Math.min(1, (Number.isFinite(score) ? score : 60) / 100));
    out.push({ lat: g.lat, lng: g.lng, radiusScene, opacity });
  }
  return out;
}

export function createFlowTrails(opts: {
  count: number;
  width: number;
  height: number;
  speedCellsPerSec?: number;
  maxAgeSec?: number;
  rand?: () => number;
}): FlowTrailState {
  const n = Math.max(1, Math.floor(opts.count));
  const rand = opts.rand ?? Math.random;
  const xs = new Float32Array(n), ys = new Float32Array(n);
  const px = new Float32Array(n), py = new Float32Array(n);
  const age = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = rand() * (opts.width - 1);
    ys[i] = rand() * (opts.height - 1);
    px[i] = xs[i];
    py[i] = ys[i];
    age[i] = rand() * (opts.maxAgeSec ?? 2.2);   // 错峰重生，避免"整屏同步闪烁"
  }
  return {
    xs, ys, px, py, age,
    speedCellsPerSec: opts.speedCellsPerSec ?? 6,
    maxAgeSec: opts.maxAgeSec ?? 2.2,
  };
}

/**
 * 推进一帧。
 * @returns 本帧重生粒子数（可自证"粒子确实在流动，且会被回收"）
 */
export function stepFlowTrails(state: FlowTrailState, o: StepOptions): number {
  const { dtSec, width, height, dirAt, speedAt, respawnAt } = o;
  const rand = o.rand ?? Math.random;
  const n = state.xs.length;
  const base = state.speedCellsPerSec * Math.max(0, dtSec);
  let respawned = 0;
  for (let i = 0; i < n; i++) {
    const cx = state.xs[i], cy = state.ys[i];
    state.px[i] = cx;
    state.py[i] = cy;
    const dir = dirAt(Math.round(cx), Math.round(cy));
    const speedMul = speedAt ? speedAt(Math.round(cx), Math.round(cy)) : 1;
    const alive = dir && Number.isFinite(speedMul) && speedMul > 0;
    const nx = alive ? cx + dir!.x * base * speedMul : cx;
    const ny = alive ? cy + dir!.y * base * speedMul : cy;
    const out = nx < 0 || ny < 0 || nx > width - 1 || ny > height - 1;
    state.age[i] += dtSec;
    if (!alive || out || state.age[i] > state.maxAgeSec) {
      const p = respawnAt ? respawnAt(i) : [rand() * (width - 1), rand() * (height - 1)];
      state.xs[i] = p[0]; state.ys[i] = p[1];
      state.px[i] = p[0]; state.py[i] = p[1];
      state.age[i] = 0;
      respawned += 1;
      continue;
    }
    state.xs[i] = nx;
    state.ys[i] = ny;
  }
  return respawned;
}
