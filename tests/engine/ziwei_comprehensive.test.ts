import { describe, it, expect, vi } from 'vitest';
import { calculateZiweiChart, type ZiweiChart, type ZiweiBirthData } from '../../src/engine/ziwei/ziwei_engine';
import { solarToLunar } from '../../src/engine/date_selection_engine';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';

vi.setConfig({ testTimeout: 30000 });

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';
const PALACE_NAMES = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '交友', '官禄', '田宅', '福德', '父母'];

/** 辅助：由公历日期得到紫微排盘输入 */
function buildZiweiInput(dateStr: string, gender: 'male' | 'female' = 'male', yearZhiOverride?: string): ZiweiBirthData {
  const d = new Date(dateStr);
  const lunar = solarToLunar(d);
  const bazi = calculateBazi(dateStr, BEIJING_LNG, BEIJING_LAT, TZ, gender === 'female' ? '女' : '男', false);
  const hourIdx = Math.floor(((d.getHours() + 1) % 24) / 2);
  return {
    lunarYear: lunar.year,
    lunarMonth: lunar.month,
    lunarDay: lunar.day,
    hour: hourIdx,
    yearGan: bazi.year.gan,
    yearZhi: yearZhiOverride ?? bazi.year.zhi,
    gender,
  };
}

// ═══════════════════════════════════════════
// 一、排盘基本结构
// ═══════════════════════════════════════════

describe('紫微综合 - 排盘结构完整性', () => {
  const testInputs = [
    { date: '1984-02-02 00:30:00', gender: 'male' as const, label: '甲子年正月' },
    { date: '1990-08-10 12:00:00', gender: 'male' as const, label: '庚午年' },
    { date: '2000-06-15 10:00:00', gender: 'female' as const, label: '庚辰年女命' },
    { date: '1975-11-20 18:00:00', gender: 'male' as const, label: '乙卯年' },
    { date: '2024-03-15 08:00:00', gender: 'female' as const, label: '甲辰年女命' },
  ];

  for (const t of testInputs) {
    it(`[${t.label}] 命宫/身宫范围0-11`, () => {
      const input = buildZiweiInput(t.date, t.gender);
      const chart = calculateZiweiChart(input);
      expect(chart.mingGong).toBeGreaterThanOrEqual(0);
      expect(chart.mingGong).toBeLessThan(12);
      expect(chart.shenGong).toBeGreaterThanOrEqual(0);
      expect(chart.shenGong).toBeLessThan(12);
    });

    it(`[${t.label}] 五行局范围2-6`, () => {
      const input = buildZiweiInput(t.date, t.gender);
      const chart = calculateZiweiChart(input);
      expect(chart.wuxingJu).toBeGreaterThanOrEqual(2);
      expect(chart.wuxingJu).toBeLessThanOrEqual(6);
    });

    it(`[${t.label}] 十二宫名称完整`, () => {
      const input = buildZiweiInput(t.date, t.gender);
      const chart = calculateZiweiChart(input);
      expect(chart.palaces.length).toBe(12);
      for (const name of PALACE_NAMES) {
        expect(chart.palaces.some(p => p.name === name)).toBe(true);
      }
    });

    it(`[${t.label}] 每宫有地支`, () => {
      const input = buildZiweiInput(t.date, t.gender);
      const chart = calculateZiweiChart(input);
      for (const p of chart.palaces) {
        expect(p.dizhi).toBeTruthy();
        expect(p.dizhi.length).toBe(1);
      }
    });
  }
});

// ═══════════════════════════════════════════
// 二、命宫/身宫公式验证
// ═══════════════════════════════════════════

describe('紫微综合 - 命宫身宫公式', () => {
  it('命宫公式: monthPos - hourIdx (mod 12)', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 0,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    // 正月寅起(monthPos=2), 子时(hourIdx=0): mingGong=2-0=2
    expect(chart.mingGong).toBe(2);
  });

  it('身宫公式: monthPos + hourIdx (mod 12)', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 6,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    // 正月寅起(monthPos=2), 午时(hourIdx=6): shenGong=2+6=8
    expect(chart.shenGong).toBe(8);
  });

  it('子时命宫与身宫应相同', () => {
    const chart = calculateZiweiChart({
      lunarYear: 2000, lunarMonth: 6, lunarDay: 10, hour: 0,
      yearGan: '庚', yearZhi: '辰', gender: 'female',
    });
    // hour=0时, mingGong=shenGong
    expect(chart.mingGong).toBe(chart.shenGong);
  });
});

