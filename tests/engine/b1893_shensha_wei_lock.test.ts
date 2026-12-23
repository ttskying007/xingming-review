// B1893 锁：《张果星宗》神煞位补全（B1881 登记 FN 缺口）
// 语料：zhangguo_xingzong.txt 11090~12420。
// 四线：J1 天经地纬（五虎遁至命宫干支）/J2 注受（月支→宫表）/J3 天乙玉堂（年干→支表+日月临）/J4 文昌入垣。
// 诚实登记：天马地驿/职元局主/卦气/斗标不实装。
import { describe, it, expect } from 'vitest';
import {
  assessShenshaWei, WUHU_QI, dunGanOf, ZHI_WUXING, ZHUSHOU_MAP,
  TIANYI_MAP, YUTANG_MAP, WENCHANG_MAP, GAN_LU, ZHI_MA,
} from '../../src/engine/qizheng/qizheng_shensha_wei';
import type { AstroChart, StarPosition } from '../../src/engine/types';

function mkStar(name: string, palace: string): StarPosition {
  return {
    name, palaceName: palace, mansionName: '氐', mansionDeg: 1,
    absoluteDegree: 0, sign: palace, signRuler: '', isDaytime: true,
  } as unknown as StarPosition;
}

function mkChart(opts: {
  yearGan?: string; yearZhi?: string; monthZhi?: string; hourZhi?: string; night?: boolean;
  mingGong?: string; stars?: StarPosition[];
}): AstroChart {
  const map: Record<string, StarPosition> = {};
  for (const s of opts.stars ?? []) map[s.name] = s;
  return {
    stars: map, isDaytime: !opts.night, mingGongName: opts.mingGong ?? '子',
    mingDuName: '氐', shenGongName: opts.mingGong ?? '子', shenDuName: '氐',
    bazi: {
      year: { gan: opts.yearGan ?? '甲', zhi: opts.yearZhi ?? '子' },
      month: { zhi: opts.monthZhi ?? '寅' },
      hour: { zhi: opts.hourZhi ?? '子' },
    },
  } as unknown as AstroChart;
}

