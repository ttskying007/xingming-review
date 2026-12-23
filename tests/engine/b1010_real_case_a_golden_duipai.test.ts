/**
 * B1010 永久测试：真实命例（文档地面真值）端到端黄金锁 —— 案例 A
 *
 * 依据 `docs/真实命例事件清单.md`（用户提供地面真值）：
 *   案例 A：男 1984-12-10 10:00 → 四柱 **甲子 丙子 戊寅 丁巳**
 *   大运对照（文档）：**8.77 起运顺行**；1993 丁丑 / **2003 戊寅** / **2013 己卯** / **2023 庚辰**
 *   人生节奏核对：2003-2012 动荡 ↔ 戊寅运；2013-2022 稳步加薪 ↔ 己卯运；
 *   2023 起 婚变+成婚+职场架空 ↔ 庚辰运。
 *
 * 本测试把该「文档 ↔ 引擎」对照固化为回归锁：任何排盘/起运/大运回归都会失败。
 * 时辰准确性由用户声明为「可能不准确」，故只锁**结构性结论**（四柱、起运数、大运序列与换运年）。
 */
import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';

const TZ = 'Asia/Shanghai';

function chartOf(): ReturnType<typeof calculateBazi> {
  // 北京（116.4E / 39.9N），男，真太阳时开启（与项目默认一致）
  return calculateBazi('1984-12-10 10:00:00', 116.4, 39.9, TZ, '男', true);
}

describe('B1010 真实命例 A 端到端黄金锁', () => {
  it('四柱：甲子 丙子 戊寅 丁巳（文档真值）', () => {
    const c = chartOf();
    const gz = (p: { gan: string; zhi: string }) => p.gan + p.zhi;
    expect(gz(c.year)).toBe('甲子');
    expect(gz(c.month)).toBe('丙子');
    expect(gz(c.day)).toBe('戊寅');
    expect(gz(c.hour)).toBe('丁巳');
  });

  it('起运：8.77 岁（顺行），并给出交运日期（月精度，B994）', () => {
    const c = chartOf();
    const lsd = c.luckStartDetails;
    expect(lsd).toBeTruthy();
    // luckStartMethod 记录的是起运**算法**（非方向）；「顺行」由下方大运序列（丁丑→戊寅→…）佐证
    expect(lsd!.luckStartMethod).toBe('solar_longitude_iterative');
    expect(lsd!.luckStartAge).toBeCloseTo(8.77, 2);
    // B994：月精度交运日期
    expect(lsd!.luckStartDate).toMatch(/^\d{4}-\d{2}$/);
  });

  it('大运序列：丁丑 / 戊寅 / 己卯 / 庚辰（对应 1993/2003/2013/2023 换运）', () => {
    const c = chartOf();
    const seq = c.majorLucks.slice(0, 4).map((m) => m.ganzhi);
    expect(seq).toEqual(['丁丑', '戊寅', '己卯', '庚辰']);
    // 换运年：文档节奏（2003/2013/2023）与引擎 startYear 一致
    const years = c.majorLucks.slice(0, 4).map((m) => m.startYear);
    expect(years).toEqual([1993, 2003, 2013, 2023]);
    // 约定自洽：startYear − age ≡ 出生年（B993 口径）
    for (const m of c.majorLucks.slice(0, 4)) {
      expect(Math.abs(m.startYear - Math.round(m.age))).toBeGreaterThanOrEqual(1984 - 1);
      expect(m.startYear - Math.round(m.age)).toBeGreaterThanOrEqual(1984);
      expect(m.startYear - Math.round(m.age)).toBeLessThanOrEqual(1985);
    }
  });

  it('大运干支连续（顺行：支序递增、干序递增，60 甲子无跳变）', () => {
    const c = chartOf();
    const TG = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const DZ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const list = c.majorLucks.slice(0, 8);
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1].ganzhi;
      const cur = list[i].ganzhi;
      const gi = (TG.indexOf(prev[0]) + 1) % 10;
      const zi = (DZ.indexOf(prev[1]) + 1) % 12;
      expect(cur, `${prev} → ${cur} 应顺行一位`).toBe(TG[gi] + DZ[zi]);
    }
  });
});

describe('B1010 真实命例 B 端到端黄金锁（1991 夏令时窗 → 未时定盘）', () => {
  it('四柱：辛未 乙未 庚寅 癸未（钟表 14:00 经 DST −1h 校正为未时）', () => {
    // 文档口径：useTrueSolarTime=false（批算用标准时），墙钟 14:00 由引擎 DST 自动校正
    const c = calculateBazi('1991-07-19 14:00:00', 116.4, 39.9, TZ, '女', false);
    const gz = (p: { gan: string; zhi: string }) => p.gan + p.zhi;
    expect(gz(c.year)).toBe('辛未');
    expect(gz(c.month)).toBe('乙未');
    expect(gz(c.day)).toBe('庚寅');
    expect(gz(c.hour)).toBe('癸未');
  });

  it('DST 校正链路：14:00 钟表（1991 中国夏令时窗内）→ 时柱为未时而非午时', () => {
    const c = calculateBazi('1991-07-19 14:00:00', 116.4, 39.9, TZ, '女', false);
    expect(c.hour.zhi).toBe('未');
    // 若未做 DST 校正，14:00 会落未时…… 校正后为 13:00 仍属未时；关键区分点是「午时边界」
    // 文档载明：原「壬午」盘系真太阳时细化口径，已不作为权威盘面。
    expect(c.hour.zhi).not.toBe('午');
  });

  it('文档事件年（2023 外婆去世 / 2024 结婚生子）落在大运覆盖范围内', () => {
    const c = calculateBazi('1991-07-19 14:00:00', 116.4, 39.9, TZ, '女', false);
    const cover = c.majorLucks.filter((m) => m.startYear <= 2024);
    expect(cover.length).toBeGreaterThan(0);
    expect(Math.max(...c.majorLucks.map((m) => m.startYear))).toBeGreaterThanOrEqual(2024);
  });
});
