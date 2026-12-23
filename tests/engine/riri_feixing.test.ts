import { describe, it, expect } from 'vitest';
import {
  getWuHuDun,
  analyzeDutianSha,
  getDayGanzhiIndex,
  getDayDunType,
  getDayFlyingStar,
  getHourBranch,
  getHourFlyingStar,
  flyStarsWithDun,
  analyzeDayHourFeixing,
  buildDayStarAnnotations,
  PALACE_NAMES,
} from '../../src/engine/fengshui/yang/riri_feixing';

// ═══════════════════════════════════════
// 五虎遁（年干起月干口诀）
// ═══════════════════════════════════════

describe('getWuHuDun 五虎遁口诀', () => {
  it('甲己之年丙作首、乙庚之岁戊为头、丙辛必定寻庚起、丁壬壬位顺行流、戊癸甲寅之上好追求', () => {
    expect(getWuHuDun('甲')[0]).toBe('丙');
    expect(getWuHuDun('己')[0]).toBe('丙');
    expect(getWuHuDun('乙')[0]).toBe('戊');
    expect(getWuHuDun('庚')[0]).toBe('戊');
    expect(getWuHuDun('丙')[0]).toBe('庚');
    expect(getWuHuDun('辛')[0]).toBe('庚');
    expect(getWuHuDun('丁')[0]).toBe('壬');
    expect(getWuHuDun('壬')[0]).toBe('壬');
    expect(getWuHuDun('戊')[0]).toBe('甲');
    expect(getWuHuDun('癸')[0]).toBe('甲');
  });

  it('十二月干顺行且长度为 12', () => {
    const gans = getWuHuDun('甲');
    expect(gans).toHaveLength(12);
    // 丙寅头顺推：丙丁戊己庚辛壬癸甲乙丙丁
    expect(gans.join('')).toBe('丙丁戊己庚辛壬癸甲乙丙丁');
  });

  it('未知年干抛错', () => {
    expect(() => getWuHuDun('X')).toThrow();
  });
});

// ═══════════════════════════════════════
// 戊己都天杀（10 年干全覆盖，C4 修复：乙/庚年两段四支）
// ═══════════════════════════════════════

describe('analyzeDutianSha 十年干全覆盖', () => {
  const CASES: Array<[string, string[], string]> = [
    ['甲', ['辰', '巳'], '巽'],
    ['乙', ['寅', '卯', '子', '丑'], '甲、癸'],
    ['丙', ['戌', '亥'], '乾'],
    ['丁', ['申', '酉'], '庚'],
    ['戊', ['午', '未'], '丁'],
    ['己', ['辰', '巳'], '巽'],
    ['庚', ['寅', '卯', '子', '丑'], '甲、癸'],
    ['辛', ['戌', '亥'], '乾'],
    ['壬', ['申', '酉'], '庚'],
    ['癸', ['午', '未'], '丁'],
  ];

  it.each(CASES)('%s 年都天杀支与夹都天正确', (gan, branches, jia) => {
    const r = analyzeDutianSha(gan);
    expect(r.shaBranches).toEqual(branches);
    expect(r.jiaDutian).toBe(jia);
    expect(r.description).toContain('都天杀');
    expect(r.description).not.toContain('未定位');
  });

  it('乙/庚年产出两段（寅卯夹甲、子丑夹癸），其余八干年一段两支', () => {
    for (const [gan, branches] of CASES) {
      const r = analyzeDutianSha(gan);
      if (gan === '乙' || gan === '庚') {
        expect(r.shaBranches).toHaveLength(4);
        expect(r.jiaDutian.split('、')).toHaveLength(2);
      } else {
        expect(r.shaBranches).toHaveLength(2);
        expect(r.jiaDutian.split('、')).toHaveLength(1);
      }
      expect(branches.length).toBe(r.shaBranches.length);
    }
  });
});

// ═══════════════════════════════════════
// 日干支 / 阴阳遁 / 日飞星
// ═══════════════════════════════════════

