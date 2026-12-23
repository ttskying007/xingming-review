/**
 * B1237 帝陵坐向对拍跑批（回归基准生成脚本）
 *
 * 用法：先启动 dev/prod 服务（localhost:3000），然后
 *   npx tsx scripts/duipai_tomb_batch.ts
 *
 * 产出：tests/fixtures/tomb_duipai_baseline.json
 *   全部带 sittingFacing 真值的 TOMB_PRESETS 的层①/层②对拍误差快照，
 *   供 b1237_tomb_duipai_baseline_lock.test.ts 锁定基准不劣化。
 *
 * 口径（B1226 v2 定案）：
 *   - Magli azimuth 为无向轴线，对拍取共线最小差 min(d(f,t), d(f,t+180))
 *   - 层① = 主脉 path 首→尾 bearing（整脉口径，B1226）
 *   - 层② = computePointFacing 全链（明堂>朝山>龙脉>坡向>默认南）
 *   - 命中阈 ≤38°
 */
import * as fs from 'fs';
import * as path from 'path';
import { pathToFileURL } from 'url';
import * as crypto from 'crypto';
import { TOMB_PRESETS } from '../src/data/tomb_presets';
import { extractDragonVeins } from '../src/engine/fengshui/yin/dragon_vein';
import { computePointFacingDetailed } from '../src/engine/fengshui/yin/point_selection';

const H = 0.02;
const WIDTH = 72;
const HIT_DEG = 38;
const SERVER = process.env.DUIPAI_SERVER || 'http://localhost:3000';

const d = (a: number, b: number) => { const x = Math.abs((a - b) % 360); return Math.min(x, 360 - x); };
const axis = (a: number, t: number) => Math.min(d(a, t), d(a, (t + 180) % 360));
const norm = (x: number) => ((x % 360) + 360) % 360;

// ═══ B1373 DEM 快照固定层 ═══
// 背景（B1359 定因报告）：跑批 DEM 每次在线拉取，Copernicus 上游数据/插值跨批漂移
// （±3 例噪声带），导致层②坐向对拍基线跨批不可比、算法改动收益无法归因。
// 机制：按墓 id 落盘 DEM 快照（含 elevations+校验和），后续跑批默认读快照——
// 同一 DEM 输入下跨批对比只反映算法差异。DUIPAI_DEM_MODE：
//   auto（默认）= 有快照用快照，无则在线拉取并写快照
//   refresh     = 强制在线并覆写快照（重建基线）
//   readonly    = 只用快照，缺快照记 DEM_NO_SNAPSHOT 跳过（CI 离线模式）

export type DemSnapshot = {
  id: string; coord: [number, number]; width: number; height: number;
  bbox: unknown; resolution: unknown; elevations: number[]; checksum: string;
};

/** elevations 校验和：sha256（保留 3 位小数截断，浮点文本化稳定） */
export function demChecksum(elevations: ArrayLike<number>): string {
  const h = crypto.createHash('sha256');
  for (let i = 0; i < elevations.length; i++) h.update(elevations[i].toFixed(3));
  return h.digest('hex');
}

export function demSnapshotPath(dir: string, id: string): string {
  return path.join(dir, `dem_${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`);
}

export function readDemSnapshot(dir: string, id: string, coord: [number, number]): DemSnapshot | { error: string } {
  const f = demSnapshotPath(dir, id);
  if (!fs.existsSync(f)) return { error: 'no_snapshot' };
  try {
    const s = JSON.parse(fs.readFileSync(f, 'utf-8')) as DemSnapshot;
    if (demChecksum(s.elevations) !== s.checksum) return { error: 'checksum_mismatch' };
    // 坐标一致性：快照必须对应该墓坐标（防 tomb_presets 坐标改动后陈旧命中）
    if (Math.abs(s.coord[0] - coord[0]) > 1e-9 || Math.abs(s.coord[1] - coord[1]) > 1e-9) return { error: 'coord_mismatch' };
    return s;
  } catch (e) {
    return { error: `read_failed:${(e as Error).message}` };
  }
}

export function writeDemSnapshot(dir: string, id: string, coord: [number, number], dem: { width: number; height: number; bbox: unknown; resolution: unknown; data: Float32Array }): DemSnapshot {
  fs.mkdirSync(dir, { recursive: true });
  const elevations = Array.from(dem.data);
  const snap: DemSnapshot = { id, coord: [coord[0], coord[1]], width: dem.width, height: dem.height, bbox: dem.bbox, resolution: dem.resolution, elevations, checksum: demChecksum(elevations) };
  fs.writeFileSync(demSnapshotPath(dir, id), JSON.stringify(snap), 'utf-8');
  return snap;
}

const DEM_MODE = (process.env.DUIPAI_DEM_MODE || 'auto') as 'auto' | 'refresh' | 'readonly';
const DEM_SNAPSHOT_DIR = process.env.DUIPAI_DEM_SNAPSHOT_DIR || path.resolve('tests/fixtures/dem_snapshots');
const demSourceStats: Record<string, string> = {};

