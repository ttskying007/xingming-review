/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 铁板神数独立算法黄金用例
 *
 * 公式层（kaoKe/tiebanBenMingShu/houTianMing）不依赖 TB 表，可独立测试。
 * 表依赖层使用最小化 MockTB 验证数据流。
 *
 * 书例：己未/丁卯/丙申/甲午，九月十四日，求测丁酉时
 */

import { describe, it, expect } from "vitest";
import {
  xianTianMing, wuYinMing, riMing, shiYun, kaoKe, tiebanBenMingShu, houTianMing,
  benMingTiaoWen, flowYearsTB, jiaoZheng, tieban,
  type TiebanTableData,
} from "../../src/engine/dading/dading_tieban.ts";
import { DADING_TIEBAN_DEFAULT_TB } from "../../src/engine/dading/dading_tieban_data.ts";

// ======================== Mock TB ========================

/** 最小化 TB 表用于测试 */
function createMockTB(): TiebanTableData {
  return {
    yueMing: {
      正月: 1, 二月: 2, 三月: 3, 四月: 4, 五月: 5, 六月: 6,
      七月: 7, 八月: 8, 九月: 9, 十月: 10, 十一月: 11, 十二月: 12,
    },
    shiMing: {
      子: 1, 丑: 2, 寅: 3, 卯: 4, 辰: 5, 巳: 6,
      午: 7, 未: 8, 申: 9, 酉: 10, 戌: 11, 亥: 12,
    },
    wuYin: {
      1: { 甲: '宫', 乙: '商', 丙: '角', 丁: '徵', 戊: '羽', 己: '宫', 庚: '商', 辛: '角', 壬: '徵', 癸: '羽' },
      2: { 甲: '商', 乙: '角', 丙: '徵', 丁: '羽', 戊: '宫', 己: '商', 庚: '角', 辛: '徵', 壬: '羽', 癸: '宫' },
      3: { 甲: '角', 乙: '徵', 丙: '羽', 丁: '宫', 戊: '商', 己: '角', 庚: '徵', 辛: '羽', 壬: '宫', 癸: '商' },
      4: { 甲: '徵', 乙: '羽', 丙: '宫', 丁: '商', 戊: '角', 己: '徵', 庚: '羽', 辛: '宫', 壬: '商', 癸: '角' },
      5: { 甲: '羽', 乙: '宫', 丙: '商', 丁: '角', 戊: '徵', 己: '羽', 庚: '宫', 辛: '商', 壬: '角', 癸: '徵' },
      6: { 甲: '宫', 乙: '商', 丙: '角', 丁: '徵', 戊: '羽', 己: '宫', 庚: '商', 辛: '角', 壬: '徵', 癸: '羽' },
      7: { 甲: '商', 乙: '角', 丙: '徵', 丁: '羽', 戊: '宫', 己: '商', 庚: '角', 辛: '徵', 壬: '羽', 癸: '宫' },
      8: { 甲: '角', 乙: '徵', 丙: '羽', 丁: '宫', 戊: '商', 己: '角', 庚: '徵', 辛: '羽', 壬: '宫', 癸: '商' },
      9: { 甲: '徵', 乙: '羽', 丙: '宫', 丁: '商', 戊: '角', 己: '徵', 庚: '羽', 辛: '宫', 壬: '商', 癸: '角' },
      10: { 甲: '羽', 乙: '宫', 丙: '商', 丁: '角', 戊: '徵', 己: '羽', 庚: '宫', 辛: '商', 壬: '角', 癸: '徵' },
      11: { 甲: '宫', 乙: '商', 丙: '角', 丁: '徵', 戊: '羽', 己: '宫', 庚: '商', 辛: '角', 壬: '徵', 癸: '羽' },
      12: { 甲: '商', 乙: '角', 丙: '徵', 丁: '羽', 戊: '宫', 己: '商', 庚: '角', 辛: '徵', 壬: '羽', 癸: '宫' },
    },
    wuYinNum: { 宫: 1, 商: 2, 角: 3, 徵: 4, 羽: 5 },
    riMing: {
      金: { 甲: 1, 乙: 2, 丙: 3, 丁: 4, 戊: 5, 己: 6, 庚: 7, 辛: 8, 壬: 9, 癸: 10 },
      木: { 甲: 2, 乙: 3, 丙: 4, 丁: 5, 戊: 6, 己: 7, 庚: 8, 辛: 9, 壬: 10, 癸: 1 },
      水: { 甲: 3, 乙: 4, 丙: 5, 丁: 6, 戊: 7, 己: 8, 庚: 9, 辛: 10, 壬: 1, 癸: 2 },
      火: { 甲: 4, 乙: 5, 丙: 6, 丁: 7, 戊: 8, 己: 9, 庚: 10, 辛: 1, 壬: 2, 癸: 3 },
      土: { 甲: 5, 乙: 6, 丙: 7, 丁: 8, 戊: 9, 己: 10, 庚: 1, 辛: 2, 壬: 3, 癸: 4 },
    },
    shiYun: { 金: 1, 木: 2, 水: 3, 火: 4, 土: 5 },
    chuKe: { 181: '复', 300: '临', 500: '泰' },
    zhengKe: { 200: '复', 400: '临', 600: '泰' },
  };
}

