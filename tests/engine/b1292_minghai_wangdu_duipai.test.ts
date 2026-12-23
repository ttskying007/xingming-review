/**
 * B1292 锁：《命海全编》卷一「七政旺宫星度歌」度级旺度落表对拍
 *
 * 语证：识典 HY1442《新刻星平总会命海全编》卷之首（万历辛亥积善堂刊本）：
 *   「日據白羊十九間，月入金牛第三度，土在天秤二十一，火居磨蝎四典七，
 *    水居女土三五中。金占雙魚必當室，不離七典十三前……木經巨蟹初入鬼」
 *   docs/gj/txt/minghai_quanbian_juan1_xingzong_qili.txt
 *
 * 诚实裁定（本锁固化）：
 * 1. 度级旺度为 B1292 新维度（此前引擎仅有宫级五歌 QIZHENG_MIAO_VERSES +
 *    度级怒表 XINGDU_NU_*，无度级旺度）。
 * 2. 《命海全编》为**单源**（霄鉴/大成/张果无逐度旺列），source 标 'minghai'
 *    不标 dual——单源语证照录不洗白。
 * 3. 度值语义诚实标注：太阳「十九間」取 19 度点无容差；金亥「不離七與十三前」
 *    有「前」字明示区间→[7,13)；木未「初入鬼」→[0,1)；火丑「四與七」/水巳
 *    「三五」两点/段两读不可仲裁，取点照录。
 * 4. 候选基础设施（B385/B395 先例），未接线任何行为链。
 */
import { describe, it, expect } from 'vitest';
import {
  MINGHAI_WANGDU_ANCHOR,
  MINGHAI_WANGDU_ENTRIES,
  isMinghaiWangDegree,
  getMiaoPalaces,
} from '../../src/engine/qizheng/qizheng_miao_table.ts';

describe('B1292 命海全编度级旺度表锁', () => {
  it('原文锚含关键句（OCR 讹字照录）', () => {
    expect(MINGHAI_WANGDU_ANCHOR).toContain('日據白羊十九間');
    expect(MINGHAI_WANGDU_ANCHOR).toContain('火居磨蝎四典七');
    expect(MINGHAI_WANGDU_ANCHOR).toContain('不離七典十三前');
    expect(MINGHAI_WANGDU_ANCHOR).toContain('木經巨蟹初入鬼');
  });

  it('七条目齐全且 palace 对应十二地支宫（白羊戌/金牛酉/天秤辰/磨蝎丑/女土巳/双鱼亥/巨蟹未）', () => {
    expect(MINGHAI_WANGDU_ENTRIES).toHaveLength(7);
    const byStar = Object.fromEntries(MINGHAI_WANGDU_ENTRIES.map((e) => [e.star, e]));
    expect(byStar['太阳'].palace).toBe('戌');
    expect(byStar['太阴'].palace).toBe('酉');
    expect(byStar['土星'].palace).toBe('辰');
    expect(byStar['火星'].palace).toBe('丑');
    expect(byStar['水星'].palace).toBe('巳');
    expect(byStar['金星'].palace).toBe('亥');
    expect(byStar['木星'].palace).toBe('未');
  });

  it('度值锁：日19/月3/土21/火4+7/水3+5/金[7,13)/木[0,1)', () => {
    const byStar = Object.fromEntries(MINGHAI_WANGDU_ENTRIES.map((e) => [e.star, e]));
    expect(byStar['太阳'].degrees).toEqual([19]);
    expect(byStar['太阴'].degrees).toEqual([3]);
    expect(byStar['土星'].degrees).toEqual([21]);
    expect(byStar['火星'].degrees).toEqual([4, 7]);
    expect(byStar['水星'].degrees).toEqual([3, 5]);
    expect(byStar['金星'].kind).toBe('range');
    expect(byStar['金星'].degrees).toEqual([7, 13]);
    expect(byStar['木星'].kind).toBe('range');
    expect(byStar['木星'].degrees).toEqual([0, 1]);
  });

  it('isMinghaiWangDegree 边界：金亥段 [7,13) 与木未初度 [0,1)', () => {
    expect(isMinghaiWangDegree('金星', '亥', 7)).toBe(true);
    expect(isMinghaiWangDegree('金星', '亥', 12.9)).toBe(true);
    expect(isMinghaiWangDegree('金星', '亥', 13)).toBe(false);
    expect(isMinghaiWangDegree('金星', '亥', 6.9)).toBe(false);
    expect(isMinghaiWangDegree('木星', '未', 0)).toBe(true);
    expect(isMinghaiWangDegree('木星', '未', 0.99)).toBe(true);
    expect(isMinghaiWangDegree('木星', '未', 1)).toBe(false);
  });

  it('isMinghaiWangDegree 点匹配：日戌19/火丑4与7/水巳3与5；无条目返回 false', () => {
    expect(isMinghaiWangDegree('太阳', '戌', 19)).toBe(true);
    expect(isMinghaiWangDegree('太阳', '戌', 18.5)).toBe(true); // round→19
    expect(isMinghaiWangDegree('太阳', '戌', 18.4)).toBe(false);
    expect(isMinghaiWangDegree('火星', '丑', 4)).toBe(true);
    expect(isMinghaiWangDegree('火星', '丑', 7)).toBe(true);
    expect(isMinghaiWangDegree('火星', '丑', 5)).toBe(false); // 4/7 为两点非段
    expect(isMinghaiWangDegree('水星', '巳', 3)).toBe(true);
    expect(isMinghaiWangDegree('水星', '巳', 5)).toBe(true);
    expect(isMinghaiWangDegree('罗睺', '卯', 5)).toBe(false); // 四余歌无逐度旺列
    expect(isMinghaiWangDegree('太阳', '午', 19)).toBe(false); // 宫不符
  });

  it('既有宫级五歌不受影响（回归 spot check）', () => {
    expect(getMiaoPalaces('太阳', 'rumiao')).toContain('戌');
    expect(getMiaoPalaces('太阴', 'chengwang')).toContain('酉');
  });
});