async function fetchDem(coord: [number, number], tombId: string) {
  // ① 快照优先（refresh 模式跳过强制在线）
  if (DEM_MODE !== 'refresh') {
    const snap = readDemSnapshot(DEM_SNAPSHOT_DIR, tombId, coord);
    if (!('error' in snap)) {
      demSourceStats[tombId] = 'snapshot';
      return { width: snap.width, height: snap.height, bbox: snap.bbox, resolution: snap.resolution, data: Float32Array.from(snap.elevations), source: 'snapshot' as const };
    }
    if (DEM_MODE === 'readonly') {
      demSourceStats[tombId] = `no_snapshot:${snap.error}`;
      throw new Error(`DEM_NO_SNAPSHOT ${tombId}: ${snap.error}`);
    }
    if (snap.error !== 'no_snapshot') console.warn(`[b1373] 快照无效 ${tombId}（${snap.error}）→ 回退在线`);
  }
  // ② 在线拉取
  const q = `west=${(coord[1] - H).toFixed(6)}&south=${(coord[0] - H).toFixed(6)}&east=${(coord[1] + H).toFixed(6)}&north=${(coord[0] + H).toFixed(6)}&width=${WIDTH}&height=${WIDTH}`;
  const j = await (await fetch(`${SERVER}/api/dem/copernicus?${q}`)).json() as any;
  if (!j.elevations) throw new Error(`DEM fetch failed for ${coord}`);
  const dem = { width: j.width, height: j.height, bbox: j.bbox, resolution: j.resolution, data: Float32Array.from(j.elevations) } as any;
  // ③ 落盘快照（auto/refresh）
  try {
    writeDemSnapshot(DEM_SNAPSHOT_DIR, tombId, coord, dem);
    demSourceStats[tombId] = DEM_MODE === 'refresh' ? 'refreshed' : 'online+snapshotted';
  } catch (e) {
    demSourceStats[tombId] = `snapshot_write_failed:${(e as Error).message}`;
  }
  return { ...dem, source: 'online' as const };
}

export function demSourceReport(): Record<string, string> { return { ...demSourceStats }; }

function layer1Facing(veins: any[]): number | null {
  const main = veins.find((v: any) => v.level === 'main');
  if (!main || main.path.length < 2) return null;
  const a = main.path[0], b = main.path[main.path.length - 1];
  return norm(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI);
}

async function main() {
  const outPath = 'tests/fixtures/tomb_duipai_baseline.json';
  const cases = TOMB_PRESETS.filter((t) => t.sittingFacing != null);
  const rows: any[] = [];
  let h1 = 0, h2 = 0, n1 = 0, n2 = 0;
  const e1s: number[] = [], e2s: number[] = [];
  const srcStats: Record<string, number> = {}; // B2585 层②来源分布

  for (const t of cases) {
    let dem: any;
    try { dem = await fetchDem(t.coord, t.id); } catch (e) {
      rows.push({ id: t.id, name: t.name, truth: t.sittingFacing, error: 'DEM_FAIL', demError: (e as Error).message });
      console.log(`${t.name} DEM_FAIL: ${(e as Error).message}`);
      continue;
    }
    const veins = extractDragonVeins(dem, { strict: false });
    const f1 = layer1Facing(veins);
    const d2 = computePointFacingDetailed(t.coord, veins, dem); // B2585：诊断版（来源归因）
    const f2 = d2.facing;
    const e1 = f1 != null ? axis(f1, t.sittingFacing!) : -1;
    const e2 = axis(f2, t.sittingFacing!);
    srcStats[d2.source] = (srcStats[d2.source] || 0) + 1;
    if (e1 >= 0) { n1++; e1s.push(e1); if (e1 <= HIT_DEG) h1++; }
    n2++; e2s.push(e2); if (e2 <= HIT_DEG) h2++;
    rows.push({
      id: t.id, name: t.name, truth: t.sittingFacing,
      layer1: f1 != null ? Math.round(f1) : null, err1: e1 >= 0 ? +e1.toFixed(1) : null,
      layer2: Math.round(f2), err2: +e2.toFixed(1),
    });
    console.log(`${t.name}\ttruth=${t.sittingFacing}\tL1=${e1 >= 0 ? e1.toFixed(0) : '-'}\tL2=${e2.toFixed(0)}	SRC=${d2.source}`);
  }

  const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.floor(s.length / 2)].toFixed(1) : null; };
  const summary = {
    cases: rows.length,
    layer1: { hits: h1, total: n1, medianDeg: med(e1s) },
    layer2: { hits: h2, total: n2, medianDeg: med(e2s) },
    hitDeg: HIT_DEG,
    // B2585：层②朝向来源分布（mingtang/mountain/dragon/aspect/default 计数）——
    // 归因基线：dragon 19 命中 10 / mingtang 18 命中 8 / aspect 3 命中 3 / mountain 1 命中 1。
    // 算法改良须先有权威口径（人子须知/撼龙经明堂定向考证），不得凭分布臆调。
    facingSources: { ...srcStats },
  };
  const snapStats = { snapshot: 0, online: 0, other: 0 };
  for (const v of Object.values(demSourceReport())) {
    if (v === 'snapshot') snapStats.snapshot++;
    else if (v.startsWith('online') || v === 'refreshed') snapStats.online++;
    else snapStats.other++;
  }
  console.log('DEM_SOURCE', JSON.stringify(snapStats), 'mode=' + DEM_MODE, 'dir=' + DEM_SNAPSHOT_DIR);
  console.log('SUMMARY', JSON.stringify(summary));
  console.log('FACING_SOURCES', JSON.stringify(srcStats));
  fs.writeFileSync(outPath, JSON.stringify({ summary, rows }, null, 1), 'utf-8');
  console.log('WROTE', outPath);
}

// B1565：import 守卫——仅直接执行（npx tsx scripts/duipai_tomb_batch.ts）时跑 main()。
// 事故背景：B1565 探针 import 本模块复用 readDemSnapshot 时，顶层 main() 副作用触发在线
// DEM 拉取并覆写 tests/fixtures/tomb_duipai_baseline.json（hanyanling 行因快照缺失+上游漂移
// 产生 err1 32.6→72.9 的假变化）。守卫后 import 仅导出函数，无 IO 副作用。
const invokedDirectly = process.argv[1] != null &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) main();
