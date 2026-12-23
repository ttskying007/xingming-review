import { describe, it, expect } from 'vitest';
import { SHENSHA_LIB, SHENSHA_NAMES } from '../../../src/engine/bazi/shensha_lib';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../../src/engine/bazi/shensha_calc';
import { get60Ganzhi } from '../../../src/engine/bazi/ganzhi';

// ═══════════════════════════════ 库完整性 ═══════════════════════════════

describe('神煞库完整性（314 条，B277 后）', () => {
  it('SHENSHA_LIB 共 297 条', () => {
    // B259：移除黄道六吉 j039-j044 + 黑道六 x013-x018 共 12 条年支化混植（B243 判决补清），301→289
    // B268：补建福星贵人 j057 + 学堂 j058 + 词馆 j059（吉神）+ 流霞 x093（凶神不计分），289→293
    // B269：补建天地转煞 n041/n042（季节·日柱），293→295
    // B270：补挂地下三奇 n039 / 人中三奇 n040（sanqiHit 三型早已支持，lib 缺口补齐），295→297
    // B271：补建天刑 n043 / 天伤 n044（五行精纪引广录，时支相对位，单源不计分），297→299
    // B272：补建劫煞家族四煞 x096-x099（天煞/地煞/岁煞/刑煞，通会明文起例+大成歌诀双源），299→303
    // B274：补建破煞 x100（六破，精纪引李虚中书+通会双源）+暴败杀 x101（精纪引穿珠指掌单源不计分），303→305
    // B275：补建白虎杀 x102（纳音胎位双源）+天屠杀 x103（日时隔二位双源），305→307
    // B276：补建挂剑杀 x104/天火杀 x105（双源）+天刑煞八字版 x106（单源不计分），307→310
    // B277：补建自缢杀 x107（双源）+点头杀 x108/无形鬼 x109/破外杀 x110（精纪单源不计分），310→314
    // B291：补建无成杀 x111/阴杀 x112/阳杀 x113/真亡杀 x114（均精纪单源不计分），314→318
    // B294：补建头戴杀 x115/离祖杀 x116/戟锋杀 x117/伏尸杀 x118/又伏尸杀 x119（均精纪单源不计分），318→323
    // B298：补建血光煞 x120（精纪引广信集+通会+神峰三源互证计分）+又血光杀 x121/劫头杀 x122/劫头鬼 x123（均精纪单源不计分），323→327
    // B301：补建颠倒杀 x124 +隔宿杀 x125，327→329；B946：补建攀鞍 j060（柱层已显示而计分库无条目），329→330
    // B1307：补录 c090 下情关 / c091 金锁匙关（命海卷一明文，lib 缺口），358→360
    expect(SHENSHA_LIB.length).toBe(376); // B3255 对齐：B3009-B3028 后续批次落表 362→376（B1735 德秀贵人 j072/j073 360→362 在案）
  });

  it('分类计数：正统吉神 59（B976 五合·斗标 / B977 卦气·注受）/ 中性 / 大凶灾煞 / 婚恋 / 小儿关煞', () => {
    const count = (cat: string): number => SHENSHA_LIB.filter((d) => d.category === cat).length;
    expect(count('ji')).toBe(70); // B3255 对齐：66→70
    expect(count('neutral')).toBe(44);
    expect(count('xiong')).toBe(143); // B3255 对齐：135→143
    expect(count('marriage')).toBe(28); // B3255 对齐：26→28
    expect(count('children')).toBe(91);
  });

  it('id 全局唯一，SHENSHA_NAMES 名称全集亦无重复', () => {
    expect(new Set(SHENSHA_LIB.map((d) => d.id)).size).toBe(376); // B3255 对齐：362→376
    expect(SHENSHA_NAMES.size).toBe(376);
  });

  it('每条定义字段完备且符合规格', () => {
    for (const d of SHENSHA_LIB) {
      expect(d.id).toMatch(/^[jxncm]\d{3}$/);
      expect(d.name.length).toBeGreaterThan(0);
      expect(['ji', 'neutral', 'xiong', 'marriage', 'children']).toContain(d.category);
      expect(['all', 'liunian']).toContain(d.scope);
      expect(d.method.length).toBeGreaterThan(0);
    }
  });

  it('计算域覆盖：na 歌诀待补 / alias=6（B1259）/ combo=1 / 可计算 ≥125', () => {
    const na = SHENSHA_LIB.filter((d) => d.method === 'na').length;
    const alias = SHENSHA_LIB.filter((d) => d.method.startsWith('alias:')).length;
    const combo = SHENSHA_LIB.filter((d) => d.method.startsWith('combo:')).length;
    // B1：拱禄/拱贵/夹禄/黄幡/豹尾 5 条 + 勾煞/绞煞/六厄 3 条由 na 补为可算；
    // 勾神/绞神/灾煞星/劫煞星/亡神星 与主神煞同位双计分 → 回退 na（170→162）；
    // B259：时德 stub 化（+1 na），黄黑道 12 条移除（161+1=162）；
    // B263：天厨 stub 化（年/日干食神禄系 DSL 不可表达）；
    // B265：不将 stub 化（逐月干支组合日系 DSL 不可表达）
    expect(na).toBe(101); // B1294/B1295/B1296/B1307：c069 实装+1（新 children:*）后 c090/c091 补录直落 children:* 不占 na——基线 102 起逐批消na；另见 B966-B971 na→custom 落表
    expect(alias).toBe(7); // B919 五墓→custom；B1259 n036→alias；B3255 对齐 6→7
    expect(combo).toBe(1);
    expect(376 - na - alias - combo).toBeGreaterThanOrEqual(117); // B3255 对齐：基线 289→376
  });
});