describe('getDayGanzhiIndex 日干支推算', () => {
  it('基准日 1949-10-01 为甲子日（index 0）——B555 三点互洽修复：开国大典甲子 + 命理探原 1864-07-18 甲申 + 2000-01-01 戊午；旧锚 1900-01-31 差 20 天', () => {
    const r = getDayGanzhiIndex(new Date(1949, 9, 1, 12));
    expect(r.gan).toBe('甲');
    expect(r.zhi).toBe('子');
    expect(r.index).toBe(0);
  });

  it('晚子时（23:00 后）按次日起日干支', () => {
    const r = getDayGanzhiIndex(new Date(1949, 9, 1, 23));
    expect(r.index).toBe(1);
    expect(r.gan).toBe('乙');
    expect(r.zhi).toBe('丑');
  });

  it('相邻两日 index 连续（mod 60）', () => {
    const a = getDayGanzhiIndex(new Date(2024, 4, 1, 12)).index;
    const b = getDayGanzhiIndex(new Date(2024, 4, 2, 12)).index;
    expect((a + 1) % 60).toBe(b);
  });
});

describe('getDayDunType / getDayFlyingStar', () => {
  it('冬至后夏至前为阳遁，夏至后冬至前为阴遁', () => {
    expect(getDayDunType(new Date(2024, 0, 15))).toBe('yang');
    expect(getDayDunType(new Date(2024, 7, 15))).toBe('yin');
  });

  it('阳遁甲子日起四绿：1949-06-03（甲子，谷雨段下元）日飞星 = 4（B561 三元日白正锚）', () => {
    expect(getDayGanzhiIndex(new Date(1949, 5, 3, 12)).index).toBe(0); // 佐证该日确为甲子
    expect(getDayFlyingStar(new Date(1949, 5, 3, 12))).toBe(4);
  });

  it('阴遁甲子日起三碧：1949-10-01（甲子，处暑段中元）日飞星 = 3（B561 三元日白正锚）', () => {
    const g = getDayGanzhiIndex(new Date(1949, 9, 1, 12));
    expect(g.index).toBe(0); // 佐证该日确为甲子
    expect(getDayDunType(new Date(1949, 9, 1))).toBe('yin');
    expect(getDayFlyingStar(new Date(1949, 9, 1, 12))).toBe(3);
  });
});

// ═══════════════════════════════════════
// 时支 / 时飞星 / 飞布九宫
// ═══════════════════════════════════════

describe('getHourBranch / getHourFlyingStar', () => {
  it('子=23-0 时、丑=1-2 时、午=11-12 时', () => {
    expect(getHourBranch(0)).toBe('子');
    expect(getHourBranch(23)).toBe('子');
    expect(getHourBranch(1)).toBe('丑');
    expect(getHourBranch(12)).toBe('午');
  });

  it('阳遁日按日支组起 1/4/7 顺行', () => {
    expect(getHourFlyingStar('子', '子', 'yang')).toBe(1); // 子午卯酉日起一白
    expect(getHourFlyingStar('辰', '子', 'yang')).toBe(4); // 辰戌丑未日起四绿
    expect(getHourFlyingStar('寅', '子', 'yang')).toBe(7); // 寅申巳亥日起七赤
    expect(getHourFlyingStar('子', '丑', 'yang')).toBe(2); // 顺行 +1
  });

  it('阴遁日起 9/6/3 逆行', () => {
    expect(getHourFlyingStar('子', '子', 'yin')).toBe(9);
    expect(getHourFlyingStar('辰', '子', 'yin')).toBe(6);
    expect(getHourFlyingStar('寅', '子', 'yin')).toBe(3);
    expect(getHourFlyingStar('子', '丑', 'yin')).toBe(8); // 逆行 -1
  });

  it('未知时支抛错', () => {
    expect(() => getHourFlyingStar('子', 'X', 'yang')).toThrow();
  });
});

