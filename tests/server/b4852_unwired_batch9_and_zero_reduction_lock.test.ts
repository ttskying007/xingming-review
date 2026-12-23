import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * B4852 —— 第九批 `@unwired`（B 档剩余 8 + B388 3 + 邵子覆盖器 1）⇒ **真零引用 20 → 9**
 *
 * **里程碑**：剩下的 9 个**全部是 A 档真能力**（光/风模拟、户型识别与矫正、山脉划定、软选穴、
 * 水法冲突、年度简报、限运总论）—— 每一个接线都是新功能，**需产品拍板**
 * （评估表见 `docs/零引用剩余27个_评估_20261122.md`）。
 *
 * 本批还有两个**口径修正**：
 * 1. `b4016` 的"总数"原先用 `unused + marked`（grep 计数）⇒ **虚高 9**（marked 含"仅测试/barrel 引用"的标记）；
 *    改回 `unused + unwiredKnown`（审计口径）。
 * 2. `marked − unwiredKnown` 的容差**随标记总数增长**（5 → 8 → 10）。
 */

const TMP_EVID = path.join(os.tmpdir(), `b4852_unused_${process.pid}.json`);
function runUnused() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

const TARGETS: Array<[string, string]> = [
  ['src/engine/cross_system/joint_analysis.ts', 'executeBatchJointAnalysis'],
  ['src/engine/fengshui/geospatial_fetch.ts', 'fetchMultipleRoadLocations'],
  ['src/engine/fengshui/yang/business_date_selection.ts', 'selectBusinessOpeningDate'],
  ['src/engine/guolao_patterns.ts', 'summarizeGuolaoPatterns'],
  ['src/engine/tieban/tieban_clauses_authentic.ts', 'getAuthenticIdRange'],
  ['src/engine/tieban/tieban_clauses_authentic.ts', 'getAuthenticClauseById'],
  ['src/engine/ziwei/ziwei_readings.ts', 'findAuxShaPalaceReading'],
  ['src/engine/ziwei/ziwei_readings.ts', 'findAuxShaReadingsByPalace'],
  ['src/engine/bazi/bazi_verification.ts', 'verifyBirthTime'],
  ['src/engine/bazi/bazi_verification.ts', 'getBestBirthTime'],
  ['src/engine/bazi/bazi_verification.ts', 'getTopBirthTimes'],
  ['src/engine/shaozi/shaozi_clauses_verified.ts', 'applyVerifiedOverrides'],
];

describe('B4852 第九批 @unwired + 真零引用降到 9', () => {
  it('① 12 个都标了 `@unwired（B4852）`（下标比较）', () => {
    for (const [file, fn] of TARGETS) {
      const src = fs.readFileSync(file, 'utf8');
      const markIdx = src.lastIndexOf('@unwired 已知未接线（B4852）');
      // 兼容 `export async function`
      const exportIdx = Math.max(src.indexOf(`export function ${fn}`), src.indexOf(`export async function ${fn}`));
      expect(markIdx, `${fn} 缺 @unwired（B4852）`).toBeGreaterThan(-1);
      expect(exportIdx, `${fn} 缺 export`).toBeGreaterThan(-1);
      expect(exportIdx - markIdx, `${fn} 标记不在 docblock 里`).toBeLessThan(1400);
    }
  });

  it('② **反证**：`selectBusinessOpeningDate` 的理由是"重复实现"（门店内部已有等价）', () => {
    const shop = fs.readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf8');
    expect(shop).toContain('function selectOpeningDates');
    const bds = fs.readFileSync('src/engine/fengshui/yang/business_date_selection.ts', 'utf8');
    expect(bds).toContain('重复实现');
  });

  it('③ **反证**：`applyVerifiedOverrides` 的理由是"主链已用真实 6144 条"', () => {
    const full = fs.readFileSync('src/engine/shaozi/shaozi_clauses_full.ts', 'utf8');
    expect(full).toContain('6144');
    expect(full).toContain("sourceVerification: \"traditional\"");
  });

  it('④ **里程碑**：真零引用 = 9，且剩余全是 A 档真能力（不含包装/空壳/自检）', () => {
    const j = runUnused();
    expect(j.unused).toBeLessThanOrEqual(9);
    const names = (j.unusedList as string[]).map((s) => s.split(' @ ')[0]);
    // 反证：这 9 个里不应再出现"包装/空壳/统计"类名字
    for (const bad of ['getVerifiedStats', 'ziweiStarElement', 'isLunarLeapYearAccurate', 'loadAnnualClauses', 'sameElement']) {
      expect(names, `${bad} 不该还在待裁定里`).not.toContain(bad);
    }
    // 必须是 A 档清单的子集（若超出说明有新东西进来，需重新评估）
    const A = ['recognizeFloorPlan', 'rectifyHandDrawn', 'simulateLightEnvironment', 'simulateWindEnvironment',
      'delineateMountainRange', 'selectBestXuePointsSoft', 'detectSchoolConflicts', 'getBaziAnnualBrief', 'generateLimitReport'];
    for (const n of names) expect(A, `${n} 不在 A 档清单里`).toContain(n);
  });

  it('⑤ 口径修正：总数用 `unused + unwiredKnown`（不是 + marked）', () => {
    const src = fs.readFileSync('tests/server/b4016_unused_exports_lock.test.ts', 'utf8');
    expect(src).toContain('expect(ev.unused + unwiredKnown).toBeLessThanOrEqual(TOTAL_UNWIRED_BUDGET);');
    expect(src).not.toContain('expect(ev.unused + marked).toBeLessThanOrEqual(TOTAL_UNWIRED_BUDGET);');
  });
});