// ═══════════════════════════════ 工具 ═══════════════════════════════

/** 快速构造输入 */
function input(parts: {
  y?: [string, string]; m?: [string, string]; d?: [string, string]; h?: [string, string];
  dayun?: [string, string]; liunian?: [string, string]; xiaoyun?: [string, string];
  g?: 'male' | 'female';
}): ShenshaCalcInput {
  const [yearGan = '甲', yearZhi = '子'] = parts.y ?? [];
  const [monthGan = '丙', monthZhi = '寅'] = parts.m ?? [];
  const [dayGan = '甲', dayZhi = '午'] = parts.d ?? [];
  const [hourGan = '甲', hourZhi = '子'] = parts.h ?? [];
  return {
    yearGan, yearZhi, monthGan, monthZhi, dayGan, dayZhi, hourGan, hourZhi,
    gender: parts.g,
    dayun: parts.dayun ? { gan: parts.dayun[0], zhi: parts.dayun[1] } : undefined,
    liunian: parts.liunian ? { gan: parts.liunian[0], zhi: parts.liunian[1] } : undefined,
    xiaoyun: parts.xiaoyun ? { gan: parts.xiaoyun[0], zhi: parts.xiaoyun[1] } : undefined,
  };
}

/** 断言结果中包含某 id（可选维度过滤） */
function hasId(results: ShenshaResult[], id: string, dim?: string): boolean {
  return results.some((r) => r.id === id && (!dim || r.dim === dim));
}

/** 取某 id 的结果（可选维度过滤：结果按 id+维度去重，跨维度时需指定 dim） */
function byId(results: ShenshaResult[], id: string, dim?: string): ShenshaResult | undefined {
  return results.find((r) => r.id === id && (!dim || r.dim === dim));
}

// ═══════════════════════════════ 命盘四柱命中性 ═══════════════════════════════

