/**
 * B3865 — 皇极/大运流月/lifecycle：缺数据被算成「比和 +10 / 同气 +8 / 比和」
 *
 * 第四批同类（B3863/B3864 之后）。四处：
 * ①`huangji_engine.ts` 卦际生克：两侧 `TRIGRAM_ELEMENT[..] || '土'` ⇒ 都缺失判「比和 **+10**」；
 * ②`huangji_dayun.ts` 月令：`seasonMap[month] || '土'` ⇒ **月份越界**也判「同气 +8」；
 * ③`huangji_monthly.ts` 月支：`MONTH_DIZHI[month] || '丑'` + `DIZHI_ELEMENT || '土'` ⇒ 同上；
 * ④`lifecycle_engine.ts` 天干关系：两侧 `TIANGAN_WUXING[..] || '木'` ⇒ 都缺失判「比和」。
 * 现统一：先判可解析，缺/越界 ⇒ **不加不减**且结论写「无法判定」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { FALLBACK_CMP_BASELINE_EXPECTED, FALLBACK_CMP_BASELINE_SOURCE } from '../fixtures/fallback_cmp_baseline';

const HJ_ENGINE = fs.readFileSync('src/engine/huangji/huangji_engine.ts', 'utf8');
const HJ_DAYUN = fs.readFileSync('src/engine/huangji/huangji_dayun.ts', 'utf8');
const HJ_MONTHLY = fs.readFileSync('src/engine/huangji/huangji_monthly.ts', 'utf8');
const LIFE = fs.readFileSync('src/engine/lifecycle_engine.ts', 'utf8');

describe('B3865 缺数据/越界不许算成加分', () => {
  it('锁1：卦际生克先判两侧解析成功，缺失 ⇒ 0 分 + 无法判定', () => {
    expect(HJ_ENGINE).toContain('const elemARaw = TRIGRAM_ELEMENT[guaA.upperTrigram];');
    expect(HJ_ENGINE).toContain('if (!elemARaw || !elemBRaw) {');
    const i = HJ_ENGINE.indexOf('if (!elemARaw || !elemBRaw) {');
    const j = HJ_ENGINE.indexOf('if (elemA === elemB) return { score: 10', i);
    expect(j).toBeGreaterThan(i); // 无法判定分支必须在 +10 之前
    expect(HJ_ENGINE.slice(i, j)).toContain('score: 0');
  });

  it('锁2：大运月令越界返回 0（不再兜底成「土」判同气 +8）', () => {
    // B3923 迁移：实现收敛到 `huangji_season.ts`（单一真源）；大运侧改为 import。
    const season = fs.readFileSync('src/engine/huangji/huangji_season.ts', 'utf8');
    expect(season).toContain('const seasonElement = SEASON_ELEMENT_BY_MONTH[month];');
    expect(season).toContain('if (!seasonElement) return 0;');
    expect(HJ_DAYUN).toContain("from './huangji_season'");
    // 注释里会提到旧写法，所以只看**代码行**（同一个坑在 B3834/B3857 都踩过）
    const codeLines = HJ_DAYUN.split(String.fromCharCode(10)).filter((l) => {
      const s2 = l.trim();
      return !s2.startsWith('*') && !s2.startsWith('//');
    }).join(String.fromCharCode(10));
    expect(codeLines).not.toContain("seasonMap[month] || '土'");
  });

  it('锁3：流月月支/五行缺表返回 0（不再兜底成「丑/土」）', () => {
    expect(HJ_MONTHLY).toContain('const monthDz = MONTH_DIZHI[month];');
    expect(HJ_MONTHLY).toContain('if (!monthDz) return 0;');
    expect(HJ_MONTHLY).toContain('if (!monthElement) return 0;');
    expect(HJ_MONTHLY).not.toContain("MONTH_DIZHI[month] || '丑'");
  });

  it('锁4：lifecycle 天干关系缺数据写「无法判定」，不再落「比和」', () => {
    expect(LIFE).toContain('if (!el1Raw || !el2Raw) wuxingRel = "无法判定";');
    expect(LIFE).toContain('else if (ELEMENT_GEN[el1] === el2) wuxingRel = "我生";');
  });

  it('锁5：棘轮已清零（B3868 起基线 0）', () => {
    const gate = fs.readFileSync('scripts/audit_fallback_comparisons.mjs', 'utf8');
    expect(gate).toContain(FALLBACK_CMP_BASELINE_SOURCE);
    expect(gate).toContain('B3865');
  });
});
