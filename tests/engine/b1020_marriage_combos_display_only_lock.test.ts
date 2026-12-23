/**
 * B1020 永久测试：婚恋组合提示（display-only）—— 组合判语型条目的诚实实装
 *
 * 背景：`shensha_lib` 中 m014 / m018–m026 共 10 条为**组合判语型**，**无古籍起例**。
 * 语料批量检索（B1020）：
 *   · 「桃花犯主」见紫微典籍（跨系术语）；「官符/阴煞/二婚/淫乱」为零散单星定义或泛论；
 *   · 「妻星被合」「夫星被合」「比肩夺妻」「婚姻早合」「婚期迟延」**零命中**。
 * ⇒ 依红线 4 不臆造起例；依红线 3，以**注释型 + 不计分**方式承载 ⇒ 新增独立模块
 *   `bazi_marriage_combos.ts`（不进入 `shensha_calc` 计分链、不改 lib 的 na 状态）。
 *
 * 本测试锁定：① lib 侧这些条目**仍为 na**（未静默实装）；② 组合模块**未被计分链引用**；
 * ③ 各组合触发/不触发的边界；④ 每条命中均带 `source: 'developer_note'`（诚实标注）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { detectMarriageCombos, detectMarriageCombosFromChart, MARRIAGE_COMBO_IDS } from '../../src/engine/bazi/bazi_marriage_combos.ts';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ids = (hits: Array<{ id: string }>) => hits.map((h) => h.id).sort();

describe('B1020 婚恋组合提示（display-only）', () => {
  it('lib 侧组合判语条目维持 na（未静默实装）', () => {
    const NA_COMBO = ['m014', 'm018', 'm019', 'm020', 'm021', 'm022', 'm023', 'm024', 'm025', 'm026'];
    for (const id of NA_COMBO) {
      const def = SHENSHA_LIB.find((d) => d.id === id);
      expect(def, `${id} 应存在`).toBeTruthy();
      expect(def!.method, `${id} 维持 na（组合判语无古籍起例）`).toBe('na');
    }
    // 组合模块实装的是**独立提示通道**，不改变 lib 状态
    const lib = read('src/engine/bazi/shensha_lib.ts');
    expect(lib).toContain('婚恋组合系');
  });

  it('组合模块不进入计分链（display-only）', () => {
    const calc = read('src/engine/bazi/shensha_calc.ts');
    expect(calc).not.toContain('bazi_marriage_combos');
    expect(calc).not.toContain('detectMarriageCombos');
    const mod = read('src/engine/bazi/bazi_marriage_combos.ts');
    // 依赖**单向**：组合模块可读 calcShensha（取神煞名），但计分模块**不得**反向引用组合模块
    expect(mod).toContain("from './shensha_calc.ts'");
    expect(mod).toContain("source: 'developer_note'");
    expect(calc).not.toContain("bazi_marriage_combos");
  });

  it('m018 官符桃花：官符 + 桃花 同现才触发', () => {
    expect(ids(detectMarriageCombos({ shenshaNames: ['官符', '桃花'] }))).toContain('m018');
    expect(ids(detectMarriageCombos({ shenshaNames: ['官符'] }))).not.toContain('m018');
    expect(ids(detectMarriageCombos({ shenshaNames: ['桃花'] }))).not.toContain('m018');
  });

  it('m022 男女淫乱：咸池 + 红艳 同现才触发', () => {
    expect(ids(detectMarriageCombos({ shenshaNames: ['咸池', '红艳'] }))).toContain('m022');
    expect(ids(detectMarriageCombos({ shenshaNames: ['咸池'] }))).not.toContain('m022');
  });

  it('m020/m021 妻星/夫星被合：按调用方传入的合关系触发', () => {
    expect(ids(detectMarriageCombos({ shenshaNames: [], spouseStarCombined: { wealthStarCombined: true } }))).toEqual(['m020']);
    expect(ids(detectMarriageCombos({ shenshaNames: [], spouseStarCombined: { officerStarCombined: true } }))).toEqual(['m021']);
    expect(ids(detectMarriageCombos({ shenshaNames: [], spouseStarCombined: {} }))).toEqual([]);
  });

  it('m026 比肩夺妻：比劫≥2 且 财星≤1 才触发（边界两侧各验）', () => {
    expect(ids(detectMarriageCombos({ shenshaNames: [], tenGodCounts: { 比肩: 2, 正财: 1 } }))).toContain('m026');
    expect(ids(detectMarriageCombos({ shenshaNames: [], tenGodCounts: { 劫财: 1, 比肩: 1, 偏财: 1 } }))).toContain('m026');
    // 财星足 → 不触发
    expect(ids(detectMarriageCombos({ shenshaNames: [], tenGodCounts: { 比肩: 2, 正财: 2 } }))).not.toContain('m026');
    // 比劫不足 → 不触发
    expect(ids(detectMarriageCombos({ shenshaNames: [], tenGodCounts: { 比肩: 1, 正财: 0 } }))).not.toContain('m026');
  });

  it('诚实标注与清单：每条命中 source=developer_note；实装清单固定', () => {
    const hits = detectMarriageCombos({
      shenshaNames: ['官符', '桃花', '咸池', '红艳'],
      tenGodCounts: { 比肩: 3, 正财: 0 },
      spouseStarCombined: { wealthStarCombined: true, officerStarCombined: true },
    });
    expect(hits.length).toBe(5);
    for (const h of hits) {
      expect(h.source).toBe('developer_note');
      expect(h.note.length).toBeGreaterThan(4);
      expect(h.components.length).toBeGreaterThan(0);
    }
    expect([...MARRIAGE_COMBO_IDS].sort()).toEqual(['m018', 'm020', 'm021', 'm022', 'm026'].sort());
    // 提示文本不得含「必」「定主」等断言式措辞（避免把组合提示当断定）
    for (const h of hits) expect(h.note).not.toMatch(/必|定主|定然/);
  });

  it('引擎入口 detectMarriageCombosFromChart：真实命盘跑通且输出契约成立', () => {
    const chart = calculateBazi('1984-12-10 10:00:00', 116.4, 39.9, 'Asia/Shanghai', '男', true);
    const hits = detectMarriageCombosFromChart(chart);
    expect(Array.isArray(hits)).toBe(true);
    for (const h of hits) {
      expect(h.source).toBe('developer_note');
      expect(MARRIAGE_COMBO_IDS).toContain(h.id as (typeof MARRIAGE_COMBO_IDS)[number]);
      expect(h.components.length).toBeGreaterThan(0);
      expect(h.note).not.toMatch(/必|定主|定然/);
    }
  }, 30000);

  it('接线锁：BaziPanel 展示组合提示且标注「非古籍起例」', () => {
    const panel = read('src/components/panels/BaziPanel.tsx');
    expect(panel).toContain("from \"../../engine/bazi/bazi_marriage_combos.ts\"");
    expect(panel).toContain('detectMarriageCombosFromChart(chart)');
    expect(panel).toContain('婚恋组合提示');
    expect(panel).toContain('开发者组合判定（非古籍起例，仅供参考）');
  });
});
