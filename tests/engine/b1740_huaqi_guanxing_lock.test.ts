/**
 * B1740 三命通会论十干化气段锁（@sanming_tonghui.txt L381-400）
 * 覆盖：①五化格官星喜忌语证补入 description（低风险展示层实装）；
 * ②登记锁：月令口径分歧（三命三合局+次月亦化 vs 主干滴天髓得令）不混装；
 * ③登记锁：间之字妬合（L390 与 L392-396 两说分歧）不实装；受气临官（寿元域）不实装。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B1740 化气官星喜忌（《三命通会》论十干化气）', () => {
  const src = readFileSync(new URL('../../src/engine/bazi/bazi_patterns.ts', import.meta.url), 'utf-8');

  it('五化格 description 含官星喜忌语证', () => {
    expect(src).toContain('切要火为官，故喜丙丁巳午');           // 乙庚
    expect(src).toContain('切要土为官，得辰戌丑未');             // 丙辛
    expect(src).toContain('切要庚辛申酉为官');                   // 丁壬
    expect(src).toContain('切要壬癸亥子为官');                   // 戊癸
    expect(src).toContain('喜戊辰时生四季月其土成象');           // 甲己成象句
  });

  it('B1740 标记齐备（5 处）', () => {
    expect((src.match(/B1740/g) || []).length).toBe(5);
  });

  it('登记锁：月令口径分歧不混装——主干化格月令仍为滴天髓口径，无三命三合局次月支混入', () => {
    // 甲己格月份数组不得含午（「其次午月亦化」属三命三合局口径，主干滴天髓口径不采）
    const jiaJiBlock = src.slice(src.indexOf("name: '甲己化土格'"), src.indexOf("name: '乙庚化金格'"));
    expect(jiaJiBlock).toContain("['辰', '戌', '丑', '未'].includes(chart.month.zhi)");
    expect(jiaJiBlock).not.toContain("'辰', '戌', '丑', '未', '午'");
  });

  it('登记锁：间之字妬合未实装（两说分歧不臆造）', () => {
    expect(src).not.toContain('间之则不化');
    expect(src).not.toContain('妬合间字');
  });
});
