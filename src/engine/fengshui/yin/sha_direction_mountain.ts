/**
 * B1578 度数 → 二十四山反查（阴宅外煞方位标注用）。
 *
 * 依据：src/engine/fengshui/constants.ts MOUNTAIN_DEGREES ——每山 15°，山之中线角度，
 * 子山中线 = 0°（区间 [-7.5°, +7.5°)）。本 helper 为其唯一反查源，供面板/文案把
 * shaDetected.direction（0-360° 裸度数）转为罗盘可读的二十四山名称。
 * 历史出处：先于 B1578 落码，供 B1578 阴宅结果面板「外煞与格局」区块实装。
 */
import { MOUNTAIN_DEGREES, TWENTY_FOUR_MOUNTAINS } from '../constants';

/** 度数（0-360，0=北）→ 二十四山名（如 0='子'、15='癸'、180='午'；NaN/越界返回 null） */
export function degToTwentyFourMountain(deg: number): string | null {
  if (!Number.isFinite(deg)) return null;
  // 归一到 [0, 360)
  const d = ((deg % 360) + 360) % 360;
  // 每山 15°，子山中线 0°：度数序列索引 = round(d / 15) mod 24
  // 注意 TWENTY_FOUR_MOUNTAINS 数组起点为壬（345°）非子（0°），故索引 +1 偏移对齐
  const idx = (Math.round(d / 15) % 24 + 1) % 24;
  const name = TWENTY_FOUR_MOUNTAINS[idx];
  if (!name) return null;
  // 校验与 MOUNTAIN_DEGREES 表一致（防两表漂移）
  const expected = MOUNTAIN_DEGREES[name];
  if (expected !== undefined) {
    const diff = Math.abs(((d - expected + 540) % 360) - 180);
    if (diff > 7.5) return null; // 表与公式不一致时诚实返回 null
  }
  return name;
}
