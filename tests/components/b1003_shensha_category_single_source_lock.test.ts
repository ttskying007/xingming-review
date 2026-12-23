/**
 * B1003 永久测试：神煞「吉凶分类」单一来源（B640）+ 本地名单偏差清零
 *
 * 由来（评分符号一致性审计）：`shensha_lib` 的 `category` 与
 * `BaziShenshaMap`（神煞图谱）自带的 `JISHEN`/`XIONGSHA` 名单**并行** ⇒ 出现分歧：
 *   · 「**桃花**」图组件列为**凶**，而 lib 为 `n001 · neutral`（score **+1**，异性缘旺）
 *   ⇒ 同一命盘在**面板**（按 lib 分类展示 5 类）与**图谱**（吉/凶/中 三值 + 计数）中
 *     吉凶判定不一致，图谱的凶计数被高估。
 *
 * 现口径：`categorize()` **优先**取 `SHENSHA_CATEGORY_BY_NAME`（lib 单一来源），
 * 仅当 lib 未收录（岁合/岁殿/岁驾/福星等图谱补充项）才回落到本地名单；
 * 本地名单已剔除与 lib 冲突的「桃花」。
 *
 * 另：审计确认 `category: 'neutral'` 且 **score 非零**（如 桃花+1 / 三奇+2 / 长生+1）
 * 系**有意设计**——极性由 `score` 承载（`isXiong = category==='xiong' || score<0`），
 * `neutral` 表示「非吉非凶之杂类」而非「零效应」，故**不得**据此改符号。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB, SHENSHA_CATEGORY_BY_NAME } from '../../src/engine/bazi/shensha_lib.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const compSrc = read('src/components/visualizations/BaziShenshaMap.tsx');

const setName = (name: string): Set<string> => {
  const m = new RegExp('const ' + name + ' = new Set\\(\\[([\\s\\S]*?)\\]\\);').exec(compSrc);
  return new Set([...(m?.[1] ?? '').matchAll(/"([^"]+)"/g)].map((x) => x[1]));
};

describe('B1003 神煞吉凶分类单一来源', () => {
  it('图谱分类优先取 lib（源码锁）', () => {
    expect(compSrc).toContain("import { SHENSHA_CATEGORY_BY_NAME } from \"../../engine/bazi/shensha_lib.ts\"");
    expect(compSrc).toContain('const lib = SHENSHA_CATEGORY_BY_NAME[name];');
    // lib 优先于本地名单：lib 分支必须出现在 JISHEN.has 之前
    const idxLib = compSrc.indexOf('const lib = SHENSHA_CATEGORY_BY_NAME[name];');
    const idxLocal = compSrc.indexOf('if (JISHEN.has(name)) return "ji";');
    expect(idxLib).toBeGreaterThan(-1);
    expect(idxLocal).toBeGreaterThan(idxLib);
  });

  it('桃花：lib 为 neutral（score +1），图谱不再列为凶', () => {
    expect(SHENSHA_CATEGORY_BY_NAME['桃花']).toBe('neutral');
    const def = SHENSHA_LIB.find((d) => d.name === '桃花')!;
    expect(def.id).toBe('n001');
    expect(def.score).toBe(1);
    expect(setName('XIONGSHA').has('桃花'), '桃花 不应再在 XIONGSHA 名单中').toBe(false);
  });

  it('本地名单与 lib 零冲突（吉名单不得含 lib 凶/中性；凶名单不得含 lib 吉/中性）', () => {
    const conflicts: string[] = [];
    for (const n of setName('JISHEN')) {
      const c = SHENSHA_CATEGORY_BY_NAME[n];
      if (c === 'neutral' || c === 'xiong') conflicts.push(`JISHEN:${n}=${c}`);
    }
    for (const n of setName('XIONGSHA')) {
      const c = SHENSHA_CATEGORY_BY_NAME[n];
      if (c === 'neutral' || c === 'ji') conflicts.push(`XIONGSHA:${n}=${c}`);
    }
    expect(conflicts).toEqual([]);
  });

  it('本地名单仅覆盖 lib 未收录名（回落用途，不得为空）', () => {
    const local = [...setName('JISHEN'), ...setName('XIONGSHA')];
    const notInLib = local.filter((n) => !SHENSHA_CATEGORY_BY_NAME[n]);
    // 图谱补充项（lib 未收录）应存在，说明回落分支有意义
    expect(notInLib.length).toBeGreaterThan(0);
    expect(notInLib).toContain('岁合');
  });

  it('neutral + 非零 score 为有意设计（不得据 category 改符号）', () => {
    const neutralSigned = SHENSHA_LIB.filter((d) => d.category === 'neutral' && (d.score ?? 0) !== 0);
    expect(neutralSigned.length).toBeGreaterThan(0);
    // 代表性样本：吉向（三奇/长生/桃花）与凶向（死/绝/伏吟）
    const byName = Object.fromEntries(SHENSHA_LIB.map((d) => [d.name, d]));
    expect(byName['三奇'].score).toBeGreaterThan(0);
    expect(byName['长生'].score).toBeGreaterThan(0);
    expect(byName['桃花'].score).toBeGreaterThan(0);
    expect(byName['死'].score).toBeLessThan(0);
    expect(byName['伏吟'].score).toBeLessThan(0);
    // 消费端极性判据（源码锁）
    const calc = read('src/engine/bazi/shensha_calc.ts');
    expect(calc).toContain("const isXiong = h.category === 'xiong' || (h.score ?? 0) < 0;");
  });
});
