/**
 * B1314 永久测试：命海卷八天元一字/天元一气诗断纯标注登记
 * 语源：docs/gj/txt/minghai_quanbian_juan8.txt @21097（B1297 落盘）。
 */
import { describe, it, expect } from 'vitest';
import {
  MINGHAI_JUAN8_TIANYUAN_VERSES,
  getTianyuanVerses,
} from '../../src/engine/bazi/bazi_minghai_juan8_verses';
import { getAllPatternDefinitions } from '../../src/engine/bazi/bazi_patterns';

describe('B1314 天元诗断登记', () => {
  it('九诗全收：天元一字 4 + 天元一气 5，映射目标格存在', () => {
    expect(getTianyuanVerses('天元一字')).toHaveLength(4);
    expect(getTianyuanVerses('天元一气')).toHaveLength(5);
    expect(MINGHAI_JUAN8_TIANYUAN_VERSES).toHaveLength(9);
    const defs = getAllPatternDefinitions().map((p) => p.name);
    for (const v of MINGHAI_JUAN8_TIANYUAN_VERSES) {
      expect(defs, `${v.patternName} 应已实装`).toContain(v.patternName);
    }
  });

  it('诗锚句照录：土基申酉/四重陽水四重寅/金龍變化/見子衝來', () => {
    const all = MINGHAI_JUAN8_TIANYUAN_VERSES.map((v) => v.verse).join('|');
    expect(all).toContain('申酉二支爲格局');
    expect(all).toContain('四重陽水四重寅');
    expect(all).toContain('金龍變化春三月');
    expect(all).toContain('見子衝來没柰何');
  });

  it('五干例键序：壬寅/辛卯/庚辰/己巳/戊午（对应卷八分列条）', () => {
    expect(getTianyuanVerses('天元一气').map((v) => v.key)).toEqual(
      ['壬寅', '辛卯', '庚辰', '己巳', '戊午'],
    );
  });

  it('纯标注（红线 3/4）：无 check/hit/score 字段且不入 patterns', () => {
    for (const v of MINGHAI_JUAN8_TIANYUAN_VERSES) {
      expect('check' in v).toBe(false);
      expect('hit' in v).toBe(false);
    }
    // 诗断不得作为独立格注册
    const defs = getAllPatternDefinitions().map((p) => p.name);
    expect(defs).not.toContain('天元一字格');
  });
});