describe('flyStarsWithDun 洛书飞布', () => {
  // 宫位索引：0=巽 1=离 2=坤 3=震 4=中 5=兑 6=艮 7=坎 8=乾
  it('阳遁 5 入中顺飞：乾6 兑7 艮8 离9 坎1 坤2 震3 巽4', () => {
    const s = flyStarsWithDun(5, 'yang');
    expect(s[4]).toBe(5);
    expect(s[8]).toBe(6);
    expect(s[5]).toBe(7);
    expect(s[6]).toBe(8);
    expect(s[1]).toBe(9);
    expect(s[7]).toBe(1);
    expect(s[2]).toBe(2);
    expect(s[3]).toBe(3);
    expect(s[0]).toBe(4);
  });

  it('阴遁 5 入中恒顺飞（B562 正锚：入中星序列逆减≠布宫逆；协纪「顺布於八宫」）：乾6 兑7 艮8 离9 坎1 坤2 震3 巽4', () => {
    const s = flyStarsWithDun(5, 'yin');
    expect(s[4]).toBe(5);
    expect(s[8]).toBe(6);
    expect(s[5]).toBe(7);
    expect(s[6]).toBe(8);
    expect(s[1]).toBe(9);
    expect(s[7]).toBe(1);
    expect(s[2]).toBe(2);
    expect(s[3]).toBe(3);
    expect(s[0]).toBe(4);
  });

  it('九宫恰为 1-9 全排列', () => {
    for (const dun of ['yang', 'yin'] as const) {
      for (let c = 1; c <= 9; c++) {
        expect([...flyStarsWithDun(c, dun)].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      }
    }
  });
});

// ═══════════════════════════════════════
// 主函数：流日流时飞星
// ═══════════════════════════════════════

describe('analyzeDayHourFeixing 主函数', () => {
  it('1949-06-03 12时：甲子日阳遁、日飞星4入中（B561 谷雨段下元）、午时时飞星7入中', () => {
    const r = analyzeDayHourFeixing(new Date(1949, 5, 3, 12));
    expect(r.date).toBe('1949-06-03');
    expect(r.dayGanzhi).toBe('甲子');
    expect(r.dunType).toBe('yang');
    expect(r.dayCenterStar).toBe(4);
    expect(r.hourBranch).toBe('午');
    expect(r.hourCenterStar).toBe(7); // 子日午时：1 + 6 = 7
    expect(r.dayStars).toHaveLength(9);
    expect(r.hourStars).toHaveLength(9);
    // 日飞星 4 入中，五黄飞乾宫（索引 8：中→乾，4→5）
    expect(r.dayWuhuangPalace).toBe(8);
    expect(r.notes.length).toBeGreaterThan(0);
  });

  it('五黄宫位索引与九宫数组一致', () => {
    const r = analyzeDayHourFeixing(new Date(2026, 6, 25, 10));
    expect(r.dayStars[r.dayWuhuangPalace]).toBe(5);
    expect(r.hourStars[r.hourWuhuangPalace]).toBe(5);
  });
});

describe('buildDayStarAnnotations 宫位标注（E2.2 接线）', () => {
  const CENTER: [number, number] = [30.0, 110.0];

  it('八宫各一条 day-star 标注，中宫不出', () => {
    const r = analyzeDayHourFeixing(new Date(2025, 2, 15, 10));
    const annos = buildDayStarAnnotations(r, CENTER);
    expect(annos).toHaveLength(8);
    expect(annos.every(a => a.category === 'day-star')).toBe(true);
    expect(annos.every(a => a.id !== 'day-star-中')).toBe(true);
  });

  it('五黄飞临宫挂 liunian_wuhuang 且标凶，其余挂 liunian_siliu', () => {
    const r = analyzeDayHourFeixing(new Date(2025, 2, 15, 10));
    const annos = buildDayStarAnnotations(r, CENTER);
    for (const a of annos) {
      const palaceIdx = PALACE_NAMES.indexOf(a.id.replace('day-star-', '') as typeof PALACE_NAMES[number]);
      if (palaceIdx === r.dayWuhuangPalace || palaceIdx === r.hourWuhuangPalace) {
        expect(a.termId).toBe('liunian_wuhuang');
        expect(a.tone).toBe('inauspicious');
      } else {
        expect(a.termId).toBe('liunian_siliu');
      }
    }
  });

  it('标注坐标围绕宅心分布（偏移量 < 300m 约 0.003°）且 label 含日/时星', () => {
    const r = analyzeDayHourFeixing(new Date(2025, 2, 15, 10));
    const annos = buildDayStarAnnotations(r, CENTER, 120);
    for (const a of annos) {
      const g = a.geometry as { kind: 'label'; position: [number, number] };
      expect(g.kind).toBe('label');
      expect(Math.abs(g.position[0] - CENTER[0])).toBeLessThan(0.003);
      expect(Math.abs(g.position[1] - CENTER[1])).toBeLessThan(0.003);
      expect(a.label).toMatch(/^日[1-9]·时[1-9]$/);
    }
  });
});