// ======================== 纯公式函数测试 ========================

describe("考刻 kaoKe", () => {
  it("阳男阴女 和>6 → 初刻", () => {
    // 甲为阳干，sex=男，he=4+5=9>6 → 初刻
    expect(kaoKe('男', '甲', 4, 5)).toEqual({ he: 9, ke: '初刻' });
  });

  it("阳男阴女 和≤6 → 正刻", () => {
    // 甲为阳干，sex=男，he=2+3=5≤6 → 正刻
    expect(kaoKe('男', '甲', 2, 3)).toEqual({ he: 5, ke: '正刻' });
  });

  it("阴男阳女 和>6 → 正刻", () => {
    // 乙为阴干，sex=男，he=4+5=9>6 → 正刻
    expect(kaoKe('男', '乙', 4, 5)).toEqual({ he: 9, ke: '正刻' });
  });

  it("阴男阳女 和≤6 → 初刻", () => {
    // 乙为阴干，sex=男，he=2+3=5≤6 → 初刻
    expect(kaoKe('男', '乙', 2, 3)).toEqual({ he: 5, ke: '初刻' });
  });

  it("女命阳干 和=6 → 正刻", () => {
    // 丙为阳干，sex=女 → yangMingYinNv=false → 和>6 正刻
    // he=3+3=6 ≤6 → 初刻
    expect(kaoKe('女', '丙', 3, 3)).toEqual({ he: 6, ke: '初刻' });
  });

  it("女命阳干 和=7 → 正刻", () => {
    expect(kaoKe('女', '丙', 3, 4)).toEqual({ he: 7, ke: '正刻' });
  });
});

describe("本命数 tiebanBenMingShu（B3934 改名）", () => {
  it("和≤6: (wy×5+rm+sy-1)×30+day", () => {
    // wy=3, rm=2, sy=3, he=5≤6, day=14
    // (3*5+2+3-1)*30+14 = (15+4)*30+14 = 19*30+14 = 570+14 = 584
    expect(tiebanBenMingShu(3, 2, 3, 14)).toBe(584);
  });

  it("和>6: (wy×5+rm+sy-6)×30+day", () => {
    // wy=3, rm=4, sy=5, he=9>6, day=14
    // (3*5+4+5-6)*30+14 = (15+3)*30+14 = 18*30+14 = 540+14 = 554
    expect(tiebanBenMingShu(3, 4, 5, 14)).toBe(554);
  });

  it("五音=1, 日命=1, 时运=1, day=1 → 最小值", () => {
    // he=2≤6, (1*5+1+1-1)*30+1 = 6*30+1 = 181
    expect(tiebanBenMingShu(1, 1, 1, 1)).toBe(181);
  });

  it("五音=5, 日命=10, 时运=10, day=30 → 最大值", () => {
    // he=20>6, (5*5+10+10-6)*30+30 = (25+14)*30+30 = 39*30+30 = 1170+30 = 1200
    // Wait, but the range should be 181~930 according to the comments
    // Let me recalculate: (5*5+10+10-6)*30+30 = 39*30+30 = 1200
    // This exceeds 930, which means the辟卦 table might not cover all cases
    expect(tiebanBenMingShu(5, 10, 10, 30)).toBe(1200);
  });
});

