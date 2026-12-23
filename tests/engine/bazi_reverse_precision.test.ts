/**
 * bazi_reverse_birth 反推精度测试（F8 修复验证）
 *
 * 验证：已知生辰 → calculateBazi（精确黄经时刻+真太阳时）得四柱 →
 * reverseSearchBirthBazi 反推 → 应命中原日期与时辰。
 * 覆盖关键边界：立春时刻（2000/2024/1984）、节气边界、真太阳时偏移、跨年子时。
 */
import { describe, it, expect } from 'vitest';
import { reverseSearchBirthBazi } from '../../src/engine/bazi/bazi_reverse_birth';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';

/** 已知生辰 → 四柱 → 反推 → 断言命中 */
function assertRoundtrip(date: string, hour: number, longitude = 116.4, latitude = 39.9) {
  const isoStr = `${date}T${String(hour).padStart(2, '0')}:00:00`;
  const bazi = calculateBazi(isoStr, longitude, latitude, 'Asia/Shanghai', '男');
  expect(bazi?.year?.gan, `${date} 正算失败`).toBeTruthy();
  const q = {
    yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
    monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
    dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
    hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
  };
  const [Y] = date.split('-').map(Number);
  const cands = reverseSearchBirthBazi({ ...q, fromYear: Y - 5, toYear: Y + 5, maxResults: 20 });
  expect(cands.length, `${date} 应有候选`).toBeGreaterThan(0);
  // 日期命中（时辰可能因候选时间粒度 ±1 时差异，先断言日期）
  const hitDate = cands.find(c => c.date === date);
  expect(hitDate, `${date} 应命中日期（四柱 ${q.yearGan}${q.yearZhi} ${q.monthGan}${q.monthZhi} ${q.dayGan}${q.dayZhi} ${q.hourGan}${q.hourZhi}）`).toBeTruthy();
  return cands;
}

describe('bazi_reverse_birth 反推精度（F8）', () => {
  it('常规日期命中', () => {
    assertRoundtrip('1990-06-15', 10);
  });

  it('2024 立春后（2/10 春节）命中', () => {
    assertRoundtrip('2024-02-10', 8);
  });

  it('2024 立春当天（2/4 早 6 时）命中', () => {
    // 2024 立春约 2/4 16:27 北京时——6 时在立春前 → 癸卯年乙丑月
    const cands = assertRoundtrip('2024-02-04', 6);
    expect(cands.some(c => c.date === '2024-02-04' && c.hour === 6)).toBe(true); // 卯时精确命中
  });

  it('2000 立春当天深夜（2/4 22 时）命中——立春时刻在下午/晚上，正午近似曾致 0 候选', () => {
    // 2000 立春约 2/4 20:40 北京时——22 时在立春后 → 庚辰年戊寅月
    // 旧 findLichunDay 正午近似返回 2/5 → 年柱错误 → 候选 0（F8 核心回归）
    const cands = assertRoundtrip('2000-02-04', 22);
    expect(cands.some(c => c.date === '2000-02-04' && c.hour === 22)).toBe(true); // 亥时精确命中
  });

  it('1984 立春当天凌晨（2/4 3 时）命中', () => {
    assertRoundtrip('1984-02-04', 3);
  });

  it('跨年子时（2023-12-31 23 时）命中——日柱换日', () => {
    assertRoundtrip('2023-12-31', 23);
  });

  it('2024-02-03 午时命中（立春前一日）', () => {
    assertRoundtrip('2024-02-03', 12);
  });

  it('1995 年中命中', () => {
    assertRoundtrip('1995-08-20', 14);
  });

  it('时辰级命中：候选包含原时辰（同经度）', () => {
    const cands = assertRoundtrip('2024-02-10', 8);
    expect(cands.some(c => c.date === '2024-02-10' && c.hour === 8)).toBe(true);
  });
});