describe('B1893 神煞位补全', () => {
  it('1.1 五虎遁表锁（甲己丙寅首）+ 语料例证（甲生人寅上坐命→丙火天经/寅木地纬）', () => {
    expect(WUHU_QI['甲']).toBe('丙');
    expect(WUHU_QI['己']).toBe('丙');
    expect(WUHU_QI['乙']).toBe('戊');
    expect(dunGanOf('甲', '寅')).toBe('丙');
    expect(ZHI_WUXING['寅']).toBe('木');
    const notes = assessShenshaWei(mkChart({ yearGan: '甲', mingGong: '寅' }));
    const jw = notes.find((n) => n.rule === '天经地纬');
    expect(jw).toBeTruthy();
    expect(jw!.verdict).toContain('丙');
    expect(jw!.verdict).toContain('天经属火');
    expect(jw!.verdict).toContain('地纬属木');
  });

  it('1.2 支神五行锁（切不可以寅亥二宫属木论——亥属水）', () => {
    expect(ZHI_WUXING['亥']).toBe('水');
    expect(ZHI_WUXING['辰']).toBe('土');
    expect(ZHI_WUXING['申']).toBe('金');
  });

  it('1.3 注受表锁（正七子/四酉十卯）+ 命宫逢之', () => {
    expect(ZHUSHOU_MAP['寅']).toBe('子');
    expect(ZHUSHOU_MAP['申']).toBe('子');
    expect(ZHUSHOU_MAP['巳']).toBe('酉');
    expect(ZHUSHOU_MAP['亥']).toBe('卯');
    const notes = assessShenshaWei(mkChart({ monthZhi: '寅', mingGong: '子' }));
    const zs = notes.find((n) => n.rule === '注受');
    expect(zs).toBeTruthy();
    expect(zs!.verdict).toContain('富荣');
  });

  it('1.4 天乙昼贵（甲见未）+ 太阳临之', () => {
    expect(TIANYI_MAP['甲']).toBe('未');
    expect(TIANYI_MAP['戊']).toBe('丑');
    const notes = assessShenshaWei(mkChart({ yearGan: '甲', stars: [mkStar('太阳', '未')] }));
    const ty = notes.find((n) => n.rule === '天乙贵人');
    expect(ty).toBeTruthy();
    expect(ty!.verdict).toContain('昼贵');
  });

  it('1.5 玉堂夜贵（甲见丑）+ 太阴临之', () => {
    expect(YUTANG_MAP['甲']).toBe('丑');
    const notes = assessShenshaWei(mkChart({ yearGan: '甲', stars: [mkStar('太阴', '丑')] }));
    const yt = notes.find((n) => n.rule === '玉堂贵人');
    expect(yt).toBeTruthy();
    expect(yt!.verdict).toContain('夜贵');
  });

  it('1.6 文昌入垣（甲见巳命宫坐之+辛独以戌）', () => {
    expect(WENCHANG_MAP['甲']).toBe('巳');
    expect(WENCHANG_MAP['辛']).toBe('戌');
    expect(WENCHANG_MAP['壬']).toBe('寅');
    const notes = assessShenshaWei(mkChart({ yearGan: '甲', mingGong: '巳' }));
    const wc = notes.find((n) => n.rule === '文昌入垣');
    expect(wc).toBeTruthy();
    expect(wc!.verdict).toContain('大贵');
    const notes2 = assessShenshaWei(mkChart({ yearGan: '辛', mingGong: '戌' }));
    const wc2 = notes2.find((n) => n.rule === '文昌入垣');
    expect(wc2!.verdict).toContain('独辛');
  });

  it('1.7 干净盘零注（甲年命宫亥+日月巳午+卯月）', () => {
    const notes = assessShenshaWei(mkChart({
      yearGan: '甲', mingGong: '亥', monthZhi: '卯',
      stars: [mkStar('太阳', '巳'), mkStar('太阴', '午')],
    }));
    // 甲命亥宫：天经=癸水注记仍出（恒在）；注受卯月→亥=命宫！换戌月（注受寅≠亥）
    expect(notes.find((n) => n.rule === '天乙贵人')).toBeUndefined();
    expect(notes.find((n) => n.rule === '玉堂贵人')).toBeUndefined();
    expect(notes.find((n) => n.rule === '文昌入垣')).toBeUndefined();
    expect(notes.find((n) => n.rule === '天经地纬')).toBeTruthy();
  });

  it('1.7b 遁界诚实锁（命宫子/丑——五虎遁自寅起，遁不到=天经地纬不注）', () => {
    const notes = assessShenshaWei(mkChart({ yearGan: '甲', mingGong: '子' }));
    expect(dunGanOf('甲', '子')).toBeNull();
    expect(dunGanOf('甲', '丑')).toBeNull();
    expect(notes.find((n) => n.rule === '天经地纬')).toBeUndefined();
  });

  it('1.8 语证结构锁（每条带古籍引文）', () => {
    const notes = assessShenshaWei(mkChart({ yearGan: '甲', mingGong: '寅', monthZhi: '寅' }));
    for (const n of notes) {
      expect(n.quote.length).toBeGreaterThan(10);
    }
  });

  it('1.9 接线锚（processor_natal + types 字段）', () => {
    const proc = readProc();
    expect(proc).toContain('assessShenshaWei');
    expect(proc).toContain('qizhengShenshaNotes');
    const types = readTypes();
    expect(types).toContain('qizhengShenshaNotes?');
  });
  it('1.10 J5 天马地驿（语料例证：甲生人寅上安命——官禄巳遁得己巳，天马午/地驿亥）', () => {
    expect(GAN_LU['己']).toBe('午');
    expect(ZHI_MA['巳']).toBe('亥');
    const notes = assessShenshaWei(mkChart({ yearGan: '甲', mingGong: '寅' }));
    const tm = notes.find((n) => n.rule.startsWith('天马'));
    expect(tm).toBeTruthy();
    expect(tm!.verdict).toContain('天马在午');
    expect(tm!.verdict).toContain('地驿在亥');
  });

  it('1.11 J6 斗标（语料例证：正月卯时生→斗标在未）+坐命命中线', () => {
    const chart2 = mkChart({ monthZhi: '寅', hourZhi: '卯', mingGong: '未' });
    const notes = assessShenshaWei(chart2);
    const db = notes.find((n) => n.rule === '斗标坐命');
    expect(db).toBeTruthy();
    expect(db!.verdict).toContain('斗标在未');
  });

  it('1.12 J5/J6 接线后旧用例回归（1.1/1.7 不受新增线影响）', () => {
    const notes = assessShenshaWei(mkChart({ yearGan: '甲', mingGong: '寅' }));
    expect(notes.find((n) => n.rule === '天经地纬')).toBeTruthy();
    expect(notes.find((n) => n.rule === '注受')).toBeUndefined(); // 寅月子→注受子≠寅命
  });

  it('1.13 J7 职元（语料例证：甲年寅上安命——亥起甲顺数至寅得丁，丁火为职元）', () => {
    const notes = assessShenshaWei(mkChart({ yearGan: '甲', mingGong: '寅' }));
    const zy = notes.find((n) => n.rule.startsWith('职元'));
    expect(zy).toBeTruthy();
    expect(zy!.verdict).toContain('得丁');
    expect(zy!.verdict).toContain('丁火');
  });

  it('1.14 J8 局主（语料例证：职元丁与壬合，取壬计为局主——计都临命宫）', () => {
    const notes = assessShenshaWei(mkChart({
      yearGan: '甲', mingGong: '寅',
      stars: [mkStar('计都', '寅')],
    }));
    const jz = notes.find((n) => n.rule === '局主');
    expect(jz).toBeTruthy();
    expect(jz!.verdict).toContain('计都');
    expect(jz!.verdict).toContain('临命');
  });

  it('1.15 J9 卦气双例证（甲年太阳酉→逆数得丙→丙禄已；乙年太阴卯→逆数得庚→庚居申）', () => {
    const n1 = assessShenshaWei(mkChart({ yearGan: '甲', stars: [mkStar('太阳', '酉')] }));
    const g1 = n1.find((n) => n.rule.startsWith('卦气'));
    expect(g1).toBeTruthy();
    expect(g1!.verdict).toContain('得丙');
    expect(g1!.verdict).toContain('卦气在巳');
    const n2 = assessShenshaWei(mkChart({ yearGan: '乙', night: true, stars: [mkStar('太阴', '卯')] }));
    const g2 = n2.find((n) => n.rule.startsWith('卦气'));
    expect(g2).toBeTruthy();
    expect(g2!.verdict).toContain('得庚');
    expect(g2!.verdict).toContain('卦气在申');
  });

  it('1.16 无日月→卦气诚实跳过（职元不受影响恒注）', () => {
    const notes = assessShenshaWei(mkChart({ yearGan: '甲', mingGong: '寅' }));
    expect(notes.find((n) => n.rule.startsWith('卦气'))).toBeUndefined();
    expect(notes.find((n) => n.rule.startsWith('职元'))).toBeTruthy();
  });
});

function readProc(): string {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('fs').readFileSync('src/engine/processor_natal.ts', 'utf-8');
}
function readTypes(): string {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('fs').readFileSync('src/engine/types.ts', 'utf-8');
}