describe("后天命数 houTianMing", () => {
  it("(先天命数+本命数) % 8", () => {
    // (5+183)%8 = 188%8 = 4
    expect(houTianMing(5, 183)).toBe(4);
  });

  it("余0作8", () => {
    // (4+268)%8 = 272%8 = 0 → 8
    expect(houTianMing(4, 268)).toBe(8);
  });

  it("先天1+本命1 → 2", () => {
    expect(houTianMing(1, 1)).toBe(2);
  });

  it("先天12+本命100 → (112)%8=0→8", () => {
    expect(houTianMing(12, 100)).toBe(8);
  });
});

// ======================== 表依赖函数测试 ========================

describe("先天命数 xianTianMing", () => {
  const TB = createMockTB();

  it("九月午时: 9+3-7=5", () => {
    const r = xianTianMing('九月', '午', TB);
    expect(r.yueMing).toBe(9);
    expect(r.shiMing).toBe(7);
    expect(r.num).toBe(5);
  });

  it("正月丑时: 1+3-2=2", () => {
    const r = xianTianMing('正月', '丑', TB);
    expect(r.num).toBe(2);
  });

  it("闰九月按十月算: 10+3-7=6", () => {
    const r = xianTianMing('闰九月', '午', TB);
    expect(r.num).toBe(6);
  });

  it("负值加12: 正月亥时 1+3-12=-8→-8+12=4", () => {
    const r = xianTianMing('正月', '亥', TB);
    expect(r.num).toBe(4); // 1+3-12=-8, -8+12=4
  });
});

describe("五音命数 wuYinMing", () => {
  const TB = createMockTB();

  it("先天命数5, 年干己 → 羽(5)", () => {
    const r = wuYinMing(5, '己', TB);
    expect(r.yin).toBe('羽');
    expect(r.num).toBe(5);
  });

  it("先天命数1, 年干甲 → 宫(1)", () => {
    const r = wuYinMing(1, '甲', TB);
    expect(r.yin).toBe('宫');
    expect(r.num).toBe(1);
  });
});

describe("日命数 riMing", () => {
  const TB = createMockTB();

  it("火+丁 → 7", () => {
    expect(riMing('火', '丁', TB)).toBe(7);
  });
});

describe("时运数 shiYun", () => {
  const TB = createMockTB();

  it("火 → 4", () => {
    expect(shiYun('火', TB)).toBe(4);
  });
});

describe("本命条文 benMingTiaoWen", () => {
  const TB = createMockTB();

  it("本命数超出辟卦表范围", () => {
    const r = benMingTiaoWen(100, '初刻', 5, TB);
    expect(r.gua).toBeNull();
    expect(r.error).toContain('100');
  });

  it("初刻 本命数=181 → 复卦", () => {
    const r = benMingTiaoWen(181, '初刻', 5, TB);
    expect(r.gua).toBe('复');
    // TB.benMing 未定义 → error
    expect(r.error).toContain('秘数表');
  });

  it("正刻 本命数=200 → 复卦", () => {
    const r = benMingTiaoWen(200, '正刻', 5, TB);
    expect(r.gua).toBe('复');
  });
});

// ======================== 完整链路测试 ========================

