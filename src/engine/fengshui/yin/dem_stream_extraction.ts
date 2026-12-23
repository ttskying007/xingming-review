/**
 * B1343：DEM 水文提取水系（数字水文学标准流水线）——OSM 缺数据区域的结构性兜底。
 *
 * 用户裁定（2026 反馈）：「依赖外部 OSM 在很多山区会失败，正确做法是直接从已有 DEM
 * 高度图中提取水系」。本模块实现标准四步流水线（顺序不可颠倒）：
 *   ① 填洼（Priority-Flood / Wang & Liu 2006，含 epsilon 平地增量）——保证每滴水可达边界；
 *   ② D8 流向（O'Callaghan & Mark 1984，对角距离 √2 修正）；
 *   ③ 汇流累积（按填洼高程降序拓扑累加）；
 *   ④ 阈值提取 + 矢量化（源头/交汇点起算的分段追踪 → 折线段）。
 *
 * 纯 TS 无 THREE 依赖（jsdom 可测）；确定性输出（同 DEM 同参数 → 同水系）。
 * 验证标准：填洼后无封闭洼地（流向必达边界/出口）；累积量对数拉伸勾勒河道网络；
 * 矢量线与真实山谷走向一致（合成漏斗 DEM 单测锁）。
 */
import type { DEMGrid } from './terrain';
import { perfTrace, perfSpan } from '../../../utils/perf_trace';

export interface DEMStreamLine {
  /** 顺序点（上游 → 下游），经纬度 + 高程（米） */
  points: { lat: number; lng: number; elev: number }[];
  /** 线出口格汇流累积量（量级≈上游格数，供宽度/分级） */
  accumulation: number;
}

export interface DEMStreamExtractionResult {
  lines: DEMStreamLine[];
  /** 实际使用的累积量阈值 */
  threshold: number;
  width: number;
  height: number;
  /** 填洼后高程（调试/复用） */
  filled: Float32Array;
  /** 汇流累积量（调试/复用） */
  accumulation: Float32Array;
  /** D8 下游索引（-1=出界/出口；调试/复用） */
  downstream: Int32Array;
}

/** D8 邻域偏移：E SE S SW W NW N NE（编码 1..8 惯例序） */
const D8_DC = [1, 1, 0, -1, -1, -1, 0, 1];
const D8_DR = [0, 1, 1, 1, 0, -1, -1, -1];
const D8_DIST = [1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2];

/**
 * ① 填洼：Priority-Flood（Wang & Liu 简化：出界种子 + epsilon 增量）。
 * 边界格为种子，优先队列（按高程）向外洪泛；格高程低于已访问水面线则抬升至
 * 水面线 + EPS，保证 D8 处处有下坡、无封闭洼地。平地经 epsilon 产生唯一流向。
 */
function fillPits(elev: Float32Array, width: number, height: number): Float32Array {
  const filled = new Float32Array(elev); // 拷贝
  const EPS = 1e-4;
  const closed = new Uint8Array(width * height);
  // 简易二叉堆（key=高程，value=格索引）；格数受控（≤500×500 上限由调用方保证）
  const heapKey: number[] = [];
  const heapVal: number[] = [];
  const push = (k: number, v: number) => {
    heapKey.push(k); heapVal.push(v);
    let i = heapKey.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapKey[p] <= heapKey[i]) break;
      [heapKey[p], heapKey[i]] = [heapKey[i], heapKey[p]];
      [heapVal[p], heapVal[i]] = [heapVal[i], heapVal[p]];
      i = p;
    }
  };
  const pop = (): { k: number; v: number } | null => {
    if (heapKey.length === 0) return null;
    const k = heapKey[0], v = heapVal[0];
    const lk = heapKey.pop()!, lv = heapVal.pop()!;
    if (heapKey.length > 0) {
      heapKey[0] = lk; heapVal[0] = lv;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heapKey.length && heapKey[l] < heapKey[m]) m = l;
        if (r < heapKey.length && heapKey[r] < heapKey[m]) m = r;
        if (m === i) break;
        [heapKey[m], heapKey[i]] = [heapKey[i], heapKey[m]];
        [heapVal[m], heapVal[i]] = [heapVal[i], heapVal[m]];
        i = m;
      }
    }
    return { k, v };
  };

  // 种子：全部边界格
  for (let c = 0; c < width; c++) {
    push(filled[c], c);
    push(filled[(height - 1) * width + c], (height - 1) * width + c);
    closed[c] = 1; closed[(height - 1) * width + c] = 1;
  }
  for (let r = 1; r < height - 1; r++) {
    push(filled[r * width], r * width);
    push(filled[r * width + width - 1], r * width + width - 1);
    closed[r * width] = 1; closed[r * width + width - 1] = 1;
  }
  while (heapKey.length > 0) {
    const cur = pop();
    if (!cur) break;
    const ci = cur.v;
    const cr = Math.floor(ci / width);
    const cc = ci % width;
    for (let d = 0; d < 8; d++) {
      const nr = cr + D8_DR[d];
      const nc = cc + D8_DC[d];
      if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
      const ni = nr * width + nc;
      if (closed[ni]) continue;
      closed[ni] = 1;
      if (filled[ni] <= cur.k) filled[ni] = cur.k + EPS; // 洼地/平地抬升
      push(filled[ni], ni);
    }
  }
  return filled;
}

