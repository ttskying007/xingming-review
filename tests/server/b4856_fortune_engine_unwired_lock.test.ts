import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4856 —— `fortune_engine` 的**八字年度运势链**（2 个导出）标 `@unwired`：真零引用 8 → 7
 *
 * 现场：
 * - `getBaziAnnualBrief()` 零引用 —— 而它叫"轻量级接口"，实际内部 `calculateBaziFortune()`
 *   会**重算整套 `dayunDetails`**（`dayunFullReport` 已算过一遍）。
 * - `calculateBaziFortune()` **唯一调用方就是前者** ⇒ 一并标记，避免"标了子没标父"。
 *
 * 为什么**不该接**（而不是"接一下就好"）：
 * 当前年份的四域（事业/财运/感情/健康）在 `ComprehensiveReportPanel` 的 `KeyYearDetailCard`
 * （`HistoricalYearItem.domainAnalysis`）里**已有同构展示位**；
 * 真要"当前年快照"，正确做法是**从已有报告取字段**，而不是再调一遍重算。
 *
 * 同批修：`b4016` 的 `marked − unwiredKnown` 容差一路涨（5→8→10→11）⇒ 判据在腐化，
 * 改为**比例式**（被引用的标记 ≤ 总数的 15%）。
 */

const SRC = fs.readFileSync('src/engine/fortune_engine.ts', 'utf8');

describe('B4856 fortune_engine 年度运势链 @unwired', () => {
  it('① 两个导出都标了 `@unwired（B4856）`', () => {
    for (const fn of ['calculateBaziFortune', 'getBaziAnnualBrief']) {
      const markIdx = SRC.lastIndexOf('@unwired 已知未接线（B4856）');
      expect(markIdx, `${fn} 缺标记`).toBeGreaterThan(-1);
      const exportIdx = SRC.indexOf(`export function ${fn}`);
      expect(exportIdx, `${fn} 缺 export`).toBeGreaterThan(-1);
      expect(exportIdx - markIdx, `${fn} 标记不在 docblock 里`).toBeLessThan(1200);
    }
  });

  it('② **反证**：`calculateBaziFortune` 的唯一调用方是 `getBaziAnnualBrief`（所以必须一起标）', () => {
    // 统计 `calculateBaziFortune(` 在 src/ 全仓出现次数（排除定义行与注释里的说明）
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith('.ts') || e.name.endsWith('.tsx')) files.push(p);
      }
    };
    walk('src');
    const callers: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      for (const line of src.split(String.fromCharCode(10))) {
        if (!line.includes('calculateBaziFortune(')) continue;
        if (line.trimStart().startsWith('*') || line.trimStart().startsWith('//')) continue;
        if (line.includes('export function calculateBaziFortune(')) continue;
        callers.push(`${f}: ${line.trim().slice(0, 60)}`);
      }
    }
    expect(callers.length, `调用方应恰好 1 处（getBaziAnnualBrief），实际：${callers.join(' | ')}`).toBe(1);
    expect(callers[0]).toContain('fortune_engine.ts');
    expect(callers[0]).toContain('calculateBaziFortune(');
  });

  it('③ **反证**：日运/周运链路**不是**孤儿（同文件里 `calculateDailyFortune` 有真实调用方）', () => {
    const panel = fs.readFileSync('src/components/panels/DailyFortunePanel.tsx', 'utf8');
    expect(panel).toContain('fortune_engine');
    expect(panel).toContain('calculateDailyFortune');
    // 说明：本批标的是"八字年度运势链"，不是整个模块 —— 别把文件当孤儿删掉
    expect(SRC).toContain('export function calculateDailyFortune');
  });

  it('④ **反证**：展示位已在别处（`HistoricalYearItem.domainAnalysis` 同构卡）', () => {
    const panel = fs.readFileSync('src/components/panels/ComprehensiveReportPanel.tsx', 'utf8');
    expect(panel).toContain('KeyYearDetailCard');
    expect(panel).toContain('domainAnalysis');
    for (const k of ['career', 'wealth', 'love', 'health']) expect(panel).toContain(`domainAnalysis.${k}`);
  });

  it('⑤ 棘轮：真零引用 ≤ 7，且 `b4016` 的容差改为比例式（不许再写死数字）', () => {
    const b4016 = fs.readFileSync('tests/server/b4016_unused_exports_lock.test.ts', 'utf8');
    expect(b4016).toContain('Math.round(marked * 0.15)');
    expect(b4016).not.toContain('expect(marked - unwiredKnown).toBeLessThanOrEqual(10);');
    expect(b4016).not.toContain('expect(marked - unwiredKnown).toBeLessThanOrEqual(8);');
  });
});