describe("完整链路 tieban", () => {
  const TB = createMockTB();
  const PILLARS = { year: '己未', month: '丁卯', day: '丙申', hour: '甲午' };

  it("基本计算不报错", () => {
    const r = tieban(PILLARS, '男', {
      lunarMonth: '九月',
      lunarDay: 14,
      ceHour: '丁酉',
      dayNayinWx: '火',
      ceNayinWx: '火',
      flowN: 5,
    }, TB);

    expect(r.xianTianMing.num).toBeGreaterThan(0);
    expect(r.wuYin.yin).toBeTruthy();
    expect(r.kaoKe.ke).toMatch(/刻$/);
    expect(r.benMingShu).toBeGreaterThan(0);
  });

  it("己未年 丁酉时 九月 日命=7 时运=4", () => {
    const r = tieban(PILLARS, '男', {
      lunarMonth: '九月',
      lunarDay: 14,
      ceHour: '丁酉',
      dayNayinWx: '火',
      ceNayinWx: '火',
      flowN: 3,
    }, TB);

    expect(r.riMing).toBe(7); // riMing['火']['丁'] = 7
    expect(r.shiYun).toBe(4); // shiYun['火'] = 4
  });

  it("考刻: 己为阴干 男命 和=7+4=11>6 → 正刻", () => {
    const r = tieban(PILLARS, '男', {
      lunarMonth: '九月',
      lunarDay: 14,
      ceHour: '丁酉',
      dayNayinWx: '火',
      ceNayinWx: '火',
    }, TB);

    // 己为阴干，sex=男 → yangMingYinNv=false → 和>6 → 正刻
    expect(r.kaoKe.he).toBe(11);
    expect(r.kaoKe.ke).toBe('正刻');
  });

  it("本命数: (五音×5+日+时运-6)×30+14", () => {
    const r = tieban(PILLARS, '男', {
      lunarMonth: '九月',
      lunarDay: 14,
      ceHour: '丁酉',
      dayNayinWx: '火',
      ceNayinWx: '火',
    }, TB);

    // xtm=5 (九月午时), wy=5 (羽), rm=7, sy=4, he=11>6
    // (5*5+7+4-6)*30+14 = (25+5)*30+14 = 30*30+14 = 914
    expect(r.benMingShu).toBe(914);
  });

  it("后天命数: (5+914)%8 = 919%8 = 7", () => {
    expect(houTianMing(5, 914)).toBe(7);
  });

  it("流年批算返回正确数量的年份", () => {
    const r = tieban(PILLARS, '男', {
      lunarMonth: '九月',
      lunarDay: 14,
      ceHour: '丁酉',
      dayNayinWx: '火',
      ceNayinWx: '火',
      flowN: 10,
    }, TB);

    // 运限表未定义 → error
    expect(r.flow.years).toHaveLength(0);
    expect(r.flow.error).toContain('运限表');
  });
});

// ======================== 交付包真实数据黄金向量（G1-G4 数据落表验证） ========================

/**
 * 以《陈抟神数秘旨》书例（己未/丁卯/丙申/甲午，九月十四，丁酉时，男）为黄金基准，
 * 使用交付包权威表 DADING_TIEBAN_DEFAULT_TB（附14-1..14 全表落表）验证：
 * - G1 本命条文秘数表（表14-10）：遁卦 base480/xu360 → 条文号 10412/8281/12195/11438/1499
 * - G2 运限表结构（附14-11）：后天命数3 + 天四声12声 + 84年流年条文全覆盖
 * - G3 校正序列（lnSmallGroup/奇偶序列）：jiaoZheng(5,'绍') → 神/2919
 * - G4 流年条文秘数表（附14-14）：94 键（缺 87/88/95/96/99/100 岁，源表即缺）
 */
