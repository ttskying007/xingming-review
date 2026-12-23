/**
 * 阴宅人工校正补丁持久化（dragon-vein-overhaul 阶段五）
 *
 * 按地块坐标键（0.001° ≈ 111m 粒度）存档 CorrectionPatch，
 * 下次分析同地块时由 analyzeYinHouse 调用方读取并注入 input.corrections 自动应用。
 *
 * 存储：server/data/yin_corrections.json（JSON 文件数据层，与 license_data 等同模式）
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { CorrectionPatch } from '../src/engine/fengshui/yin/vein_contract.ts';

// 测试隔离：YIN_CORRECTIONS_FILE 指向临时文件（与 LICENSE_DATA_FILE 同模式），
// 生产默认 server/data/yin_corrections.json
function storeFile(): string {
  const envFile = process.env.YIN_CORRECTIONS_FILE;
  if (envFile) return envFile;
  return path.join(process.cwd(), 'server', 'data', 'yin_corrections.json');
}

/** 单条存档：地块键 + 补丁 + 元信息 */
interface StoredCorrection {
  cellKey: string;
  patches: CorrectionPatch[];
  updatedAt: string;
}

interface StoreShape {
  version: 1;
  corrections: StoredCorrection[];
}

function ensureStore(): StoreShape {
  if (!fs.existsSync(storeFile())) return { version: 1, corrections: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(storeFile(), 'utf-8')) as StoreShape;
    if (raw?.version === 1 && Array.isArray(raw.corrections)) return raw;
    return { version: 1, corrections: [] };
  } catch {
    return { version: 1, corrections: [] };
  }
}

/** 地块键：纬经度各保留 3 位小数（约 111m×87m 格） */
export function yinCellKey(lat: number, lng: number): string {
  return `${lat.toFixed(3)}_${lng.toFixed(3)}`;
}

/**
 * 补丁去重键：append 替换与 merge 合并用同一口径。
 * moveXue/moveNode → type（同类型只留最新）；
 * rerouteSegment → startIdx（显式索引型）或 waypoints 首点（UI 锚点型），防多段修正互覆。
 */
export function correctionKey(p: CorrectionPatch): string {
  if (p.type === 'rerouteSegment') {
    const startIdx = Number((p.payload as { startIdx?: unknown }).startIdx ?? -1);
    if (startIdx >= 0) return `${p.type}#${startIdx}`;
    // UI 锚点型：首点量化到 ~11m 格（toFixed(4)），抗重拖亚米级抖动，同段修正不累积
    const wp = (p.payload as { waypoints?: unknown }).waypoints;
    const first = Array.isArray(wp) && Array.isArray(wp[0]) ? wp[0] : null;
    const q = first && Number.isFinite(first[0]) && Number.isFinite(first[1])
      ? `${Number(first[0]).toFixed(4)},${Number(first[1]).toFixed(4)}` : '';
    return `${p.type}#wp:${q}`;
  }
  return p.type;
}

/**
 * 追加/合并校正补丁到指定地块。
 * 同类型同 payload 键的旧补丁被替换（最新优先），避免无限累积。
 */
export function appendYinCorrections(lat: number, lng: number, patches: CorrectionPatch[]): void {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Array.isArray(patches) || patches.length === 0) return;
  const store = ensureStore();
  const file = storeFile();
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const cellKey = yinCellKey(lat, lng);
  const existing = store.corrections.find(c => c.cellKey === cellKey);
  if (existing) {
    for (const p of patches) {
      // 替换同键旧补丁（correctionKey：moveXue/moveNode 同类型只留最新；rerouteSegment 按段键区分）
      const key = correctionKey(p);
      existing.patches = existing.patches.filter(old => correctionKey(old) !== key);
      existing.patches.push(p);
    }
    existing.updatedAt = new Date().toISOString();
  } else {
    store.corrections.push({ cellKey, patches: [...patches], updatedAt: new Date().toISOString() });
  }
  fs.writeFileSync(file, JSON.stringify(store, null, 2), 'utf-8');
}

/** 读取指定地块的历史补丁（供分析前端预填 / 服务端自动应用） */
export function getYinCorrections(lat: number, lng: number): CorrectionPatch[] {
  const cellKey = yinCellKey(lat, lng);
  return ensureStore().corrections.find(c => c.cellKey === cellKey)?.patches ?? [];
}

/**
 * 合并存档补丁与请求自带补丁（阶段二 校正闭环：/api/fengshui/yin 读档自动应用）。
 * 请求自带补丁优先（最新用户意图）；同键存档补丁剔除，其余存档补丁追加在后。
 */
export function mergeCorrections(
  body: CorrectionPatch[] | undefined,
  archived: CorrectionPatch[],
): CorrectionPatch[] {
  const bodyList = (body ?? []).filter(p => p && typeof p === 'object' && typeof p.type === 'string');
  const bodyKeys = new Set(bodyList.map(correctionKey));
  const merged = [...bodyList];
  for (const a of archived) {
    if (!a || typeof a.type !== 'string' || bodyKeys.has(correctionKey(a))) continue;
    merged.push(a);
    bodyKeys.add(correctionKey(a));
  }
  return merged;
}
