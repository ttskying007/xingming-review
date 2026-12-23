import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * B4851 —— 第八批 `@unwired`（7 个 B 档：包装 / 格式化 / 内部构造器，27 → 20）
 *
 * 配套文档：`docs/零引用剩余27个_评估_20261122.md`（A/B/C 三档 + 接在哪 + 成本）。
 * 本批只做 **B 档里最明确的 7 个**（不碰 A 档"真能力"，那些要产品拍板）。
 *
 * | 函数 | 为什么不接线 |
 * |---|---|
 * | `buildInferenceInput` | 户型推断的**内部构造器**（面板传原始识别结果） |
 * | `diagnosisToHint` | 提示文案由面板各自写（`softErrorMessage` / 指纹分流） |
 * | `formatJointAnalysisReport` | 联合分析 Markdown（报告侧有自己的排版） |
 * | `generateAuditReportMarkdown` | 审计报告由脚本自己拼 |
 * | `summarizeConjunctions` | 主链消费**结构化** `conjunctions` |
 * | `ziweiStarElement` | **一行查表**（同文件 `starPalaceRelation` 才有引用） |
 * | `isLunarLeapYearAccurate` | **一行包装**（`getLeapMonth(year) > 0`） |
 */

const TMP_EVID = path.join(os.tmpdir(), `b4851_unused_${process.pid}.json`);
function runUnused() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

const TARGETS: Array<[string, string]> = [
  ['src/engine/fengshui/yang/floorplan_ai.ts', 'buildInferenceInput'],
  ['src/engine/fengshui/yang/floorplan_image_probe.ts', 'diagnosisToHint'],
  ['src/engine/cross_system/joint_analysis.ts', 'formatJointAnalysisReport'],
  ['src/engine/fengshui/yin/audit/pipeline_coverage.ts', 'generateAuditReportMarkdown'],
  ['src/engine/star_conjunction.ts', 'summarizeConjunctions'],
  ['src/engine/ziwei/ziwei_star_element.ts', 'ziweiStarElement'],
  ['src/engine/utils/lunar_calendar.ts', 'isLunarLeapYearAccurate'],
];

describe('B4851 第八批 @unwired（B 档 7 个）', () => {
  it('① 7 个都标了 `@unwired（B4851）`（下标比较）', () => {
    for (const [file, fn] of TARGETS) {
      const src = fs.readFileSync(file, 'utf8');
      const markIdx = src.lastIndexOf('@unwired 已知未接线（B4851）');
      const exportIdx = src.indexOf(`export function ${fn}`);
      expect(markIdx, `${fn} 缺 @unwired（B4851）`).toBeGreaterThan(-1);
      expect(exportIdx, `${fn} 缺 export`).toBeGreaterThan(-1);
      expect(exportIdx - markIdx, `${fn} 标记不在 docblock 里`).toBeLessThan(900);
    }
  });

  it('② **反证**：`ziweiStarElement` / `isLunarLeapYearAccurate` 确实是"一行包装"', () => {
    const ziwei = fs.readFileSync('src/engine/ziwei/ziwei_star_element.ts', 'utf8');
    const i1 = ziwei.indexOf('export function ziweiStarElement');
    expect(ziwei.slice(i1, i1 + 120)).toContain('return ZIWEI_STAR_ELEMENT[starName];');
    // 同文件的 `starPalaceRelation` 才算真入口（有引用）
    expect(ziwei).toContain('export function starPalaceRelation');

    const lunar = fs.readFileSync('src/engine/utils/lunar_calendar.ts', 'utf8');
    const i2 = lunar.indexOf('export function isLunarLeapYearAccurate');
    expect(lunar.slice(i2, i2 + 120)).toContain('getLeapMonth(year) > 0');
  });

  it('③ **反证**：`summarizeConjunctions` 是"文字汇总"，主链用的是结构化数据', () => {
    const src = fs.readFileSync('src/engine/star_conjunction.ts', 'utf8');
    const idx = src.indexOf('export function summarizeConjunctions');
    const body = src.slice(idx, idx + 400);
    expect(body).toMatch(/lines|push|join/);
  });

  it('④ 评估文档存在且含三档（A/B/C）与"接在哪"', () => {
    const doc = fs.readFileSync('docs/零引用剩余27个_评估_20261122.md', 'utf8');
    expect(doc).toContain('A 档：建议接线');
    expect(doc).toContain('B 档：建议 `@unwired`');
    expect(doc).toContain('C 档：建议删除');
    expect(doc).toContain('接在哪');
  });

  it('⑤ 棘轮：真零引用 ≤ 20，unwired-known ≥ 68，总数 ≤ 96', () => {
    const j = runUnused();
    expect(j.unused).toBeLessThanOrEqual(20);
    expect(j.unwiredKnown).toBeGreaterThanOrEqual(68);
    expect(j.unused + j.unwiredKnown).toBeLessThanOrEqual(96);
  });
});
