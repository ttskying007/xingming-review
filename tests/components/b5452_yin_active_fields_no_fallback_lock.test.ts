/**
 * B5452 —— 四象/明堂/龙法/乐鬼详情在 activePoint 缺字段时仍回落主穴
 *
 * B5450/B5451 修了水口/朝案；同类还有 fourSymbols/mingTang/dragonFeatures/leShanDetail/guiShanDetail。
 * 有 activePoint 时字段缺失应显示「无」，不能搬主穴的。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5452 activePoint 字段不跨穴回落', () => {
  it('① 五处改为 activePoint ? active… : details…', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    for (const marker of [
      'activePoint ? activeFourSymbols :',
      'activePoint ? activePoint.leShanDetail :',
      'activePoint ? activePoint.guiShanDetail :',
      'activePoint ? activeMingTang :',
      'activePoint ? activeDragonFeatures :',
    ]) expect(src).toContain(marker);
  });
});
