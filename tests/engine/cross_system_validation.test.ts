import { describe, it, expect, vi } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { calculateTiebanWithKinship, verifyTaixuanConsistency } from '../../src/engine/tieban/tieban_engine';
import { calculateShaozi } from '../../src/engine/shaozi/shaozi_engine';
import { calculateHuangji } from '../../src/engine/huangji/huangji_engine';
import { solarToLunar } from '../../src/engine/date_selection_engine';

vi.setConfig({ testTimeout: 60000 });

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

/** 辅助：一次排盘获取所有引擎结果 */
function getAllEngines(dateStr: string, gender: string = '男') {
  const bazi = calculateBazi(dateStr, BEIJING_LNG, BEIJING_LAT, TZ, gender, false);
  const baziScoring = calculateBaziScoring(bazi);
  const d = new Date(dateStr);
  const lunar = solarToLunar(d);
  const hourIdx = Math.floor(((d.getHours() + 1) % 24) / 2);
  const mappedGender = gender === '女' ? 'female' : 'male';
  const ziwei = calculateZiweiChart({
    lunarYear: lunar.year, lunarMonth: lunar.month, lunarDay: lunar.day,
    hour: hourIdx, yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
    gender: mappedGender as 'male' | 'female',
  });
  const tieban = calculateTiebanWithKinship(bazi);
  const shaozi = calculateShaozi({
    yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
    monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
    dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
    hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
    birthHour: d.getHours(), birthMinute: d.getMinutes(),
    birthYear: d.getFullYear(),
    lunarMonth: lunar.month, lunarDay: lunar.day,
  });
  const huangji = calculateHuangji(
    { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours() },
    d.getFullYear(),
  );
  return { bazi, baziScoring, ziwei, tieban, shaozi, huangji };
}

// ═══════════════════════════════════════════
// 一、八字 vs 紫微 旺衰一致性
// ═══════════════════════════════════════════

describe('交叉验证 - 八字vs紫微旺衰方向一致性', () => {
  const dates = [
    '1984-02-15 12:00:00',
    '1990-06-15 08:00:00',
    '2000-01-01 12:00:00',
    '1975-11-20 04:00:00',
    '2024-03-15 14:00:00',
  ];

  for (const d of dates) {
    it(`八字评分与紫微评分均有效: ${d.slice(0, 10)}`, () => {
      const { baziScoring, ziwei } = getAllEngines(d);
      // 两个评分都应为非负数
      expect(baziScoring.score).toBeGreaterThanOrEqual(0);
      expect(ziwei.score).toBeGreaterThanOrEqual(0);
    });
  }
});

// ═══════════════════════════════════════════
// 二、铁板太玄数一致性
// ═══════════════════════════════════════════

describe('交叉验证 - 铁板太玄数一致性', () => {
  const dates = [
    '1984-02-15 12:00:00',
    '1990-06-15 08:00:00',
    '2000-06-15 10:00:00',
  ];

  for (const d of dates) {
    it(`太玄数一致: ${d.slice(0, 10)}`, () => {
      const { bazi, tieban } = getAllEngines(d);
      const check = verifyTaixuanConsistency(tieban, bazi);
      expect(check.consistent).toBe(true);
      expect(check.delta).toBe(0);
    });
  }
});

// ═══════════════════════════════════════════
// 三、铁板 vs 邵子条文一致性
// ═══════════════════════════════════════════

describe('交叉验证 - 铁板vs邵子条文', () => {
  const dates = [
    '1984-02-15 12:00:00',
    '1990-06-15 08:00:00',
  ];

  for (const d of dates) {
    it(`铁板和邵子都产生条文: ${d.slice(0, 10)}`, () => {
      const { tieban, shaozi } = getAllEngines(d);
      expect(tieban.clauses.length).toBeGreaterThan(0);
      expect(shaozi.clauses.length).toBeGreaterThan(0);
    });

    it(`铁板和邵子评分在合理范围: ${d.slice(0, 10)}`, () => {
      const { tieban, shaozi } = getAllEngines(d);
      expect(tieban.score).toBeGreaterThanOrEqual(0);
      expect(tieban.score).toBeLessThanOrEqual(100);
      expect(shaozi.score).toBeGreaterThanOrEqual(0);
    });
  }
});

// ═══════════════════════════════════════════
// 四、多系统综合收敛性
// ═══════════════════════════════════════════

describe('交叉验证 - 多系统综合收敛', () => {
  it('五系统同时计算不崩溃', () => {
    const { bazi, ziwei, tieban, shaozi, huangji } = getAllEngines('1990-06-15 12:00:00');
    expect(bazi).toBeDefined();
    expect(ziwei).toBeDefined();
    expect(tieban).toBeDefined();
    expect(shaozi).toBeDefined();
    expect(huangji).toBeDefined();
  });

  it('五系统评分均为数字', () => {
    const { baziScoring, ziwei, tieban, shaozi, huangji } = getAllEngines('2000-03-15 10:00:00');
    expect(typeof baziScoring.score).toBe('number');
    expect(typeof ziwei.score).toBe('number');
    expect(typeof tieban.score).toBe('number');
    expect(typeof shaozi.score).toBe('number');
    expect(typeof huangji.score).toBe('number');
  });

  it('皇极本命卦为非空字符串', () => {
    const { huangji } = getAllEngines('1990-06-15 12:00:00');
    expect(huangji.natalGua).toBeTruthy();
    expect(typeof huangji.natalGua).toBe('string');
  });
});

// ═══════════════════════════════════════════
// 五、女命交叉验证
// ═══════════════════════════════════════════

describe('交叉验证 - 女命多引擎', () => {
  it('女命五系统不崩溃', () => {
    const { bazi, ziwei, tieban, shaozi, huangji } = getAllEngines('1988-05-15 10:00:00', '女');
    expect(bazi.luckDirection).toBeTruthy();
    expect(ziwei.palaces.length).toBe(12);
    expect(tieban.clauses.length).toBeGreaterThan(0);
    expect(shaozi.clauses.length).toBeGreaterThan(0);
    expect(huangji.natalGua).toBeTruthy();
  });
});
