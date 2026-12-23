/**
 * 紫微测试夹具：最小合法 ZiweiChart（独立强度分层单测用）
 * 十二宫均布、全宫「庙」亮、夫妻宫带主星；大限 40-49 覆盖测试流年。
 */
import type { ZiweiChart } from '../../../src/engine/ziwei/ziwei_engine.ts';

export function makeZiweiChart(): ZiweiChart {
  const palaceNames = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '仆役', '官禄', '田宅', '福德', '父母'];
  const dizhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const palaces = Array.from({ length: 12 }, (_, i) => ({
    index: i,
    name: palaceNames[i],
    dizhi: dizhi[i],
    mainStars: i === 2 ? ['天同'] : i === 0 ? ['紫微'] : [],
    auxStars: i === 2 ? ['天魁'] : [],
    shaStars: i === 4 ? ['擎羊'] : [],
    miscStars: [],
    sihua: [],
    brightness: '庙',
  })) as ZiweiChart['palaces'];
  return {
    mingGong: 0,
    shenGong: 6,
    wuxingJu: 5,
    nayin: '水二局',
    mingGanzhi: '甲子',
    palaces,
    sihua: { lu: '紫微', quan: '天机', ke: '天梁', ji: '廉贞' },
    // 大限 40-49 落财帛宫（宫索引 4）：2026 年（1984 生，虚岁 43）命中该大限
    daxian: [{ startAge: 40, endAge: 49, palace: 4 }],
    score: 70,
    mingzhuStar: '贪狼',
    shenzhuStar: '火星',
    birthYear: 1984,
    yearGanzhi: '甲子',
    birthYearZhiIndex: 0,
  } as unknown as ZiweiChart;
}
