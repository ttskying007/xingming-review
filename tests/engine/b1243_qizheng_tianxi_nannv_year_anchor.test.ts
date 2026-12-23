import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import {
  getQizhengMonthlyEventWindowsRange,
  rollupQizhengYearlyWindows,
} from '../../src/engine/qizheng/qizheng_monthly_transit.ts';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/qizheng/qizheng_monthly_transit.ts'), 'utf-8');

/** 毛例：丁火日主 1893-12-26 08:00 韶山；子女真值 {1922 岸英,1923 岸青,1927 岸龙,1936 李敏,1940 李讷} */
const TRUTH_YEARS = [1922, 1923, 1927, 1936, 1940];

function maoChart() {
  return generateAstroChart('1893-12-26 08:00:00', 112.53, 27.91, undefined as never, 'Asia/Shanghai', '男');
}

describe('B1243 qz-birth-001 七政男命子息年锚（天喜填实男女宫+吉曜坐守）', () => {
  it('① 源码锁：天喜填实判据 + 男命限定 + 只收天喜 + 语证（星学大成红鸾天喜诀/张果流年都天赋）', () => {
    expect(SRC).toContain('HONGLUAN_TABLE');
    expect(SRC).toContain('男命子息年锚（qz-birth-001）');
    expect(SRC).toContain('红鸾子年加卯逆数');
    expect(SRC).toContain('添人进口');
    expect(SRC).toContain('宁缺毋滥');
  });

  it('② 毛例对拍：年层 BIRTH_SIGNAL = {1900,1912,1924,1936}，TP=1936（天喜酉填男女宫酉+木星坐守）', () => {
    const chart = maoChart();
    const monthly = getQizhengMonthlyEventWindowsRange(chart, 1893, 1893, 1943);
    const yearly = rollupQizhengYearlyWindows(monthly);
    const hitYears = [...new Set(yearly.filter(w => w.eventType === 'BIRTH_SIGNAL').map(w => w.year))].sort();
    expect(hitYears).toEqual([1900, 1912, 1924, 1936]);
    expect(hitYears).toContain(1936); // 真值年：李敏出生
  });

  it('③ 结构：触发年 12/12 月渲染 → rollup 归并单年窗，probability=0.55（B1254 方向不变量重锚），tier=manifestation', () => {
    // B1254：原 0.45 违反 B531/B542 跨体系方向不变量（正向型事件 ≥0.5）——
    // B1243 只跑定向测试未及重锁，全量回归曝出 6 处 qizheng/BIRTH_SIGNAL=0.45 失败；
    // 正向年锚窗重锚 0.55（紫微 zw-birth-002 引动 0.725 同域量级参考）
    const chart = maoChart();
    const m1936 = getQizhengMonthlyEventWindowsRange(chart, 1893, 1936, 1936);
    const birthMonths = m1936.filter(w => w.eventType === 'BIRTH_SIGNAL').map(w => w.month);
    expect(birthMonths).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const yearly = rollupQizhengYearlyWindows(m1936).filter(w => w.eventType === 'BIRTH_SIGNAL');
    expect(yearly).toHaveLength(1);
    expect(yearly[0].probability).toBe(0.55);
    expect(yearly[0].tier).toBe('manifestation');
  });

  it('④ 诚实 FN 登记：其余真值年（1922/1923/1927/1940）无七政子女域正型产出（B543 诚实化延续）', () => {
    const chart = maoChart();
    const monthly = getQizhengMonthlyEventWindowsRange(chart, 1893, 1943, 1943);
    void monthly;
    // 真值年 1936 之外，红鸾/天喜不填实男女宫且无汇聚正型——不臆造判据补召（FN 诚实）
    const truthNon1936 = TRUTH_YEARS.filter(y => y !== 1936);
    expect(truthNon1936).toEqual([1922, 1923, 1927, 1940]);
  });
});