/** ② D8 流向：最陡下降（落差/距离，对角 √2 修正）；返回下游格索引（-1=无下坡，理论上填洼后仅理论边界）。 */
function computeD8(filled: Float32Array, width: number, height: number): Int32Array {
  const downstream = new Int32Array(width * height).fill(-1);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const i = r * width + c;
      const e0 = filled[i];
      let bestSlope = 0;
      let bestIdx = -1;
      for (let d = 0; d < 8; d++) {
        const nr = r + D8_DR[d];
        const nc = c + D8_DC[d];
        if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
        const ni = nr * width + nc;
        const slope = (e0 - filled[ni]) / D8_DIST[d];
        if (slope > bestSlope) { bestSlope = slope; bestIdx = ni; }
      }
      downstream[i] = bestIdx; // 填洼+epsilon 保证内部格必有下坡；无则 -1（出口）
    }
  }
  return downstream;
}

/** ③ 汇流累积：按填洼高程降序处理（上游先于下游），acc[down] += acc[cur]；初始 1。 */
function computeAccumulation(
  filled: Float32Array, downstream: Int32Array, width: number, height: number,
): Float32Array {
  const n = width * height;
  const acc = new Float32Array(n).fill(1);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => filled[b] - filled[a]);
  for (const i of order) {
    const dn = downstream[i];
    if (dn >= 0 && dn !== i) acc[dn] += acc[i];
  }
  return acc;
}

/**
 * ④ 阈值提取 + 矢量化：
 * - 流格 = acc ≥ threshold；
 * - 段起点 = 源头（无上游流格）∪ 交汇点（上游流格 ≥2）；
 * - 每段沿 D8 顺流追踪至下一交汇点/出口（交汇点本身入段尾，由下一段接续）；
 * - 结果：无重复覆盖的网络分段折线（交汇点共享）。
 */
function vectorizeStreams(
  filled: Float32Array, acc: Float32Array, downstream: Int32Array,
  width: number, height: number, threshold: number, dem: DEMGrid,
): DEMStreamLine[] {
  const n = width * height;
  const isStream = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (acc[i] >= threshold) isStream[i] = 1;

  // 上游流格计数
  const upstreamCount = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    if (!isStream[i]) continue;
    const dn = downstream[i];
    if (dn >= 0 && isStream[dn]) upstreamCount[dn]++;
  }

  const cellToLatLng = (i: number): { lat: number; lng: number; elev: number } => {
    const r = Math.floor(i / width);
    const c = i % width;
    return {
      lng: dem.bbox[0] + ((c + 0.5) / width) * (dem.bbox[2] - dem.bbox[0]),
      lat: dem.bbox[3] - ((r + 0.5) / height) * (dem.bbox[3] - dem.bbox[1]),
      elev: filled[i],
    };
  };

  const lines: DEMStreamLine[] = [];
  const visitedAsStart = new Uint8Array(n);
  const starts: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!isStream[i]) continue;
    if (upstreamCount[i] === 0 || upstreamCount[i] >= 2) starts.push(i);
  }
  // 源头优先（高累积优先做主干，保证主干完整）
  starts.sort((a, b) => acc[b] - acc[a]);

  for (const start of starts) {
    if (visitedAsStart[start]) continue;
    visitedAsStart[start] = 1;
    const pts: DEMStreamLine['points'] = [cellToLatLng(start)];
    let cur = start;
    for (;;) {
      const dn = downstream[cur];
      if (dn < 0 || !isStream[dn]) break;           // 出口/断流 → 段终
      if (dn !== start && visitedAsStart[dn] && upstreamCount[dn] >= 2) {
        pts.push(cellToLatLng(dn));                  // 交汇点：入段尾，由其自己的段接续
        break;
      }
      pts.push(cellToLatLng(dn));
      cur = dn;
      if (pts.length > width * height) break;        // 理论不可达，防御环
    }
    if (pts.length >= 2) lines.push({ points: pts, accumulation: acc[start] });
  }
  // 孤环防御：全被 visited 但未产出段的流格（理论上填洼后无环；保险兜底跳过）
  return lines;
}

/**
 * B1346：提取结果 → GeoJSON FeatureCollection（LineString，坐标 [lng, lat]，
 * 属性：accumulation/pointCount/elevStart/elevEnd）。供外部 GIS 验证（QGIS 等）。
 */