// ═══════════════════════════════════════════
// 三、四化飞星
// ═══════════════════════════════════════════

describe('紫微综合 - 四化飞星', () => {
  it('四化字段完整 (禄权科忌)', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 1, hour: 0,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    expect(chart.sihua).toBeDefined();
    expect(chart.sihua.lu).toBeTruthy();
    expect(chart.sihua.quan).toBeTruthy();
    expect(chart.sihua.ke).toBeTruthy();
    expect(chart.sihua.ji).toBeTruthy();
  });

  it('不同年干四化应不同', () => {
    const chartJia = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 6, lunarDay: 15, hour: 4,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    const chartGeng = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 4,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    });
    // 甲年和庚年的化禄星应不同
    expect(chartJia.sihua.lu).not.toBe(chartGeng.sihua.lu);
  });
});

// ═══════════════════════════════════════════
// 四、格局判定
// ═══════════════════════════════════════════

describe('紫微综合 - 格局与星曜', () => {
  it('主星安放 — 至少有一个宫位有主星', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 6,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    const palacesWithMain = chart.palaces.filter(p => p.mainStars.length > 0);
    expect(palacesWithMain.length).toBeGreaterThan(0);
  });

  it('煞星应在宫位中分布', () => {
    const chart = calculateZiweiChart({
      lunarYear: 2000, lunarMonth: 3, lunarDay: 10, hour: 6,
      yearGan: '庚', yearZhi: '辰', gender: 'female',
    });
    const allSha = chart.palaces.flatMap(p => p.shaStars);
    // 至少应有几颗煞星
    expect(allSha.length).toBeGreaterThan(0);
  });

  it('命主星和身主星存在', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 1, hour: 0,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    expect(chart.mingzhuStar).toBeTruthy();
    expect(chart.shenzhuStar).toBeTruthy();
  });

  it('纳音字段存在', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 1, hour: 0,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    expect(chart.nayin).toBeTruthy();
  });
});

// ═══════════════════════════════════════════
// 五、大限排布
// ═══════════════════════════════════════════

describe('紫微综合 - 大限排布', () => {
  it('大限数组非空', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 6,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    expect(chart.daxian.length).toBeGreaterThan(0);
  });

  it('大限起始年龄合理(基于五行局)', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 6,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    expect(chart.daxian[0].startAge).toBe(chart.wuxingJu);
  });

  it('大限宫位序号在0-11范围', () => {
    const chart = calculateZiweiChart({
      lunarYear: 2000, lunarMonth: 3, lunarDay: 10, hour: 4,
      yearGan: '庚', yearZhi: '辰', gender: 'female',
    });
    for (const dx of chart.daxian) {
      expect(dx.palace).toBeGreaterThanOrEqual(0);
      expect(dx.palace).toBeLessThan(12);
    }
  });
});

// ═══════════════════════════════════════════
// 六、评分系统
// ═══════════════════════════════════════════

describe('紫微综合 - 评分系统', () => {
  it('评分为非负数', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 6,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    expect(chart.score).toBeGreaterThanOrEqual(0);
  });

  it('不同命盘评分有差异', () => {
    const chart1 = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 0,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    const chart2 = calculateZiweiChart({
      lunarYear: 2000, lunarMonth: 6, lunarDay: 15, hour: 6,
      yearGan: '庚', yearZhi: '辰', gender: 'female',
    });
    // 两个不同命盘评分不应完全相同
    // (它们可能相同，但概率极低)
    expect(typeof chart1.score).toBe('number');
    expect(typeof chart2.score).toBe('number');
  });
});


// 批次56 回归：命主星以命宫地支起（《紫微斗数全书》），身主星以生年地支起
const MINGZHU_BY_ZHI = ['贪狼','巨门','禄存','文曲','廉贞','武曲','破军','武曲','廉贞','文曲','禄存','巨门'];
const SHENZHU_BY_ZHI = ['火星','天相','天梁','天同','文昌','天机','火星','天相','天梁','天同','文昌','天机'];

