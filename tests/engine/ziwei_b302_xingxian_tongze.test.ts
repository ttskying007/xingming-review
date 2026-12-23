/**
 * B302-fs 行限古籍同步模块对拍（ziwei_xingxian_tongze.ts）
 *
 * 验证《紫微斗数全书》第350/352/353/355 篇通则条文经同步模块正确接线：
 *   - 生年忌诀按生年地支索引映射（12 支全覆盖、互不缺席）
 *   - 大限总纲按星情分层（吉众无煞/煞伴/陷地凶凑）
 *   - 羊陀迭并/七杀重逢按大限宫星曜触发
 *   - 五行局宫歌按五行局数附注
 * 全部条文须与 ziwei_passages zw_xx_* 原文逐字一致（不得改写）。
 */
import { describe, it, expect } from 'vitest';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  getBirthYearJijue,
  getDayunGeneralPassages,
  getYangtuoQishaPassages,
  getWuxingJuGonge,
  getXingxianTongze,
} from '../../src/engine/ziwei/ziwei_xingxian_tongze';
import ziweiPassages from '../../src/engine/classics/ziwei_passages';

/** 最小 ZiweiChart 构造（同步模块仅消费 birthYearZhiIndex/wuxingJu） */
function mk(yearZhi: number, ju: number): ZiweiChart {
  return {
    mingGong: 0, shenGong: 0, wuxingJu: ju, nayin: '', mingGanzhi: '',
    palaces: [], sihua: { lu: '', quan: '', ke: '', ji: '' }, daxian: [],
    score: 0, mingzhuStar: '', shenzhuStar: '',
    birthYearZhiIndex: yearZhi,
  } as unknown as ZiweiChart;
}

const textOf = (id: string) => ziweiPassages.find((p) => p.id === id)!.text;

describe('B302-fs 行限同步模块', () => {
  it('生年忌诀：12 地支均能取到忌诀条文且原文与 zw_xx 一致', () => {
    for (let z = 0; z < 12; z++) {
      const ps = getBirthYearJijue(mk(z, 3));
      expect(ps.length, `地支索引 ${z} 应有忌诀`).toBeGreaterThan(0);
      for (const p of ps) {
        expect(p.text).toBe(textOf(p.id));
        expect(p.chapter.length).toBeGreaterThan(0);
      }
    }
    // 抽查映射正确性
    expect(getBirthYearJijue(mk(0, 3)).map((p) => p.id)).toContain('zw_xx_013'); // 子忌寅申
    expect(getBirthYearJijue(mk(8, 3)).map((p) => p.id)).toContain('zw_xx_017'); // 申忌火铃
    expect(getBirthYearJijue(mk(10, 3)).map((p) => p.id)).toContain('zw_xx_019'); // 戌忌羊陀+辰戌罗网
    expect(getBirthYearJijue(mk(4, 3)).map((p) => p.id)).toContain('zw_xx_016'); // 辰忌天罗
  });

  it('birthYearZhiIndex 缺失时返回空（不臆测生年支）', () => {
    const c = mk(0, 3);
    (c as { birthYearZhiIndex?: number }).birthYearZhiIndex = undefined;
    expect(getBirthYearJijue(c)).toEqual([]);
  });

  it('大限总纲分层：吉众无煞给昌曲断；煞伴补并夹+可解；总纲两句恒给', () => {
    const ji = getDayunGeneralPassages({ majorStars: ['紫微', '天同'], evilStars: [], score: 80 });
    expect(ji.map((p) => p.id)).toContain('zw_xx_001');
    expect(ji.map((p) => p.id)).toContain('zw_xx_004');
    expect(ji.map((p) => p.id)).not.toContain('zw_xx_005');
    const xiong = getDayunGeneralPassages({ majorStars: ['廉贞'], evilStars: ['擎羊', '火星'], score: 35 });
    expect(xiong.map((p) => p.id)).toContain('zw_xx_005');
    expect(xiong.map((p) => p.id)).toContain('zw_xx_006');
    // 原文逐字一致
    for (const p of [...ji, ...xiong]) expect(p.text).toBe(textOf(p.id));
  });

  it('羊陀迭并/七杀重逢：evilStars 见羊陀、majorStars 见七杀时触发；阴骘延寿随之', () => {
    expect(getYangtuoQishaPassages({ majorStars: ['紫微'], evilStars: ['擎羊'] }).map((p) => p.id))
      .toEqual(['zw_xx_010', 'zw_xx_012']);
    expect(getYangtuoQishaPassages({ majorStars: ['七杀'], evilStars: [] }).map((p) => p.id))
      .toEqual(['zw_xx_011', 'zw_xx_012']);
    expect(getYangtuoQishaPassages({ majorStars: ['天机'], evilStars: ['火星'] })).toEqual([]);
    // 火铃空劫不触发迭并
    expect(getYangtuoQishaPassages({ majorStars: [], evilStars: ['陀罗', '地空'] }).map((p) => p.id))
      .toContain('zw_xx_010');
  });

  it('五行局宫歌：五种局数均返回歌诀且附注本命局五行；非法局返回 null', () => {
    for (const ju of [2, 3, 4, 5, 6]) {
      const g = getWuxingJuGonge(mk(0, ju));
      expect(g, `局数 ${ju}`).toBeTruthy();
      expect(g!.text).toBe(textOf('zw_xx_022'));
      expect(g!.interp).toContain('局');
    }
    expect(getWuxingJuGonge(mk(0, 9))).toBeNull();
  });

  it('一步式汇总：顺序为忌诀→总纲→羊陀七杀→宫歌，全部原文直录', () => {
    const all = getXingxianTongze(mk(0, 2), { majorStars: ['七杀'], evilStars: ['擎羊'], score: 40 });
    const ids = all.map((p) => p.id);
    expect(ids[0]).toBe('zw_xx_013');        // 子年生忌诀居首
    expect(ids).toContain('zw_xx_001');      // 大限总纲
    expect(ids).toContain('zw_xx_010');      // 羊陀迭并
    expect(ids).toContain('zw_xx_011');      // 七杀重逢
    expect(ids[ids.length - 1]).toBe('zw_xx_022'); // 宫歌殿后
    // 无重复
    expect(new Set(ids).size).toBe(ids.length);
    // 全部与条文库逐字一致
    for (const p of all) expect(p.text).toBe(textOf(p.id));
  });
});
