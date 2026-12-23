/**
 * B1775 通会神煞总论段收尾核查锁（诚实登记批）：
 * 红艳煞/桃花煞（咸池）主干已有结构化实装；临官遇劫桃花/返吟遇枭短寿为单句
 * 组合格（短寿句敏感）登记不实装；煞中包煞/力停争战/四生四旺属格局论歌诀非结构化煞。
 * 通会「总论诸神煞」段（~L98600-101800）至此全段核查完毕。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const CALC = readFileSync('src/engine/bazi/shensha_calc.ts', 'utf-8');
const LIB = readFileSync('src/engine/bazi/shensha_lib.ts', 'utf-8');

describe('B1775 神煞总论段收尾核查锁', () => {
  it('红艳煞主干实装（hongyan 映射表）', () => {
    expect(CALC).toContain('hongyan:');
    expect(CALC).toContain('红艳煞');
  });

  it('桃花煞（咸池）主干实装（x038 + m003）', () => {
    expect(LIB).toContain("id: 'x038', name: '咸池'");
    expect(LIB).toContain('咸池桃花');
  });

  it('敏感单句组合登记：短寿/好酒色句不入 src 输出', () => {
    const LIB_NO_OUT = LIB.includes('短寿煞') === false;
    expect(LIB_NO_OUT || !/短寿煞.*canScore:\s*true/.test(LIB)).toBe(true);
    expect(CALC).not.toContain('返吟遇枭');
  });
});