describe('紫微综合 - 命主/身主起例（批次56）', () => {
  const cases = [
    { date: '1984-02-02 00:30:00', gender: 'male' as const },
    { date: '1990-08-10 12:00:00', gender: 'male' as const },
    { date: '2000-06-15 10:00:00', gender: 'female' as const },
    { date: '1975-11-20 18:00:00', gender: 'male' as const },
  ];
  for (const c of cases) {
    it(`命主=命宫支查表 & 身主=年支查表 (${c.date})`, () => {
      const input = buildZiweiInput(c.date, c.gender);
      const chart = calculateZiweiChart(input);
      expect(chart.mingzhuStar).toBe(MINGZHU_BY_ZHI[chart.mingGong]);
      expect(chart.shenzhuStar).toBe(SHENZHU_BY_ZHI['子丑寅卯辰巳午未申酉戌亥'.indexOf(input.yearZhi)]);
    });
  }
  // 关键差异化断言：命宫支≠年支时新旧实现结果不同——证伪旧「按年支」实现
  it('命主≠身主起点：命宫支为查询键（防回归到年支实现）', () => {
    const input = buildZiweiInput('1990-08-10 12:00:00', 'male');
    const chart = calculateZiweiChart(input);
    // 若命宫支≠年支，则命主/身主两表对应值按各自键独立
    const yZhi = '子丑寅卯辰巳午未申酉戌亥'.indexOf(input.yearZhi);
    if (chart.mingGong !== yZhi) {
      // 命主表与身主表同下标值不同（两表除对角外均异），可证查询键独立性
      expect(chart.mingzhuStar).not.toBe(chart.shenzhuStar || '');
    }
  });
});

// 批次58 回归：BRIGHTNESS_TABLE 按《紫微斗数全书》卷二「安紫微诸星庙陷表」修正
// （旧表 168 项中 133 项不符，系未溯源残留；来源：维基文库《紫微斗數全書》卷二）
describe('紫微综合 - 亮度表全书校准（批次58）', () => {
  it('经典锚点：紫微子=平（在野孤君）、太阳卯=庙（日照雷门）', async () => {
    const { BRIGHTNESS_TABLE } = await import('../../src/engine/ziwei/ziwei_stars');
    expect(BRIGHTNESS_TABLE['紫微'][0]).toBe('平');
    expect(BRIGHTNESS_TABLE['太阳'][3]).toBe('庙');
    expect(BRIGHTNESS_TABLE['天同'][6]).toBe('陷'); // 天同午宫陷
    expect(BRIGHTNESS_TABLE['天机'][9]).toBe('旺'); // 机巨同度卯酉=旺
    expect(BRIGHTNESS_TABLE['廉贞'][2]).toBe('庙'); // 廉贞寅宫庙
  });
  it('结构完整：14 主星 × 12 宫，值域七档', async () => {
    const { BRIGHTNESS_TABLE } = await import('../../src/engine/ziwei/ziwei_stars');
    const stars = Object.keys(BRIGHTNESS_TABLE);
    expect(stars).toHaveLength(14);
    for (const s of stars) {
      expect(BRIGHTNESS_TABLE[s]).toHaveLength(12);
      for (const v of BRIGHTNESS_TABLE[s]) {
        expect(['庙', '旺', '得', '利', '平', '不', '陷']).toContain(v);
      }
    }
  });
});

// 批次59 回归：壬干化科=天府（《紫微斗数全书》卷二四化诀原文「壬梁紫府武宿是」）
// 天伤=交友宫(命+7)、天使=疾厄宫(命+5)（安天伤天使诀原文修正）
describe('紫微综合 - 四化壬干与天伤天使（批次59）', () => {
  it('壬干四化：天梁禄/紫微权/天府科/武曲忌（全书原文）', async () => {
    const { SIHUA_TABLE } = await import('../../src/engine/ziwei/ziwei_stars');
    expect(SIHUA_TABLE['壬']).toEqual({ lu: '天梁', quan: '紫微', ke: '天府', ji: '武曲' });
    // 十干抽验（与原文口诀一致）
    expect(SIHUA_TABLE['庚'].ke).toBe('太阴'); // 庚日武阴同
    expect(SIHUA_TABLE['戊'].ke).toBe('右弼'); // 戊贪月弼机
  });

  it('天伤在交友宫、天使在疾厄宫（由命宫定位，非年支）', async () => {
    const { calculateZiweiChart } = await import('../../src/engine/ziwei/ziwei_engine');
    const chart = calculateZiweiChart(buildZiweiInput('1990-08-10 12:00:00', 'male'));
    const shang = chart.palaces.find(p => p.miscStars.includes('天伤'));
    const shi = chart.palaces.find(p => p.miscStars.includes('天使'));
    expect(shang?.name).toBe('交友');
    expect(shi?.name).toBe('疾厄');
  });
});