describe('命盘维度确定性命中', () => {
  it('案例 B：甲子年 甲子月 甲午日 甲戌时 → 沐浴/自刑/岁破/月破/太岁', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['甲', '子'], d: ['甲', '午'], h: ['甲', '戌'],
    }));
    for (const id of ['n004', 'x032', 'x028', 'x081', 'x001']) {
      expect(hasId(r, id, 'natal'), `应命中 ${id}`).toBe(true);
    }
    // 自刑看日支午；岁破/月破 = 日支午冲年支/月支子；太岁 = 年柱/月柱支子
    expect(byId(r, 'x032')!.trigger).toEqual(['日柱']);
    expect(byId(r, 'x028')!.trigger).toContain('日柱');
    expect(byId(r, 'x001')!.trigger).toEqual(expect.arrayContaining(['年柱', '月柱']));
  });

  it('案例 D：甲申年 己丑月 戊子日 甲寅时 → 阎王关命中/将军箭不命中（B1293 时支修正后）', () => {
    const r = calcShensha(input({
      y: ['甲', '申'], m: ['己', '丑'], d: ['戊', '子'], h: ['甲', '寅'],
    }));
    expect(hasId(r, 'c001', 'natal'), '阎王关（月支丑 = 申年三合对宫墓）').toBe(true);
    expect(byId(r, 'c001')!.trigger).toEqual(['月柱']);
    // B1293：将军箭改月支季查时支（命海全编卷一）；丑月=冬忌亥申巳，寅时∉忌组 → 不命中
    // （旧期望「冬月忌甲乙时干甲命中」为无古籍源的网源时干口径，已废弃）
    expect(hasId(r, 'c002', 'natal'), '冬月忌亥申巳时支，寅时不中').toBe(false);
  });

  it('B1293 将军箭命海对拍：四季忌时支逐季命中', () => {
    const cases: { m: [string, string]; h: [string, string]; why: string }[] = [
      { m: ['丁', '卯'], h: ['庚', '辰'], why: '春忌酉戌辰时支，辰命中' },
      { m: ['壬', '午'], h: ['丙', '子'], why: '夏忌未卯子时支，子命中' },
      { m: ['己', '酉'], h: ['戊', '丑'], why: '秋忌午寅丑时支，丑命中' },
      { m: ['己', '丑'], h: ['丁', '亥'], why: '冬忌亥申巳时支，亥命中' },
    ];
    for (const c of cases) {
      const r = calcShensha(input({
        y: ['甲', '申'], m: c.m, d: ['戊', '子'], h: c.h,
      }));
      expect(hasId(r, 'c002', 'natal'), `${c.why}（月${c.m[1]}时${c.h[1]}）`).toBe(true);
      expect(byId(r, 'c002')!.trigger).toEqual(['时柱']);
    }
  });

  it('四柱关：年支寅 + 日支申（同属寅申巳亥且不同）→ 日柱命中', () => {
    const r = calcShensha(input({
      y: ['甲', '寅'], m: ['丙', '寅'], d: ['庚', '申'], h: ['丙', '子'],
    }));
    expect(hasId(r, 'c003', 'natal')).toBe(true);
    expect(byId(r, 'c003')!.trigger).toEqual(['日柱']);
  });

  it('百日关：月支午冲年支子 → 月柱命中', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['庚', '午'], d: ['丙', '寅'], h: ['戊', '子'],
    }));
    expect(hasId(r, 'c004', 'natal')).toBe(true);
    expect(byId(r, 'c004')!.trigger).toEqual(['月柱']);
  });

  it('月德（寅月丙）与天德（寅月丁）', () => {
    const r1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['丙', '午'], h: ['戊', '子'] }));
    expect(hasId(r1, 'j004', 'natal')).toBe(true);
    const r2 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['丁', '卯'], h: ['庚', '子'] }));
    expect(hasId(r2, 'j003', 'natal')).toBe(true);
  });

  it('天赦（春戊寅）', () => {
    const r = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '寅'], h: ['壬', '子'] }));
    expect(hasId(r, 'j007', 'natal')).toBe(true);
  });

  it('三奇（天上乙丙丁，年月日顺排）', () => {
    const r = calcShensha(input({ y: ['乙', '巳'], m: ['丙', '戌'], d: ['丁', '未'], h: ['庚', '子'] }));
    expect(hasId(r, 'n017', 'natal')).toBe(true);
  });

  it('红鸾（子年落卯宫）与天喜（子年落酉宫）', () => {
    const r1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['乙', '卯'], h: ['丙', '子'] }));
    expect(hasId(r1, 'j023', 'natal')).toBe(true);
    const r2 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['乙', '酉'], h: ['丙', '子'] }));
    expect(hasId(r2, 'j022', 'natal')).toBe(true);
  });

  it('孤辰（亥年→寅）与寡宿（亥年→戌）', () => {
    const r1 = calcShensha(input({ y: ['乙', '亥'], m: ['戊', '寅'], d: ['甲', '寅'], h: ['甲', '子'] }));
    expect(hasId(r1, 'm007', 'natal')).toBe(true);
    const r2 = calcShensha(input({ y: ['乙', '亥'], m: ['戊', '寅'], d: ['甲', '戌'], h: ['甲', '子'] }));
    expect(hasId(r2, 'm006', 'natal')).toBe(true);
  });

  it('天罗（戌亥）与地网（辰巳）', () => {
    const r1 = calcShensha(input({ y: ['甲', '戌'], m: ['丙', '寅'], d: ['丙', '午'], h: ['戊', '子'] }));
    expect(hasId(r1, 'n018', 'natal')).toBe(true);
    const r2 = calcShensha(input({ y: ['甲', '辰'], m: ['丙', '寅'], d: ['丙', '午'], h: ['戊', '子'] }));
    expect(hasId(r2, 'n019', 'natal')).toBe(true);
  });

  it('月空/月厌（寅月→戌）与往亡（寅月→寅）', () => {
    const r1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '戌'], h: ['壬', '子'] }));
    expect(hasId(r1, 'j030', 'natal')).toBe(true); // 月空 = 寅 + 8 = 戌
    expect(hasId(r1, 'x037', 'natal')).toBe(true); // 月厌 = 寅月戌
    const r2 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['甲', '寅'], h: ['甲', '子'] }));
    expect(hasId(r2, 'x035', 'natal')).toBe(true); // 往亡 = 寅月寅
  });

  it('血忌/月煞（寅月→丑）', () => {
    const r = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['癸', '丑'], h: ['壬', '子'] }));
    expect(hasId(r, 'x036', 'natal')).toBe(true);
    expect(hasId(r, 'x027', 'natal')).toBe(true);
  });

  it('禄神（甲禄寅）与往亡共用盘，羊刃（甲刃卯）/天乙（甲贵丑未）/文昌（甲文巳）', () => {
    const r1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['甲', '寅'], h: ['甲', '子'] }));
    expect(hasId(r1, 'j010', 'natal')).toBe(true);
    const r2 = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['丙', '午'], h: ['戊', '子'] }));
    expect(hasId(r2, 'x019', 'natal')).toBe(true);
    const r3 = calcShensha(input({ y: ['甲', '子'], m: ['丁', '丑'], d: ['甲', '午'], h: ['甲', '子'] }));
    expect(hasId(r3, 'j001', 'natal')).toBe(true); // 天乙查日干甲 → [丑,未]，月支丑命中
    const r4 = calcShensha(input({ y: ['甲', '子'], m: ['己', '巳'], d: ['甲', '午'], h: ['甲', '子'] }));
    expect(hasId(r4, 'j008', 'natal')).toBe(true); // 文昌查日干甲 → [巳]，月支巳命中
  });
});

