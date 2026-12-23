/**
 * B270 地下/人中三奇补挂对拍测试
 *
 * 语料锚：
 * - 三型干组与序次：三车一览 @19690 与兰台妙选 @2976（天上=乙丙丁 / 地下=甲戊庚 / 人中=壬癸辛）
 *   vs 渊海子平/神峰通考（天上=甲戊庚 / 地下=乙丙丁）——三书冠名互倒，B268 已注记裁决：
 *   序次取珞琭子律（三命通会 @23213 引：乙丙丁=贵人干德配支相连 / 甲戊庚=贵人同临丑未 / 辛壬癸=联珠相生），
 *   引擎 sanqiHit 序次不变（乙丙丁/甲戊庚/辛壬癸），仅命名按 n017 现行归属延续。
 * - 命理探源（三奇章）：「若遇三奇顺布，皆主大贵」；三奇要顺排不欲倒乱。
 * - 引擎侧：sanqiHit 自建库时即支持三型（tianshang/dixia/renzhong），lib 仅 n017 挂天上型，
 *   地下/人中两型零条目挂载为历史缺口（B268 扫描确证），本批补挂 n039/n040。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

function input(p: { y: [string, string]; m: [string, string]; d: [string, string]; h: [string, string] }): ShenshaCalcInput {
  return {
    yearGan: p.y[0], yearZhi: p.y[1],
    monthGan: p.m[0], monthZhi: p.m[1],
    dayGan: p.d[0], dayZhi: p.d[1],
    hourGan: p.h[0], hourZhi: p.h[1],
  } as ShenshaCalcInput;
}

const hasId = (r: ShenshaResult[], id: string): boolean => r.some((x) => x.id === id && x.dim === 'natal');
const hasAny = (r: ShenshaResult[], ids: string[]): boolean => ids.some((id) => hasId(r, id));

describe('B270 地下三奇（甲戊庚顺排）', () => {
  it('年月日顺排 命中 n039', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['戊', '辰'] as [string, string],
      d: ['庚', '午'] as [string, string], h: ['丙', '寅'] as [string, string],
    }));
    expect(hasId(r, 'n039')).toBe(true);
    expect(hasId(r, 'n040')).toBe(false);
  });

  it('月日时顺排 命中 n039', () => {
    const r = calcShensha(input({
      y: ['壬', '子'], m: ['甲', '寅'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['庚', '午'] as [string, string],
    }));
    expect(hasId(r, 'n039')).toBe(true);
  });

  it('倒排（庚戊甲）不命中——三奇要顺不欲倒乱', () => {
    const r = calcShensha(input({
      y: ['庚', '午'], m: ['戊', '辰'] as [string, string],
      d: ['甲', '子'] as [string, string], h: ['壬', '申'] as [string, string],
    }));
    expect(hasId(r, 'n039')).toBe(false);
    expect(hasId(r, 'n040')).toBe(false);
  });

  it('缺一干不命中（甲庚无戊）', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['丙', '寅'] as [string, string],
      d: ['庚', '午'] as [string, string], h: ['壬', '申'] as [string, string],
    }));
    expect(hasId(r, 'n039')).toBe(false);
  });
});

describe('B270 人中三奇（辛壬癸顺排，珞琭子联珠相生序）', () => {
  it('年月日顺排 命中 n040', () => {
    const r = calcShensha(input({
      y: ['辛', '丑'], m: ['壬', '辰'] as [string, string],
      d: ['癸', '卯'] as [string, string], h: ['甲', '子'] as [string, string],
    }));
    expect(hasId(r, 'n040')).toBe(true);
    expect(hasId(r, 'n039')).toBe(false);
  });

  it('月日时顺排 命中 n040', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['辛', '未'] as [string, string],
      d: ['壬', '申'] as [string, string], h: ['癸', '酉'] as [string, string],
    }));
    expect(hasId(r, 'n040')).toBe(true);
  });

  it('渊海歌诀异序说（壬癸辛）顺排不命中——序次锁定辛壬癸', () => {
    const r = calcShensha(input({
      y: ['壬', '子'], m: ['癸', '亥'] as [string, string],
      d: ['辛', '卯'] as [string, string], h: ['甲', '午'] as [string, string],
    }));
    expect(hasId(r, 'n040')).toBe(false);
  });

  it('倒排（癸壬辛）不命中', () => {
    const r = calcShensha(input({
      y: ['癸', '卯'], m: ['壬', '辰'] as [string, string],
      d: ['辛', '巳'] as [string, string], h: ['丙', '寅'] as [string, string],
    }));
    expect(hasId(r, 'n040')).toBe(false);
  });
});

describe('B270 三型互斥与既有 n017 共存', () => {
  it('n017 天上三奇（乙丙丁）不受本批影响', () => {
    const r = calcShensha(input({
      y: ['乙', '巳'], m: ['丙', '戌'] as [string, string],
      d: ['丁', '未'] as [string, string], h: ['庚', '子'] as [string, string],
    }));
    expect(hasId(r, 'n017')).toBe(true);
    expect(hasId(r, 'n039')).toBe(false);
    expect(hasId(r, 'n040')).toBe(false);
  });

  it('score：三型各 2 分', () => {
    const r1 = calcShensha(input({
      y: ['甲', '子'], m: ['戊', '辰'] as [string, string],
      d: ['庚', '午'] as [string, string], h: ['丙', '寅'] as [string, string],
    }));
    const r2 = calcShensha(input({
      y: ['辛', '丑'], m: ['壬', '辰'] as [string, string],
      d: ['癸', '卯'] as [string, string], h: ['甲', '子'] as [string, string],
    }));
    expect(r1.find((x) => x.id === 'n039')!.score).toBe(2);
    expect(r2.find((x) => x.id === 'n040')!.score).toBe(2);
  });
});