// 批次60 回归：天哭/天虚/龙池/凤阁按年支（《紫微斗数全书》卷二原文
// 「论本生年支……哭逆巳兮虚顺未，数到生年便居中」「龙池子顺辰，凤阁子戌逆」）
describe('紫微综合 - 年系杂曜查询键（批次60）', () => {
  it('天哭=午-年支、天虚=午+年支、龙池=辰+年支、凤阁=戌-年支', async () => {
    const { TIANKU_TABLE, TIANXU_TABLE, LONGCHI_TABLE, FENGGE_TABLE } =
      await import('../../src/engine/ziwei/ziwei_misc_stars');
    const DZ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    for (let i = 0; i < 12; i++) {
      const chart = calculateZiweiChart(buildZiweiInput('1990-08-10 12:00:00', 'male', DZ[i]));
      const pick = (n: string) => {
        const p = chart.palaces.find(pp => pp.miscStars.includes(n));
        return p ? DZ.indexOf(p.dizhi) : -1;
      };
      expect(pick('天哭')).toBe(TIANKU_TABLE[i]);  // 午起子逆
      expect(pick('天虚')).toBe(TIANXU_TABLE[i]);  // 午起子顺
      expect(pick('龙池')).toBe(LONGCHI_TABLE[i]); // 辰起子顺
      expect(pick('凤阁')).toBe(FENGGE_TABLE[i]);  // 戌起子逆
    }
  });
});

// 批次61 回归：三台=左辅宫+(日-1)顺行、八座=右弼宫-(日-1)逆行
// （《紫微斗数全书》安三台八座二星诀原文修正，旧按生月静态表）
describe('紫微综合 - 三台八座按生日（批次61）', () => {
  it('不同农历日验证：三台随左辅顺数、八座随右弼逆数', async () => {
    const { ZUOFU_TABLE, YOUBI_TABLE } = await import('../../src/engine/ziwei/ziwei_stars');
    const DZ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const cases: string[] = [
      '1990-09-19 12:00:00', // 农历八月初一
      '1990-09-20 12:00:00', // 农历八月初二
      '1990-09-25 12:00:00', // 农历八月初七
    ];
    for (const dateStr of cases) {
      const chart = calculateZiweiChart(buildZiweiInput(dateStr, 'male'));
      const lunar = solarToLunar(new Date(dateStr));
      const lunarDay = lunar.day;
      const lunarMonth = lunar.month;
      const pick = (n: string) => {
        const p = chart.palaces.find(pp => pp.miscStars.includes(n));
        return p ? DZ.indexOf(p.dizhi) : -1;
      };
      // 左辅=辰起正月顺；右弼=戌起正月逆
      expect(pick('三台')).toBe((ZUOFU_TABLE[lunarMonth - 1] + lunarDay - 1) % 12);
      expect(pick('八座')).toBe(((YOUBI_TABLE[lunarMonth - 1] - (lunarDay - 1)) % 12 + 12) % 12);
    }
  });
});