// ═══════════════════════════════ 特殊日柱集合 ═══════════════════════════════

describe('特殊日柱集合', () => {
  const cases: Array<{ day: [string, string]; ids: string[] }> = [
    { day: ['庚', '辰'], ids: ['x082'] },       // 魁罡
    { day: ['乙', '巳'], ids: ['m004'] },       // 孤鸾
    { day: ['丙', '子'], ids: ['x083'] },       // 阴差阳错
    { day: ['甲', '午'], ids: ['x084', 'n021'] }, // 金神 + 进神
    { day: ['壬', '辰'], ids: ['n022'] },       // 退神
    { day: ['甲', '辰'], ids: ['n023'] },       // 十恶大败
  ];
  const hourOf: Record<string, string> = { 庚: '丙', 乙: '丙', 丙: '戊', 甲: '甲', 壬: '庚' };

  for (const c of cases) {
    it(`${c.day.join('')}日 → ${c.ids.join('/')}`, () => {
      const hourGan = hourOf[c.day[0]] ?? '甲';
      const r = calcShensha(input({
        y: ['甲', '子'], m: ['丙', '寅'], d: c.day, h: [hourGan, '子'],
      }));
      for (const id of c.ids) {
        expect(hasId(r, id, 'natal'), `应命中 ${id}`).toBe(true);
      }
    });
  }
});

// ═══════════════════════════════ 流年维度 ═══════════════════════════════

