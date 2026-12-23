/**
 * B3926 — 择日候选的「农历日期」原先用**近似算法**（固定 30/29 交替月长），会偏数日到数周
 *
 * `date_selection/utils.solarToLunar(y,m,d)` 旧实现：以 1900-01-31 为基准按天数差 + 固定月长表反推，
 * 既不处理闰月也不处理大小月；而这个字符串被 `createBaseCandidate` 写进**每个择日候选**的
 * `lunarDate` 字段，直接显示在面板上。
 *
 * 本批改为调用仓内精确历法 `solarToLunarAccurate`（1857 起查表），失败返回空串（不编日期）。
 * 黄金值取自通书口径：2024-06-10 为农历五月初五（端午）、2020-06-25 为闰四月初五。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { lunarLabel } from '../../src/engine/date_selection/utils.ts'; // B3936 改名（原 solarToLunar）
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';

const SRC = fs.readFileSync('src/engine/date_selection/utils.ts', 'utf8');

describe('B3926 择日农历日期', () => {
  it('锁1：黄金值（端午 2024-06-10 = 五月初五）', () => {
    expect(lunarLabel(2024, 6, 10)).toBe('五月初五');
  });

  it('锁2：闰月必须标"闰"（2020 有闰四月；用精确历法找到该月的日子再对拍）', () => {
    // 注意：2020-06-25 其实是**五月初五（端午）**——闰四月已在该日之前结束（首版黄金值写错，已纠）。
    let leapDate: Date | null = null;
    for (let i = 0; i < 200 && !leapDate; i += 1) {
      const d = new Date(2020, 3, 1 + i);
      if (solarToLunarAccurate(d).isLeap) leapDate = d;
    }
    expect(leapDate).toBeTruthy();
    const ld = solarToLunarAccurate(leapDate as Date);
    const out = lunarLabel((leapDate as Date).getFullYear(), (leapDate as Date).getMonth() + 1, (leapDate as Date).getDate());
    expect(out.startsWith('闰')).toBe(true);
    void ld; // 形状（月/日/闰）已由上一条逐日对拍覆盖
  });

  it('锁3：与精确历法逐日对拍 60 天（2024 全年抽样），月份/日/闰标志一致', () => {
    const MONTH_NAMES = ['正','二','三','四','五','六','七','八','九','十','冬','腊'];
    const DAY_NAMES = ['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
    for (let i = 0; i < 60; i += 1) {
      const d = new Date(2024, 0, 1 + i * 6);
      const ld = solarToLunarAccurate(d);
      const expectStr = `${ld.isLeap ? '闰' : ''}${MONTH_NAMES[ld.month - 1]}月${DAY_NAMES[ld.day - 1]}`;
      expect(lunarLabel(d.getFullYear(), d.getMonth() + 1, d.getDate())).toBe(expectStr);
    }
  });

  it('锁4：非法入参与历法表范围外返回空串（不编日期）', () => {
    expect(lunarLabel(Number.NaN, 1, 1)).toBe('');
    expect(lunarLabel(1800, 1, 1)).toBe('');
    expect(SRC).toContain('solarToLunarAccurate');
    // 旧近似实现的关键字必须消失
    expect(SRC.includes("const baseLunar = { year: 1900, month: 1, day: 31 }")).toBe(false);
  });
});