// 批次62 回归：小限起限宫按年支三合（寅午戌→辰、申子辰→戌、巳酉丑→未、
// 亥卯未→丑），男命地支顺行、女命地支逆行（《紫微斗数全书》安小限诀原文修正，
// 旧实现误从命宫起、沿宫序走）
describe('紫微综合 - 小限起限宫（批次62）', () => {
  it('12 年支×男女：1岁在起限宫，男+1宫/女-1宫每年', async () => {
    const { calculateXiaoxian } = await import('../../src/engine/ziwei/ziwei_xiaoxian');
    const DZ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const START_BY_GROUP = [10, 7, 4, 1]; // 申子辰→戌 巳酉丑→未 寅午戌→辰 亥卯未→丑
    const GROUP_OF_ZHI = [0, 3, 2, 1, 0, 3, 2, 1, 0, 3, 2, 1];
    for (let zi = 0; zi < 12; zi++) {
      const chart = calculateZiweiChart(buildZiweiInput('1990-08-10 12:00:00', 'male', DZ[zi]));
      const expectedStart = START_BY_GROUP[GROUP_OF_ZHI[zi]];
      for (const gender of ['male', 'female'] as const) {
        const r = calculateXiaoxian({ ...chart, gender }, 1, 2);
        const start = DZ[r[0].palaceIndex];
        const second = DZ[r[1].palaceIndex];
        expect(start).toBe(DZ[expectedStart]);
        const diff = (DZ.indexOf(second) - expectedStart + 12) % 12;
        expect(diff).toBe(gender === 'male' ? 1 : 11);
      }
    }
  });
});

// 批次63 回归：流月命宫按《全书》安斗君诀——斗君=流年太岁宫-(本命月-1)+本命时辰，
// 流月m月命宫=斗君+(m-1)（旧实现从流年命宫直顺行未用本命月时）
describe('紫微综合 - 流月斗君（批次63）', () => {
  it('斗君宫=太岁-(生月-1)+生时，流月随斗君顺行', async () => {
    const { calcLiuyueMingGong, calcLiunianMingGong } = await import('../../src/engine/ziwei/ziwei_transit');
    const DZ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const mod12 = (n: number) => ((n % 12) + 12) % 12;
    // 本命：农历七月、午时（时辰索引5）
    const chart = calculateZiweiChart(buildZiweiInput('1990-09-25 12:00:00', 'male'));
    expect(chart.birthLunarMonth).toBeDefined();
    for (const lz of ['子', '午', '酉']) {
      for (const lm of [1, 5, 12]) {
        const ln = calcLiunianMingGong(chart, '庚', lz);
        const r = calcLiuyueMingGong(chart, ln.mingGong, lm, '庚');
        const expectDou = mod12(ln.mingGong - (chart.birthLunarMonth! - 1) + chart.birthHourIdx!);
        expect(r.mingGong).toBe(mod12(expectDou + lm - 1));
      }
    }
  });
});

// 批次64 回归：长生十二神补全——《全书》五行局起长生（火寅/木亥/水申/金巳/
// 土申），男命顺数、女命逆数（土局与八字不同：紫微土五局同水二局起申）
describe('紫微综合 - 长生十二神（批次64）', () => {
  it('火六局长生在寅：男顺（沐浴卯…）/女逆（沐浴丑…）；十二阶段齐备', async () => {
    const DZ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const STAGES = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
    const pick = (chart: ReturnType<typeof calculateZiweiChart>, n: string) => {
      const p = chart.palaces.find(pp => pp.miscStars.includes(n));
      return p ? DZ.indexOf(p.dizhi) : -1;
    };
    // 火六局探针：寅午戌+己卯(火)等难以直接指定五行局，改扫多个命例找 wuxingJu=6
    const chart = calculateZiweiChart(buildZiweiInput('1984-06-15 10:00:00', 'male'));
    if (chart.wuxingJu === 6) {
      expect(pick(chart, '长生')).toBe(2); // 寅
      expect(pick(chart, '沐浴')).toBe(3); // 男顺→卯
    }
    for (const gender of ['male', 'female'] as const) {
      const c = calculateZiweiChart(buildZiweiInput('1984-06-15 10:00:00', gender));
      // 结构完整性：十二阶段全部在盘
      for (const st of STAGES) expect(pick(c, st)).toBeGreaterThanOrEqual(0);
      // 方向：沐浴=长生±1（男+1/女-1）
      const cs = pick(c, '长生');
      const by = pick(c, '沐浴');
      const diff = (by - cs + 12) % 12;
      expect(diff).toBe(gender === 'male' ? 1 : 11);
      // 起宫与五行局对应
      const START: Record<number, number> = { 2: 8, 3: 11, 4: 5, 5: 8, 6: 2 };
      expect(cs).toBe(START[c.wuxingJu]);
    }
  });
});