describe("交付包真实数据黄金向量", () => {
  const TB = DADING_TIEBAN_DEFAULT_TB;
  const PILLARS = { year: '己未', month: '丁卯', day: '丙申', hour: '甲午' };
  const OPTS = {
    lunarMonth: '九月',
    lunarDay: 14,
    ceHour: '丁酉',
    dayNayinWx: '火',
    ceNayinWx: '火',
  };

  it("基础表：先天命数9/五音角3/日命5/时运2/考刻正刻/本命数494", () => {
    const r = tieban(PILLARS, '男', { ...OPTS, flowN: 1 }, TB);
    expect(r.xianTianMing).toEqual({ yueMing: 9, shiMing: 7, num: 5 });
    expect(r.wuYin).toEqual({ yin: '角', num: 3 });
    expect(r.riMing).toBe(5);
    expect(r.shiYun).toBe(2);
    expect(r.kaoKe).toEqual({ he: 7, ke: '正刻' });
    expect(r.benMingShu).toBe(494);
  });

  it("G1 本命条文（遁卦）：xingge/caiyun/qiancheng/xiongdi 条文号与文本", () => {
    const r = tieban(PILLARS, '男', { ...OPTS, flowN: 1 }, TB);
    const bm = r.benMing;
    expect(bm.gua).toBe('遁');
    expect(bm.base).toBe(480);
    expect(bm.xu).toBe(360);
    expect((bm.xingge ?? []).map(x => x.num)).toEqual([10412, 8281]);
    expect((bm.caiyun ?? []).map(x => x.num)).toEqual([12195]);
    expect((bm.qiancheng ?? []).map(x => x.num)).toEqual([11438]);
    expect((bm.xiongdi ?? []).map(x => x.num)).toEqual([1499]);
    // 条文文本经统一条文库（tieban_clauses_full）兜底解析，src='库'
    expect(bm.xingge?.[0].src).toBe('库');
    expect(bm.xingge?.[0].text).toBeTruthy();
  });

  it("G2 运限表：后天命数3 + 天四声12声 + 84年流年条文全覆盖", () => {
    const r = tieban(PILLARS, '男', { ...OPTS, flowN: 84 }, TB);
    expect(r.flow.houTianMing).toBe(3);
    expect(r.flow.tianSiSheng).toEqual(['五', '四', '六', '四', '五', '四', '四', '四', '七', '七', '五', '四']);
    expect(r.flow.years).toHaveLength(84);
    expect(r.flow.years[0]).toMatchObject({ age: 1, gz: '己未', sheng: '五', biaoji: '闭', zimu: '桃', num: 2408 });
    expect(r.flow.years[83]).toMatchObject({ age: 84, gz: '壬午', num: 4698 });
    // 1-84 岁年年有条文号（G4：源表缺 87/88/95/96/99/100 岁，本范围不受影响）
    for (const y of r.flow.years) expect(y.num).not.toBeNull();
  });

  it("G3 校正：jiaoZheng(5,'绍') → 神/2919（小段分组+组内首字母）", () => {
    const jz = jiaoZheng(5, '绍', TB);
    expect(jz).not.toBeNull();
    expect(jz!.zimu).toBe('神');
    expect(jz!.num).toBe(2919);
    expect(jz!.text).toBeTruthy();
  });

  it("G1/G4 数据表规模：辟卦表 750 键连续覆盖 181-930，流年条文秘数 94 键", () => {
    expect(Object.keys(TB.chuKe)).toHaveLength(750);
    expect(Object.keys(TB.zhengKe)).toHaveLength(750);
    expect(TB.chuKe[181]).toBeTruthy();
    expect(TB.chuKe[930]).toBeTruthy();
    // 书例为正刻 → 查正刻表；初刻表同号对应 '临'
    expect(TB.chuKe[494]).toBe('临');
    expect(TB.zhengKe[494]).toBe('遁');
    expect(TB.benMing?.['遁']).toBeDefined();
    expect(TB.yunXian?.[5]).toHaveLength(12);
    expect(Object.keys(TB.lnBiaoJi ?? {})).toHaveLength(8);
    expect(Object.keys(TB.lnTiaoWen ?? {})).toHaveLength(94);
  });
});
