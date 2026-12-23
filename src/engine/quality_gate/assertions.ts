/**
 * 质检层模块一：结构/数值域断言（阴宅 FengshuiReport）
 *
 * 纯函数、零 LLM。对 effectiveReport（含手动覆盖合并结果）同样适用。
 * 检查项：穴位在 bbox 内 / facing∈[0,360) / 四象完备且数值域合法 /
 * 水口在水系上 / 报告字段非空与枚举合法 / 五维评分域。
 */

import type { FengshuiReport, XuePoint, FourSymbols, WaterFeature } from '../fengshui/types';
import type { QualityIssue } from './types';

const LEGAL_VERIFICATION = new Set([
  'verified_original', 'paraphrased', 'inferred', 'modern_composition', 'systematic_extrapolation',
]);

/** 点到折线段集的最小距离（度，粗粒度足够做"在水系上"判断） */
function minDistanceToPaths(point: [number, number], paths: [number, number][][]): number {
  let min = Infinity;
  for (const path of paths) {
    for (const [lat, lng] of path) {
      const d = Math.hypot(point[0] - lat, point[1] - lng);
      if (d < min) min = d;
    }
  }
  return min;
}

/** 阴宅报告结构/数值域断言，返回问题清单（空数组=全部通过） */
export function runYinAssertions(report: FengshuiReport): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const push = (id: string, severity: QualityIssue['severity'], message: string) =>
    issues.push({ id, module: 'assertion', severity, message });

  // ── 报告骨架非空 ──
  if (report.type !== 'yin') {
    push('yin.type', 'error', `报告类型应为 yin，实际 ${report.type}`);
    return issues;
  }
  const main = report.results?.[0];
  if (!main) {
    push('yin.results.empty', 'error', 'results 为空，无主流派结果');
    return issues;
  }
  const details = (main.details || {}) as Record<string, unknown>;

  // ── 枚举合法 ──
  if (report.sourceVerification && !LEGAL_VERIFICATION.has(report.sourceVerification)) {
    push('yin.verification.enum', 'error', `非法 sourceVerification: ${report.sourceVerification}`);
  }
  if (typeof main.score !== 'number' || main.score < 0 || main.score > 100) {
    push('yin.score.range', 'error', `主结果评分越界: ${main.score}`);
  }

  // ── bbox 与穴位 ──
  const input = report.input as { bbox?: [number, number, number, number] };
  const demInfo = details.dem as { bbox?: number[] } | undefined;
  const bbox = (demInfo?.bbox as [number, number, number, number] | undefined) ?? input.bbox;
  const bestPoints = (details.bestPoints as XuePoint[] | undefined) ?? [];
  if (bestPoints.length === 0) {
    push('yin.bestPoints.empty', 'warning', 'bestPoints 为空（纯手工建盘骨架期属正常）');
  }
  for (let i = 0; i < bestPoints.length; i++) {
    const p = bestPoints[i];
    const [lat, lng] = (p.coordinates ?? [NaN, NaN]) as [number, number];
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      push(`yin.xue[${i}].coords`, 'error', `穴位${i} 坐标非法: [${lat}, ${lng}]`);
      continue;
    }
    if (bbox) {
      const [minLng, minLat, maxLng, maxLat] = bbox;
      if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) {
        push(`yin.xue[${i}].inBbox`, 'error', `穴位${i} 超出分析范围 bbox`);
      }
    }
    // 五维评分域
    if (p.scores) {
      for (const [dim, v] of Object.entries(p.scores)) {
        if (typeof v !== 'number' || v < 0 || v > 100) {
          push(`yin.xue[${i}].scores.${dim}`, 'error', `穴位${i} ${dim} 维评分越界: ${v}`);
        }
      }
    }
  }

  // ── facing/sitting 度数域 ──
  const facing = details.facing as number | undefined;
  if (facing !== undefined && (!Number.isFinite(facing) || facing < 0 || facing >= 360)) {
    push('yin.facing.range', 'error', `facing 越界 [0,360): ${facing}`);
  }
  const sitting = details.sitting as number | undefined;
  if (sitting !== undefined && (!Number.isFinite(sitting) || sitting < 0 || sitting >= 360)) {
    push('yin.sitting.range', 'error', `sitting 越界 [0,360): ${sitting}`);
  }

  // ── 四象完备且数值域合法（四键固定即方位互斥，缺键/负值为异常） ──
  const fourSymbols = ((bestPoints[0]?.features?.fourSymbols) ?? details.fourSymbols) as FourSymbols | undefined;
  if (fourSymbols) {
    for (const key of ['qinglong', 'baihu', 'zhuque', 'xuanwu'] as const) {
      const sym = fourSymbols[key];
      if (!sym) {
        push(`yin.fourSymbols.${key}`, 'warning', `四象缺 ${key}`);
        continue;
      }
      if (typeof sym.score === 'number' && (sym.score < 0 || sym.score > 100)) {
        push(`yin.fourSymbols.${key}.score`, 'error', `${key} 评分越界: ${sym.score}`);
      }
      if (typeof sym.distance === 'number' && sym.distance < 0) {
        push(`yin.fourSymbols.${key}.distance`, 'error', `${key} 距离为负: ${sym.distance}`);
      }
    }
  }

  // ── 水口在水系上（有折线数据时校验；粗容差 ~0.01 度 ≈ 1km） ──
  const waterGate = details.waterGateInfo as { position?: [number, number] } | undefined;
  const waterList = (details.waterFeaturesList as WaterFeature[] | undefined) ?? [];
  const paths = waterList.map(w => w.path).filter((p): p is [number, number][] => !!p && p.length > 0);
  if (waterGate?.position && paths.length > 0) {
    const d = minDistanceToPaths(waterGate.position, paths);
    if (d > 0.01) {
      push('yin.waterGate.onWater', 'warning', `水口距最近水系折线 ${(d * 111).toFixed(1)}km，疑似不在水系上`);
    }
  }

  return issues;
}
