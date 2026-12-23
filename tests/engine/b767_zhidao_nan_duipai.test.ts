import { describe, it, expect } from 'vitest';
import {
  ZHIDAO_NAN_YUELI,
  ZHIDAO_NAN_BASIS,
  getZhidaoNanStar,
} from '../../src/engine/qizheng/zhangguo_yueshen.ts';

/**
 * B767：值难补建对拍守门（原「未实装三项」之一消账）
 *
 * 权威锚：《张果星宗》值难月例口诀（docs/gj/txt/zhangguo_xingzong.txt）：
 * 「正二太阳三四月，五六火罗君莫说。七八水孛更为灾，九十木气为难绝。
 *   十一十二怕金星，此是神仙真口诀。」
 * 注：「正二月生人，以太阳为值难，忌见他煞尤凶。」
 */
describe('B767 值难月例表对拍（张果星宗口诀逐字）', () => {
  it('六组月例逐字锚：主星+余气+原文', () => {
    expect(ZHIDAO_NAN_YUELI).toHaveLength(6);
    expect(ZHIDAO_NAN_YUELI[0]).toMatchObject({ months: [1, 2], star: '太阳', raw: '正二太阳' });
    expect(ZHIDAO_NAN_YUELI[1]).toMatchObject({ months: [3, 4], star: '太阴', raw: '三四月' });
    expect(ZHIDAO_NAN_YUELI[2]).toMatchObject({ months: [5, 6], star: '火星', yuqi: '罗', raw: '五六火罗君莫说' });
    expect(ZHIDAO_NAN_YUELI[3]).toMatchObject({ months: [7, 8], star: '水星', yuqi: '孛', raw: '七八水孛更为灾' });
    expect(ZHIDAO_NAN_YUELI[4]).toMatchObject({ months: [9, 10], star: '木星', yuqi: '气', raw: '九十木气为难绝' });
    expect(ZHIDAO_NAN_YUELI[5]).toMatchObject({ months: [11, 12], star: '金星', raw: '十一十二怕金星' });
  });

  it('逐月覆盖 1-12 无缝', () => {
    const covered = new Set(ZHIDAO_NAN_YUELI.flatMap((e) => e.months));
    expect([...covered].sort((a, b) => a - b)).toEqual([1,2,3,4,5,6,7,8,9,10,11,12]);
  });

  it('getZhidaoNanStar：正月太阳（原文注例）、三月太阴、五月火、十一金', () => {
    expect(getZhidaoNanStar(1)).toBe('太阳');
    expect(getZhidaoNanStar(2)).toBe('太阳');
    expect(getZhidaoNanStar(3)).toBe('太阴');
    expect(getZhidaoNanStar(5)).toBe('火星');
    expect(getZhidaoNanStar(7)).toBe('水星');
    expect(getZhidaoNanStar(9)).toBe('木星');
    expect(getZhidaoNanStar(11)).toBe('金星');
  });

  it('诚实降级：非法月返回空串', () => {
    expect(getZhidaoNanStar(0)).toBe('');
    expect(getZhidaoNanStar(13)).toBe('');
  });

  it('语料锚注记固化', () => {
    expect(ZHIDAO_NAN_BASIS).toContain('正二太阳三四月');
    expect(ZHIDAO_NAN_BASIS).toContain('十一十二怕金星');
    expect(ZHIDAO_NAN_BASIS).toContain('以太阳为值难');
  });
});
