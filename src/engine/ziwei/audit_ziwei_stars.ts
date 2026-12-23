/**
 * audit_ziwei_stars — 安星完整性校验
 *
 * 对照引擎杂曜安星全集（MISC_STAR_PROPERTIES 派生）与星盘实际出现杂曜做差集，
 * 输出缺失清单，供星盘底部"安星校验"提示条使用（缺失>0 时显示警示）。
 */
import { MISC_STAR_PROPERTIES } from './ziwei_misc_stars';

/** 引擎杂曜安星全集（与 ziwei_engine.ts 内 MISC_STAR_SET 同源，此处按需派生） */
const MISC_STAR_SET = new Set(MISC_STAR_PROPERTIES.map(p => p.name));

export interface ZiweiStarAuditResult {
  totalMisc: number;
  placed: string[];
  missingStars: string[];
  missingCount: number;
}

export function auditZiweiStars(disk: { palaces: Array<{ mainStars?: string[]; miscStars?: string[]; auxStars?: string[]; shaStars?: string[] }> }): ZiweiStarAuditResult {
  // 引擎分派顺序 main→aux→sha→misc：同名星按集合归属分派（如红鸾/天喜落入 auxStars）；
  // 故需同时扫描 main/misc/aux/sha 四数组，凡属全集者均计为已安。
  const placed: string[] = [];
  for (const p of disk.palaces) {
    for (const s of [...(p.mainStars ?? []), ...(p.miscStars ?? []), ...(p.auxStars ?? []), ...(p.shaStars ?? [])]) {
      if (MISC_STAR_SET.has(s)) placed.push(s);
    }
  }
  const placedSet = new Set(placed);
  const missingStars = [...MISC_STAR_SET].filter(s => !placedSet.has(s));
  return { totalMisc: MISC_STAR_SET.size, placed: [...placedSet], missingStars, missingCount: missingStars.length };
}