describe('流年维度神煞（scope=liunian）', () => {
  const base = { y: ['甲', '子'] as [string, string], m: ['甲', '子'] as [string, string], d: ['甲', '午'] as [string, string], h: ['甲', '戌'] as [string, string] };

  it('流年丙午（午冲命盘年支子）→ 冲太岁', () => {
    const r = calcShensha(input({ ...base, liunian: ['丙', '午'] }));
    expect(hasId(r, 'x029', 'liunian')).toBe(true);
  });

  it('流年卯（命盘子年红鸾落卯）→ 红鸾星动', () => {
    const r = calcShensha(input({ ...base, liunian: ['丁', '卯'] }));
    expect(hasId(r, 'm008', 'liunian')).toBe(true);
  });

  it('流年酉（命盘子年天喜落酉）→ 天喜临门', () => {
    const r = calcShensha(input({ ...base, liunian: ['辛', '酉'] }));
    expect(hasId(r, 'm009', 'liunian')).toBe(true);
  });

  it('桃花淫乱（combo: scope=liunian，命盘原局同命中不触发）', () => {
    // 甲申年（桃花酉）甲午日（红艳午）+ 时支酉 → natal 维度 n001 与 m001 同命中
    const r = calcShensha(input({ y: ['甲', '申'], m: ['丙', '寅'], d: ['甲', '午'], h: ['癸', '酉'] }));
    expect(hasId(r, 'n001', 'natal')).toBe(true);
    expect(hasId(r, 'm001', 'natal')).toBe(true);
    // combo 自身 scope=liunian：原局维度即使双命中也不触发
    expect(hasId(r, 'm013', 'natal')).toBe(false);
  });

  it('桃花淫乱（流年维度桃花+红艳双命中 → 触发）', () => {
    // 命盘甲申年（桃花酉）日支酉；日干甲（红艳午）
    // 流年支午：流年维度桃花查表（午组→卯、酉组→午）含午 → n001 命中；红艳甲→午 → m001 命中
    const r = calcShensha(input({
      y: ['甲', '申'], m: ['丙', '寅'], d: ['甲', '酉'], h: ['甲', '子'],
      liunian: ['戊', '午'],
    }));
    expect(hasId(r, 'n001', 'liunian')).toBe(true);
    expect(hasId(r, 'm001', 'liunian')).toBe(true);
    expect(hasId(r, 'm013', 'liunian')).toBe(true);
    expect(byId(r, 'm013', 'liunian')!.trigger).toEqual(['组合']);
  });

  it('流年维度结果不入命盘维度、命盘结果不入流年维度', () => {
    const r = calcShensha(input({ ...base, liunian: ['丙', '午'] }));
    expect(hasId(r, 'x029', 'natal')).toBe(false);
    // x001 太岁在流年维度恒命中（流年柱 = 流年太岁，正确语义）
    expect(hasId(r, 'x001', 'liunian')).toBe(true);
    // 金神仅日柱判定 → 只入命盘维度，不入流年维度
    expect(hasId(r, 'x084', 'natal')).toBe(true);
    expect(hasId(r, 'x084', 'liunian')).toBe(false);
  });
});

// ═══════════════════════════════ 大运/小运维度 ═══════════════════════════════

