/**
 * 质检层模块二：跨模块一致性检查
 *
 * 规则数组模式（仿 ai_verification/cross_validation 的 name+validate 骨架）：
 * - 阴宅侧：坐向对宫关系 / 罗盘坐向 vs 点穴朝向 / override 与地形高程矛盾 /
 *   2D-3D 同源派生一致（穴位 facing 与 details.facing）。
 * - 命理侧：八字↔紫微↔铁板等交叉直接复用 runVerification 骨架（report.ts 入口挂）。
 */

import type { FengshuiReport, XuePoint } from '../fengshui/types';
import type { DEMGrid } from '../fengshui/yin/terrain';
import { coordToGrid, getElevation } from '../fengshui/yin/terrain';
import type { YinOverrideMap } from '../fengshui/yin/manual_merge';
import type { QualityIssue } from './types';

export interface YinCrossCheckContext {
  report: FengshuiReport;
  dem?: DEMGrid | null;
  overrides?: YinOverrideMap;
}

interface YinCrossRule {
  id: string;
  name: string;
  validate(ctx: YinCrossCheckContext): QualityIssue | null;
}

const issue = (id: string, severity: QualityIssue['severity'], message: string): QualityIssue =>
  ({ id, module: 'cross_check', severity, message });

function getDetails(report: FengshuiReport): Record<string, unknown> {
  return (report.results?.[0]?.details ?? {}) as Record<string, unknown>;
}

/** 角度差（考虑圆周回绕），返回 [0,180] */
function angleDiff(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return d > 180 ? 360 - d : d;
}

export const YIN_CROSS_RULES: YinCrossRule[] = [
  {
    id: 'yin.cross.facingSittingOpposite',
    name: '坐向对宫关系（facing 与 sitting 相差 180°）',
    validate({ report }) {
      const d = getDetails(report);
      const facing = d.facing as number | undefined;
      const sitting = d.sitting as number | undefined;
      if (facing === undefined || sitting === undefined) return null;
      const diff = angleDiff((facing + 180) % 360, sitting);
      if (diff > 1) {
        return issue('yin.cross.facingSittingOpposite', 'error',
          `坐向非对宫：facing=${facing.toFixed(1)}° sitting=${sitting.toFixed(1)}°（偏差${diff.toFixed(1)}°）`);
      }
      return null;
    },
  },
  {
    id: 'yin.cross.luopanVsXue',
    name: '罗盘坐向 vs 点穴朝向一致',
    validate({ report }) {
      const d = getDetails(report);
      const bestPoints = (d.bestPoints as XuePoint[] | undefined) ?? [];
      const main = bestPoints[0];
      const luopanFacing = (main?.luopan as { facing?: { degree?: number } } | undefined)?.facing?.degree;
      const reportFacing = d.facing as number | undefined;
      if (luopanFacing === undefined || reportFacing === undefined) return null;
      const diff = angleDiff(luopanFacing, reportFacing);
      if (diff > 15) {
        return issue('yin.cross.luopanVsXue', 'warning',
          `罗盘朝向 ${luopanFacing.toFixed(1)}° 与报告朝向 ${reportFacing.toFixed(1)}° 偏差 ${diff.toFixed(1)}°（>15°）`);
      }
      return null;
    },
  },
  {
    id: 'yin.cross.xueFacingVsDetails',
    name: '2D/3D 同源派生一致（主穴 facing 与 details.facing）',
    validate({ report }) {
      const d = getDetails(report);
      const bestPoints = (d.bestPoints as (XuePoint & { facing?: number })[] | undefined) ?? [];
      const xueFacing = bestPoints[0]?.facing;
      const detailFacing = d.facing as number | undefined;
      if (typeof xueFacing !== 'number' || detailFacing === undefined) return null;
      const diff = angleDiff(xueFacing, detailFacing);
      if (diff > 1) {
        return issue('yin.cross.xueFacingVsDetails', 'error',
          `主穴 facing=${xueFacing.toFixed(1)}° 与 details.facing=${detailFacing.toFixed(1)}° 不一致（三视图数据源分叉）`);
      }
      return null;
    },
  },
  {
    id: 'yin.cross.overrideElevation',
    name: 'override 穴位与地形高程矛盾检测',
    validate({ dem, overrides }) {
      const xueOv = overrides?.xuePosition?.value as [number, number] | undefined;
      if (!xueOv || !dem) return null;
      const [lat, lng] = xueOv;
      const [minLng, minLat, maxLng, maxLat] = dem.bbox;
      if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) {
        return issue('yin.cross.overrideElevation', 'error', '手动穴位超出 DEM 范围，无法校验高程');
      }
      const [col, row] = coordToGrid(dem, lat, lng);
      const elev = getElevation(dem, col, row);
      if (!Number.isFinite(elev)) {
        return issue('yin.cross.overrideElevation', 'warning', '手动穴位处 DEM 高程缺失（NaN 空洞）');
      }
      if (elev <= 0) {
        return issue('yin.cross.overrideElevation', 'warning',
          `手动穴位高程 ${elev.toFixed(1)}m ≤ 0，疑似落水/低洼（葬法忌水浸）`);
      }
      return null;
    },
  },
];

/** 执行阴宅跨模块一致性检查（单规则异常不阻断整体，仿 runVerification 容错惯例） */
export function runYinCrossChecks(ctx: YinCrossCheckContext): QualityIssue[] {
  const issues: QualityIssue[] = [];
  for (const rule of YIN_CROSS_RULES) {
    try {
      const r = rule.validate(ctx);
      if (r) issues.push(r);
    } catch (err) {
      console.warn(`[quality_gate] 交叉规则"${rule.name}"执行失败:`, err);
    }
  }
  return issues;
}
