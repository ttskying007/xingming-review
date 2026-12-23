/**
 * B1300 永久测试：七政域小儿关（命海卷二语证实装）
 *
 * 语源：《新刻星平總會命海全編》卷二或問体：「春命在酉，夏命子㸔，秋𭒡卯位，
 * 冬怕午安，此上安命，乃爲灾難……但忌三𡻕」。
 * 锁：①季节→忌宫表照录矩阵 ②命中/不中判定 ③条文转录保真 ④processor_natal
 * 接线一致性（chart 字段与 mingGongName/bazi.month.zhi 自洽）。
 */
import { describe, it, expect } from 'vitest';
import {
  QIZHENG_CHILDREN_GUAN_TABLE,
  QIZHENG_CHILDREN_GUAN_CLAUSE,
  evaluateQizhengChildrenGuan,
} from '../../src/engine/qizheng/qizheng_children_guan';
import { generateAstroChart } from '../../src/engine/processor_natal';

describe('B1300 七政域小儿关：季节→忌宫表照录', () => {
  it('四句口诀表（春酉/夏子/秋卯/冬午）', () => {
    expect(QIZHENG_CHILDREN_GUAN_TABLE).toEqual({ 春: '酉', 夏: '子', 秋: '卯', 冬: '午' });
  });

  it('条文转录保真（含忌三岁尾注）', () => {
    expect(QIZHENG_CHILDREN_GUAN_CLAUSE).toContain('春命在酉');
    expect(QIZHENG_CHILDREN_GUAN_CLAUSE).toContain('冬怕午安');
    expect(QIZHENG_CHILDREN_GUAN_CLAUSE).toContain('但忌三岁');
  });
});

describe('B1300 判定矩阵', () => {
  it('四季命中例', () => {
    expect(evaluateQizhengChildrenGuan('酉', '寅').hit).toBe(true); // 春命在酉
    expect(evaluateQizhengChildrenGuan('子', '午').hit).toBe(true); // 夏命在子
    expect(evaluateQizhengChildrenGuan('卯', '申').hit).toBe(true); // 秋忌卯位
    expect(evaluateQizhengChildrenGuan('午', '亥').hit).toBe(true); // 冬怕午安
  });

  it('同季不中/跨季不中', () => {
    expect(evaluateQizhengChildrenGuan('子', '寅').hit).toBe(false); // 春命在子不犯
    expect(evaluateQizhengChildrenGuan('酉', '酉').hit).toBe(false); // 秋命在酉（酉为春忌，非秋忌）
    expect(evaluateQizhengChildrenGuan('卯', '亥').hit).toBe(false); // 冬命在卯不犯
  });

  it('季节归属：月支三合判（辰=春/未=夏/戌=秋/丑=冬）', () => {
    expect(evaluateQizhengChildrenGuan('酉', '辰').hit).toBe(true);
    expect(evaluateQizhengChildrenGuan('子', '未').hit).toBe(true);
    expect(evaluateQizhengChildrenGuan('卯', '戌').hit).toBe(true);
    expect(evaluateQizhengChildrenGuan('午', '丑').hit).toBe(true);
  });

  it('结果结构含引证与诚实注记', () => {
    const r = evaluateQizhengChildrenGuan('酉', '卯');
    expect(r.season).toBe('春');
    expect(r.tabooPalace).toBe('酉');
    expect(r.mingGong).toBe('酉');
    expect(r.note).toContain('归纳');
    expect(r.note).toContain('不仲裁');
  });
});

describe('B1300 processor_natal 接线一致性', () => {
  // 案例 A：1984-06-15（甲子年庚午月）午月=夏，忌宫=子
  const chart = generateAstroChart('1984-06-15T12:00:00', 114.3, 30.6, {}, 'Asia/Shanghai', '男', '已婚');

  it('chart 携带 qizhengChildrenGuan 且与盘面自洽', () => {
    const g = chart.qizhengChildrenGuan!;
    expect(g).toBeDefined();
    expect(g.season).toBe('夏'); // 午月
    expect(g.mingGong).toBe(chart.mingGongName);
    expect(g.tabooPalace).toBe('子');
    expect(g.hit).toBe(chart.mingGongName === '子');
    expect(g.clause).toBe(QIZHENG_CHILDREN_GUAN_CLAUSE);
  });
});