describe('大运与全维度协同', () => {
  it('大运柱参与计算：午运冲命盘子年 → 岁破（dayun 维度）；大运恒落太岁位', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['甲', '子'], d: ['甲', '午'], h: ['甲', '戌'],
      dayun: ['戊', '午'],
    }));
    expect(hasId(r, 'x028', 'dayun')).toBe(true);   // 午 = 子之冲
    expect(hasId(r, 'x001', 'dayun')).toBe(true);   // 大运自身 = 该维太岁
    expect(byId(r, 'x028', 'dayun')!.trigger).toEqual(['大运']);
  });

  it('四柱 + 大运 + 流年 + 小运 全维度计算不抛异常且结果无重复 id', () => {
    const r = calcShensha(input({
      y: ['甲', '申'], m: ['己', '丑'], d: ['戊', '子'], h: ['甲', '寅'],
      dayun: ['戊', '午'], liunian: ['丙', '午'], xiaoyun: ['甲', '辰'],
    }));
    expect(r.length).toBeGreaterThan(0);
    const keys = r.map((x) => `${x.id}:${x.dim}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

// ═══════════════════════════════ 60 甲子遍历 ═══════════════════════════════

describe('60 甲子全量遍历', () => {
  it('任意 60 日柱均不抛异常、结果无重复 id、命中数稳定', () => {
    for (let i = 0; i < 60; i++) {
      const gz = get60Ganzhi(i);
      const gan = gz[0];
      const zhi = gz[1];
      const hourGan = '甲';
      const r = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: [gan, zhi], h: [hourGan, '子'] }));
      const ids = r.map((x) => x.id);
      expect(new Set(ids).size, `${gz}日结果 id 重复`).toBe(ids.length);
      expect(r.length, `${gz}日命中数异常`).toBeGreaterThanOrEqual(5);
      expect(r.length, `${gz}日命中数异常`).toBeLessThanOrEqual(80);
    }
  });
});

// ═══════════ B1294：小儿关煞第一批评注 13 条（命海全编卷首袁天罡小儿关煞类例）═══════════
// 语源：docs/gj/txt/minghai_quanbian_juan1_xiaoer_guansha_yuanwen.txt（OCR 保真原文补录）。
// 柱位基准：卷末总纲「小兒之命當論時辰爲主」结构性推断为时支受查（诚实注记见 shensha_calc.ts）。

describe('B1294 小儿关煞第一批 13 条命海对拍', () => {
  // c005 千日关：甲乙忌午辰 / 丙丁忌申 / 戊己忌巳 / 庚辛忌寅 / 壬癸忌丑亥
  it('c005 千日关：年干查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['庚', '午'] }));
    expect(hasId(hit1, 'c005', 'natal'), '甲年忌午辰，午时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['壬', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['庚', '丑'] }));
    expect(hasId(hit2, 'c005', 'natal'), '壬年忌丑亥，丑时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['庚', '子'] }));
    expect(hasId(miss, 'c005', 'natal'), '甲年忌午辰，子时不中').toBe(false);
  });

  // c008 落井关：五合组 甲己→巳 / 乙庚→子 / 丙辛→申 / 丁壬→戌 / 戊癸→卯
  it('c008 落井关：年干五合组查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['己', '巳'] }));
    expect(hasId(hit1, 'c008', 'natal'), '甲(己合)忌巳，巳时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['乙', '丑'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['丙', '子'] }));
    expect(hasId(hit2, 'c008', 'natal'), '乙(庚合)忌子，子时命中').toBe(true);
    const miss = calcShensha(input({ y: ['乙', '丑'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['丙', '午'] }));
    expect(hasId(miss, 'c008', 'natal'), '乙忌子，午时不中').toBe(false);
  });

  // c010 深水关：春忌寅申 / 夏忌未 / 秋忌酉 / 冬忌丑
  it('c010 深水关：月支季节查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['戊', '寅'] }));
    expect(hasId(hit1, 'c010', 'natal'), '春忌寅申，寅时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '子'], m: ['癸', '酉'], d: ['戊', '辰'], h: ['辛', '酉'] }));
    expect(hasId(hit2, 'c010', 'natal'), '秋忌酉，酉时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['戊', '子'] }));
    expect(hasId(miss, 'c010', 'natal'), '春忌寅申，子时不中').toBe(false);
  });

  // c011 鬼门关：子忌酉 / 午忌丑 / 寅忌申 / 未忌卯 / 亥忌辰 / 戌忌巳
  it('c011 鬼门关：年支查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['癸', '酉'] }));
    expect(hasId(hit1, 'c011', 'natal'), '子忌酉，酉时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '戌'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['己', '巳'] }));
    expect(hasId(hit2, 'c011', 'natal'), '戌忌巳，巳时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['甲', '子'] }));
    expect(hasId(miss, 'c011', 'natal'), '子忌酉，子时不中').toBe(false);
  });

  // c012 夜啼关（季读，原文明示「論依季者」）：春午 / 夏酉 / 秋子 / 冬卯
  it('c012 夜啼关：月支季节查时支（季读）', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['庚', '午'] }));
    expect(hasId(hit1, 'c012', 'natal'), '春忌马(午)，午时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '子'], m: ['乙', '丑'], d: ['戊', '辰'], h: ['己', '卯'] }));
    expect(hasId(hit2, 'c012', 'natal'), '冬忌兔(卯)，卯时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['癸', '酉'] }));
    expect(hasId(miss, 'c012', 'natal'), '春忌午，酉时不中').toBe(false);
  });

  // c013 汤火关：子午卯酉忌午 / 寅申巳亥忌寅 / 辰戌丑未忌未
  it('c013 汤火关：年支组查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['庚', '午'] }));
    expect(hasId(hit1, 'c013', 'natal'), '子组忌马(午)，午时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '辰'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['己', '未'] }));
    expect(hasId(hit2, 'c013', 'natal'), '辰组忌羊(未)，未时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['丙', '寅'] }));
    expect(hasId(miss, 'c013', 'natal'), '子组忌午，寅时不中').toBe(false);
  });

  // c015 短命关：寅午戌忌辰 / 巳酉丑忌寅 / 申子辰忌巳 / 亥卯未忌未
  it('c015 短命关：年支三合组查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '寅'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['戊', '辰'] }));
    expect(hasId(hit1, 'c015', 'natal'), '寅午戌忌龙(辰)，辰时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '申'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['己', '巳'] }));
    expect(hasId(hit2, 'c015', 'natal'), '申子辰忌蛇(巳)，巳时命中').toBe(true);
    const miss = calcShensha(input({ y: ['乙', '卯'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['戊', '辰'] }));
    expect(hasId(miss, 'c015', 'natal'), '卯∈亥卯未忌未，辰时不中').toBe(false);
  });

  // c018 五鬼关：年支顺数四位（全 12 支）
  it('c018 五鬼关：年支+4 查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['戊', '辰'] }));
    expect(hasId(hit1, 'c018', 'natal'), '子忌龙(辰)，辰时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['乙', '亥'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['己', '卯'] }));
    expect(hasId(hit2, 'c018', 'natal'), '亥忌兔(卯)，卯时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['己', '巳'] }));
    expect(hasId(miss, 'c018', 'natal'), '子忌辰（巳属丑），巳时不中').toBe(false);
  });

  // c019 天狗关：子丑忌亥 / 寅忌子 / 卯忌丑 / 辰忌寅 / 巳忌卯 / 午忌辰 / 未忌巳 / 申忌午 / 酉忌未 / 戌忌申 / 亥忌酉
  it('c019 天狗关：年支查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['乙', '亥'] }));
    expect(hasId(hit1, 'c019', 'natal'), '子忌亥，亥时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['庚', '午'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['戊', '辰'] }));
    expect(hasId(hit2, 'c019', 'natal'), '午忌辰，辰时命中').toBe(true);
    const miss = calcShensha(input({ y: ['丙', '寅'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['乙', '亥'] }));
    expect(hasId(miss, 'c019', 'natal'), '寅忌子，亥时不中').toBe(false);
  });

  // c027 急脚关：春忌亥子 / 夏忌卯未 / 秋忌寅戌 / 冬忌丑辰
  it('c027 急脚关：月支季节查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['乙', '亥'] }));
    expect(hasId(hit1, 'c027', 'natal'), '春忌亥子，亥时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '子'], m: ['乙', '丑'], d: ['戊', '辰'], h: ['戊', '辰'] }));
    expect(hasId(hit2, 'c027', 'natal'), '冬忌丑辰，辰时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['庚', '午'] }));
    expect(hasId(miss, 'c027', 'natal'), '春忌亥子，午时不中').toBe(false);
  });

  // c032 雷公关：甲忌丑 / 乙忌午 / 丙丁忌子 / 戊己忌戌 / 庚辛忌寅 / 壬忌酉 / 癸忌亥
  it('c032 雷公关：年干查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['乙', '丑'] }));
    expect(hasId(hit1, 'c032', 'natal'), '甲忌牛(丑)，丑时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['癸', '丑'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['癸', '亥'] }));
    expect(hasId(hit2, 'c032', 'natal'), '癸忌亥，亥时命中').toBe(true);
    const miss = calcShensha(input({ y: ['乙', '丑'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['乙', '丑'] }));
    expect(hasId(miss, 'c032', 'natal'), '乙忌午，丑时不中').toBe(false);
  });

  // c033 天吊关：申子辰忌巳午 / 寅午戌忌辰午 / 亥卯未忌申午 / 巳酉丑忌卯子
  it('c033 天吊关：年支三合组查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['庚', '午'] }));
    expect(hasId(hit1, 'c033', 'natal'), '申子辰忌巳午时，午时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['乙', '丑'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['丙', '子'] }));
    expect(hasId(hit2, 'c033', 'natal'), '巳酉丑忌卯子时，子时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['戊', '辰'] }));
    expect(hasId(miss, 'c033', 'natal'), '申子辰忌巳午，辰时不中').toBe(false);
  });

  // c035 断肠关：甲乙忌午未 / 丙丁忌辰巳 / 庚辛忌寅 / 壬癸忌丑（戊己缺载）
  it('c035 断肠关：年干查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['辛', '未'] }));
    expect(hasId(hit1, 'c035', 'natal'), '甲忌午未，未时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['壬', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['癸', '丑'] }));
    expect(hasId(hit2, 'c035', 'natal'), '壬忌牛(丑)，丑时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['丙', '辰'] }));
    expect(hasId(miss, 'c035', 'natal'), '甲忌午未，辰时不中').toBe(false);
  });
});

// ═══════════ B1295：小儿关煞第二批 3 条（铁蛇/取命/浴盆，命海全编卷首）═══════════
describe('B1295 小儿关煞第二批 3 条命海对拍', () => {
  // c017 铁蛇关：纳音层（金戌/火未申/木辰/水土丑寅）+ 季节层（夏辰戌/秋子午/冬寅卯）
  it('c017 铁蛇关：纳音层+季节层双层', () => {
    // 甲子年海中金→金忌戌：戌时命中（纳音层）
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['甲', '戌'] }));
    expect(hasId(hit1, 'c017', 'natal'), '金命忌戌，戌时命中').toBe(true);
    // 丙寅年炉中火→火忌未申：未时命中（纳音层）
    const hit2 = calcShensha(input({ y: ['丙', '寅'], m: ['庚', '申'], d: ['戊', '辰'], h: ['辛', '未'] }));
    expect(hasId(hit2, 'c017', 'natal'), '火命忌未申，未时命中').toBe(true);
    // 季节层：酉月（秋）忌子午——亥年水命忌丑寅不中，但子时命中（季节层）
    const hit3 = calcShensha(input({ y: ['癸', '亥'], m: ['癸', '酉'], d: ['戊', '辰'], h: ['壬', '子'] }));
    expect(hasId(hit3, 'c017', 'natal'), '秋忌子午，子时命中（季节层）').toBe(true);
    // 不中：春月金命子时（纳音金忌戌/春季层缺载）
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['丙', '子'] }));
    expect(hasId(miss, 'c017', 'natal'), '金命忌戌+春层缺载，子时不中').toBe(false);
  });

  // c026 取命关：甲乙丙丁→申子辰 / 戊己庚→亥卯未 / 辛壬癸→寅午戌（查时支）
  it('c026 取命关：年干组查时支三合组', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['壬', '申'] }));
    expect(hasId(hit1, 'c026', 'natal'), '甲(乙丙丁同)忌申子辰，申时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['戊', '辰'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['乙', '卯'] }));
    expect(hasId(hit2, 'c026', 'natal'), '戊(己庚同)忌亥卯未，卯时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['乙', '丑'] }));
    expect(hasId(miss, 'c026', 'natal'), '甲忌申子辰，丑时不中').toBe(false);
  });

  // c028 浴盆关：春忌巳辰（两读照录）/ 夏未 / 秋戌 / 冬丑
  it('c028 浴盆关：月支季节查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['戊', '辰'], h: ['己', '巳'] }));
    expect(hasId(hit1, 'c028', 'natal'), '春忌巳，巳时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '子'], m: ['乙', '丑'], d: ['戊', '辰'], h: ['丙', '丑'] }));
    expect(hasId(hit2, 'c028', 'natal'), '冬忌丑，丑时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['乙', '丑'], d: ['戊', '辰'], h: ['庚', '辰'] }));
    expect(hasId(miss, 'c028', 'natal'), '冬忌丑，辰时不中').toBe(false);
  });
});

// ═══════════ B1296：小儿关煞第三批 2 条（断桥/金锁，命海全编卷首）═══════════
describe('B1296 小儿关煞第三批 2 条命海对拍', () => {
  // c006 断桥关：月支序查时支——寅月忌寅/卯月忌卯/辰月忌申/巳月忌丑/午月忌戌/未月忌酉/申月忌辰/酉月忌巳/戌月忌午/亥月忌未/子月忌亥/丑月忌子
  it('c006 断桥关：月支查时支', () => {
    const hit1 = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['甲', '寅'] }));
    expect(hasId(hit1, 'c006', 'natal'), '寅月忌寅，寅时命中').toBe(true);
    const hit2 = calcShensha(input({ y: ['甲', '子'], m: ['庚', '申'], d: ['戊', '辰'], h: ['戊', '辰'] }));
    expect(hasId(hit2, 'c006', 'natal'), '申月忌辰，辰时命中').toBe(true);
    const hit3 = calcShensha(input({ y: ['甲', '子'], m: ['乙', '丑'], d: ['戊', '辰'], h: ['甲', '子'] }));
    expect(hasId(hit3, 'c006', 'natal'), '腊月(丑)忌子，子时命中').toBe(true);
    const miss = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['乙', '卯'] }));
    expect(hasId(miss, 'c006', 'natal'), '寅月忌寅，卯时不中').toBe(false);
  });

  // c036 金锁关：戌上起子四轮累加；男忌辰戌/女忌丑未
  it('c036 金锁关：四柱轮转+性别分组', () => {
    // 年子(0)+月寅(2)+日辰(4)+时午(6)：10+0+2+4+6=22%12=10=戌 → 男犯
    const maleHit = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['戊', '午'], g: 'male' }));
    expect(hasId(maleHit, 'c036', 'natal'), '终落戌，男命命中').toBe(true);
    // 同盘终落戌 → 女命不犯
    const femaleMiss = calcShensha(input({ y: ['甲', '子'], m: ['丙', '寅'], d: ['戊', '辰'], h: ['戊', '午'], g: 'female' }));
    expect(hasId(femaleMiss, 'c036', 'natal'), '终落戌，女命不中').toBe(false);
    // 年子(0)+月卯(3)+日巳(5)+时未(7)：10+0+3+5+7=25%12=1=丑 → 女犯
    const femaleHit = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['己', '巳'], h: ['辛', '未'], g: 'female' }));
    expect(hasId(femaleHit, 'c036', 'natal'), '终落丑，女命命中').toBe(true);
    // 同盘终落丑 → 男命不犯
    const maleMiss = calcShensha(input({ y: ['甲', '子'], m: ['丁', '卯'], d: ['己', '巳'], h: ['辛', '未'], g: 'male' }));
    expect(hasId(maleMiss, 'c036', 'natal'), '终落丑，男命不中').toBe(false);
  });
});