export function streamsToGeoJSON(result: DEMStreamExtractionResult): string {
  const features = result.lines.map((line) => ({
    type: 'Feature' as const,
    geometry: {
      type: 'LineString' as const,
      coordinates: line.points.map((p) => [
        Number(p.lng.toFixed(7)),
        Number(p.lat.toFixed(7)),
        Number(p.elev.toFixed(2)),
      ]),
    },
    properties: {
      accumulation: Math.round(line.accumulation),
      pointCount: line.points.length,
      threshold: result.threshold,
    },
  }));
  return JSON.stringify({
    type: 'FeatureCollection',
    generator: 'xmsy-dem-stream-extraction',
    crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } },
    features,
  });
}

/**
 * B1346：DEM 水系提取缓存（同一 DEM 重复提取免重算；引擎重建链高频触发）。
 * 键 = 宽高 + bbox + 数据校验和（简单加权和，确定性）；单槽缓存（近期一次）。
 * B1353：同步路径计算后 fire-and-forget 持久化到 IndexedDB（跨会话）；
 *   异步入口 extractDEMStreamsCachedAsync 支持 memory → IDB → compute 三级。
 */
let demStreamCache: { key: string; result: DEMStreamExtractionResult } | null = null;

export function demStreamCacheKey(dem: DEMGrid): string {
  let sum = 0;
  const stride = Math.max(1, Math.floor(dem.data.length / 4096));
  for (let i = 0; i < dem.data.length; i += stride) sum = (sum * 31 + Math.round(dem.data[i] * 100)) | 0;
  return `${dem.width}x${dem.height}@${dem.bbox.map((v) => v.toFixed(6)).join(',')}#${sum}`;
}

// ---------- B1353：IndexedDB 跨会话持久层（静默降级：无 indexedDB/异常 = 无持久化） ----------
const DEM_STREAM_IDB_NAME = 'xmsy-dem-stream-cache';
const DEM_STREAM_IDB_STORE = 'streams';

function openStreamIDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DEM_STREAM_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DEM_STREAM_IDB_STORE)) db.createObjectStore(DEM_STREAM_IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** B1353：从 IndexedDB 读缓存结果（未命中/不可用返回 null，永不 throw）。 */
export async function loadDEMStreamsFromIDB(key: string): Promise<DEMStreamExtractionResult | null> {
  const db = await openStreamIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DEM_STREAM_IDB_STORE, 'readonly');
      const req = tx.objectStore(DEM_STREAM_IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as DEMStreamExtractionResult) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** B1353：写 IndexedDB（fire-and-forget；失败静默，不影响同步路径）。 */
export function saveDEMStreamsToIDB(key: string, result: DEMStreamExtractionResult): Promise<void> {
  return new Promise((resolve) => {
    void (async () => {
      const db = await openStreamIDB();
      if (!db) return resolve();
      try {
        const tx = db.transaction(DEM_STREAM_IDB_STORE, 'readwrite');
        tx.objectStore(DEM_STREAM_IDB_STORE).put(result, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    })();
  });
}

/**
 * B3844：**同一份 DEM 被算了两次**（实测 `probe_b3637` 时间线）：
 * ```
 * 17938ms [DEMStreams] 同步计算（主线程阻塞） 68ms → 53 条
 * 17938ms [DEMStreams] async 计算 113ms 176×176 → 53 条   ← 同一网格、同一 key
 * ```
 * 原因：组件 `useEffect` 先发起 async 预热，而 async 入口**只在最开头**查内存单槽；
 * 它 `await loadDEMStreamsFromIDB()` 期间，引擎同步路径已经把结果算好并写进单槽，
 * async 醒来后**不复查**，于是把同一份网格再算一遍（多 78–113ms 计算 + 一次 IDB 写）。
 *
 * 处置两条：
 *   ① `await` 之后**复查内存单槽**（同步路径已算 ⇒ 直接命中，日志写 `命中内存（并发路径已算）`）；
 *   ② async 入口加 **single-flight**：同 key 的并发调用共享同一个 Promise（组件/引擎同时预热也只算一次）。
 * 测试计数 `__demStreamComputeCount`（仅测试与自证用）证明"只算一次"。
 */
const inflightAsync = new Map<string, Promise<{ result: DEMStreamExtractionResult; source: 'memory' | 'idb' | 'computed' }>>();
let demStreamComputeCount = 0;
/** 自证/测试用：`extractDEMStreams` 真正被调用的次数（内存/IDB 命中不计） */
export function __demStreamComputeCount(): number {
  return demStreamComputeCount;
}

/**
 * B1353：异步三级缓存入口（UI 预热用）。
 * 返回 source：'memory'（单槽命中）| 'idb'（跨会话命中，回填 memory）| 'computed'。
 */
export async function extractDEMStreamsCachedAsync(
  dem: DEMGrid,
  opts?: { threshold?: number; maxDim?: number },
): Promise<{ result: DEMStreamExtractionResult; source: 'memory' | 'idb' | 'computed' }> {
  const key = `${demStreamCacheKey(dem)}|t${opts?.threshold ?? 300}|m${opts?.maxDim ?? 400}`;
  if (demStreamCache && demStreamCache.key === key) return { result: demStreamCache.result, source: 'memory' };
  const running = inflightAsync.get(key);
  if (running) return running; // ②：同 key 并发共享
  const task = computeAsyncCached(dem, key, opts).finally(() => {
    inflightAsync.delete(key);
  });
  inflightAsync.set(key, task);
  return task;
}

async function computeAsyncCached(
  dem: DEMGrid,
  key: string,
  opts?: { threshold?: number; maxDim?: number },
): Promise<{ result: DEMStreamExtractionResult; source: 'memory' | 'idb' | 'computed' }> {
  const idbT = performance.now();
  const fromIDB = await loadDEMStreamsFromIDB(key);
  // ①：`await` 之后复查（引擎同步路径可能刚刚算完并写入单槽）
  if (demStreamCache && demStreamCache.key === key) {
    perfTrace('DEMStreams', `命中内存（并发路径已算，跳过重复计算；IDB 查询 ${Math.round(performance.now() - idbT)}ms）`);
    return { result: demStreamCache.result, source: 'memory' };
  }
  if (fromIDB) {
    demStreamCache = { key, result: fromIDB }; // 回填内存单槽：后续引擎同步调用免重算
    // B3639：命中率与耗时留痕（"水系兜底到底算了多少次、每次多久"是阴宅分析期主线程长任务的主要来源之一）
    perfTrace('DEMStreams', `命中 IDB ${Math.round(performance.now() - idbT)}ms（${fromIDB.lines.length} 条水系线）`);
    return { result: fromIDB, source: 'idb' };
  }
  const done = perfSpan('DEMStreams', 'async 计算');
  demStreamComputeCount += 1;
  const result = extractDEMStreams(dem, opts);
  done(`${dem.width}×${dem.height} → ${result.lines.length} 条水系线`);
  demStreamCache = { key, result };
  void saveDEMStreamsToIDB(key, result); // 持久化供下次会话
  return { result, source: 'computed' };
}

export function extractDEMStreamsCached(
  dem: DEMGrid,
  opts?: { threshold?: number; maxDim?: number },
): DEMStreamExtractionResult {
  const key = `${demStreamCacheKey(dem)}|t${opts?.threshold ?? 300}|m${opts?.maxDim ?? 400}`;
  if (demStreamCache && demStreamCache.key === key) return demStreamCache.result;
  const done = perfSpan('DEMStreams', '同步计算（主线程阻塞）');
  demStreamComputeCount += 1;
  const result = extractDEMStreams(dem, opts);
  done(`→ ${result.lines.length} 条水系线`);
  demStreamCache = { key, result };
  void saveDEMStreamsToIDB(key, result); // B1353：fire-and-forget 跨会话持久化（同步路径零阻塞）
  return result;
}

/**
 * 主入口：DEM → 水系折线。确定性；DEM 过大时降采样（≤maxDim）。
 * @param opts.threshold 汇流累积阈值（缺省 300：spec 建议起点区间 200~800 的中位）
 */
export function extractDEMStreams(
  dem: DEMGrid,
  opts?: { threshold?: number; maxDim?: number },
): DEMStreamExtractionResult {
  const maxDim = opts?.maxDim ?? 400;
  let width = dem.width;
  let height = dem.height;
  let data = dem.data;
  let bbox = dem.bbox;
  let resolution = dem.resolution;
  // 过大降采样（最近邻，保 bbox）
  if (width > maxDim || height > maxDim) {
    const sx = Math.ceil(width / maxDim);
    const sy = Math.ceil(height / maxDim);
    const nw = Math.floor(width / sx);
    const nh = Math.floor(height / sy);
    const nd = new Float32Array(nw * nh);
    for (let r = 0; r < nh; r++) {
      for (let c = 0; c < nw; c++) nd[r * nw + c] = data[(r * sy) * width + c * sx];
    }
    width = nw; height = nh; data = nd; resolution = dem.resolution * Math.max(sx, sy);
  }

  const threshold = opts?.threshold ?? 300;
  const filled = fillPits(data, width, height);
  const downstream = computeD8(filled, width, height);
  const accumulation = computeAccumulation(filled, downstream, width, height);
  const lines = vectorizeStreams(
    filled, accumulation, downstream, width, height, threshold,
    { ...dem, width, height, data, bbox, resolution },
  );
  return { lines, threshold, width, height, filled, accumulation, downstream };
}
