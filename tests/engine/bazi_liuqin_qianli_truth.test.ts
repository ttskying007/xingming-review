/**
 * B212 六亲层对拍——《千里命稿》六亲篇系统条文 + 评断篇判词 vs analyzeLiuqinDeep
 *
 * 权威基准（评断篇原文行号见 qianli_minggao.txt）：
 *  - 六亲之更定（引命理约言）：「（六）子：男女命，皆以我生之伤官食神为子」（旧法官杀为子谬误已修正）
 *  - 喜忌耦合核心（陆例 L2791）：「日支藏财，然非喜神，妻乃中道」「伤食亦非喜见，故前虽有子已丧」
 *  - 子女三局（六亲篇）：「金寒水冷，无子」「水泛木浮，无子」+ 潘例 L2809「金寒水盛则无子」实证
 *  - 父母（六亲篇）：「印带贵气（如印受官生……）父母荣显」
 *  - 兄弟（六亲篇）：「比劫应扶而不得扶……兄弟非稀少即枯涩」「身旺逢枭，劫重无官，独自主持」
 *  - 夫之刑克（六亲篇）：「食神多，官星微，有印绶，遇财星，必克夫」（潘例四条件全实证）
 *  - 詹例（L2840/L2843）：「自取年支子印为用」「以印为用，深获父母庇阴，不见伤食，亦且为忌神，
 *    仅午运得一子，日支坐禄，中馈尚贤，劫比之稀，因鲜足弟矣」
 *
 * 勘误记录（B212a 自查）：初版误将詹姓乾命（庚子 庚辰 甲子 戊辰，评断篇第四例 L2828-2845）
 * 的六亲/用神判词配到不存在的「蒋·乾 丁亥 庚戌 己巳 庚午」幻影四柱（该四柱为蒋介石例，
 * 评断篇 L2877 仅单段混评无六亲分项）。已修正为詹例真值。
 *
 * defer 登记（语境依赖，无数值表/异说，红线 4/5 不实装）：
 *  - 詹配偶「日支坐禄中馈尚贤」：甲禄在寅而日支为子，坐禄异说不实装（禄刃篇明文甲禄寅）
 *  - 潘父母「土印化水父母亦虚」：印被旺水反乘，六亲篇无对应通用条件句
 *  - 陈兄弟/配偶 borderline：喜忌耦合 ±12 幅度内语境差异
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { analyzeLiuqinDeep, LiuqinDeepResult } from '../../src/engine/bazi/bazi_liuqin_deep';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';

const CASES = [
  { id: '陆·乾', iso: '1883-12-08T22:00', gender: '男', gz: '癸未 甲子 丙戌 己亥' },
  { id: '潘·坤', iso: '1913-01-19T22:00', gender: '女', gz: '壬子 癸丑 庚子 丁亥' },
  { id: '王·坤', iso: '1899-10-03T04:00', gender: '女', gz: '己亥 癸酉 甲辰 丙寅' },
  { id: '詹·乾', iso: '1900-04-21T08:00', gender: '男', gz: '庚子 庚辰 甲子 戊辰' },
  { id: '陈·乾', iso: '1912-06-16T12:00', gender: '男', gz: '壬子 丙午 癸亥 戊午' },
] as const;

async function buildResult(idx: number): Promise<LiuqinDeepResult> {
  const c = CASES[idx];
  const rep = await compileFullReport(c.iso, 121.47, 31.23, { useTrueSolarTime: false }, 'Asia/Shanghai', c.gender);
  const bc: any = (rep as any).baziChart;
  const s: any = (rep as any).baziScoring;
  const gz = [bc.year.ganzhi, bc.month.ganzhi, bc.day.ganzhi, bc.hour.ganzhi].join(' ');
  expect(gz).toBe(c.gz);
  return analyzeLiuqinDeep(bc, c.gender, s);
}

describe('B212 六亲层对拍（千里命稿真值）', () => {
  const results: LiuqinDeepResult[] = [];

  beforeAll(async () => {
    for (let i = 0; i < CASES.length; i++) {
      results.push(await buildResult(i));
    }
  }, 900000);

  it('陆·乾：父母吉/兄弟凶（劫财无力）/子女凶（伤食非喜见）', () => {
    const r = results[0];
    expect(r.parent.score).toBeGreaterThanOrEqual(70);   // 「父母庇阴尚丰」
    expect(r.sibling.score).toBeLessThan(55);            // 「劫财无力，弱弟早夭」
    expect(r.children.score).toBeLessThan(70);           // 「伤食亦非喜见，前虽有子已丧」
    // 男命子女十神更定：以食伤为子（非官杀）
    expect(r.children.tenGod).toContain('食');
  });

  it('潘·坤：配偶凶（克夫）/子女凶（金寒水盛）/兄弟凶（劫比稀少）', () => {
    const r = results[1];
    expect(r.spouse.score).toBeLessThan(55);             // 「官星无力易克夫」
    expect(r.spouse.reading).toContain('刑克');          // 夫之刑克明文触发
    expect(r.children.score).toBeLessThanOrEqual(40);    // 「金寒水盛则无子」
    expect(r.children.reading).toContain('金寒水冷');
    expect(r.sibling.score).toBeLessThan(55);            // 「劫比稀少终鲜四季」
  });

  it('王·坤：父母吉/兄弟吉/子女吉（食神吐秀不误判水泛）', () => {
    const r = results[2];
    expect(r.parent.score).toBeGreaterThanOrEqual(70);   // 「印有官生，父母双庆」
    expect(r.sibling.score).toBeGreaterThanOrEqual(70);  // 「时下一比，令弟克家」
    expect(r.children.score).toBeGreaterThanOrEqual(70); // 「时上食神吐秀，子更英奇特达」
    // 丙火食神透干，局不为水泛（水泛木浮特判须无火透干）
    expect(r.children.reading).not.toContain('水泛木浮');
  });

  it('詹·乾：父母吉（子印为用庇阴）/兄弟凶（劫比稀）/子女凶（伤食为忌+水泛木浮）', () => {
    const r = results[3];
    expect(r.parent.score).toBeGreaterThanOrEqual(70);   // 「以印为用，深获父母庇阴」
    expect(r.sibling.score).toBeLessThan(55);            // 「劫比之稀，因鲜足弟」（应扶不得扶）
    expect(r.sibling.reading).toContain('应扶而不得扶');
    expect(r.children.score).toBeLessThan(55);           // 「不见伤食，亦且为忌神，仅午运得一子」
    expect(r.children.reading).toContain('水泛木浮');
    // 配偶「日支坐禄中馈尚贤」：坐禄异说 defer，58 平向不 assert 吉
  });

  it('陈·乾：父母凶/子女凶（伤官非喜）', () => {
    const r = results[4];
    expect(r.parent.score).toBeLessThan(55);             // 「丁运父母双亡」
    expect(r.children.score).toBeLessThan(55);           // 「亥中甲木伤官非喜神，子较艰难」
  });

  // ── B214 岁运层全量扩展对拍（24 带新真值 18.5/24≈77% 方向命中）──
  // 代表性强方向断言（完整真值表见台账 B214）；陆例辛酉/王例乙亥等流年修正带 defer
  it('B214 岁运带级：陆庚申忌/詹乙酉丙戌忌/陈丁未忌/王丙子戊寅喜', async () => {
    const repLu = await compileFullReport(CASES[0].iso, 121.47, 31.23, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const lu: any = (repLu as any).baziScoring;
    const luGs = Object.fromEntries(lu.dayunDetails.map((d: any) => [d.dayunGanZhi, d.yongshenMatch]));
    expect(luGs['庚申']).toBe('忌');                     // 「用神受损蓬飘萍泛」
    const repZhan = await compileFullReport(CASES[3].iso, 121.47, 31.23, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const zh: any = (repZhan as any).baziScoring;
    const zhGs = Object.fromEntries(zh.dayunDetails.map((d: any) => [d.dayunGanZhi, d.yongshenMatch]));
    expect(zhGs['乙酉']).toBe('忌');                     // 「无足可取」
    expect(zhGs['丙戌']).toBe('忌');                     // 「不宜恋栈」
    expect(zhGs['癸未']).toBe('喜');                     // 「裘马丽都」
    const repChen = await compileFullReport(CASES[4].iso, 121.47, 31.23, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const ch: any = (repChen as any).baziScoring;
    const chGs = Object.fromEntries(ch.dayunDetails.map((d: any) => [d.dayunGanZhi, d.yongshenMatch]));
    expect(chGs['丁未']).toBe('忌');                     // 「幼境未丰」
    expect(chGs['戊申']).toBe('喜');                     // 「所如尚顺」
    const repWang = await compileFullReport(CASES[2].iso, 121.47, 31.23, { useTrueSolarTime: false }, 'Asia/Shanghai', '女');
    const wg: any = (repWang as any).baziScoring;
    const wgGs = Object.fromEntries(wg.dayunDetails.map((d: any) => [d.dayunGanZhi, d.yongshenMatch]));
    expect(wgGs['丙子']).toBe('喜');                     // 「迭获弄璋之庆，家道日昌」
    expect(wgGs['戊寅']).toBe('喜');                     // 「安身纳福」
  }, 900000);
});

// ── B219 日支逢冲刑克（六亲篇·妻之不吉/夫之刑克）──
// 男命「日支被冲，妻室丧亡」；女命「日支为官逢冲，夫难偕老」。
// 冲采 B217 紧贴口径；cap 40 沿用同节克夫族口径（明文无例证校准，诚实注记）。
// 探针验证盘：1980-01-04T12:00 丙子日甲午时（月日/日时两组紧贴子午冲）。
describe('B219 日支逢冲刑克（六亲篇明文）', () => {
  it('男命丙子日午时冲：日支被冲，妻室有损', () => {
    const bazi = calculateBazi('1980-01-04 12:00:00', 116.4, 39.9, 'Asia/Shanghai', '男');
    const r = analyzeLiuqinDeep(bazi, '男', undefined);
    expect(r.spouse.score).toBeLessThanOrEqual(40);
    expect(r.spouse.reading).toContain('日支被冲');
  });

  it('女命丙子日午时冲（日支官星）：日支为官逢冲，夫难偕老', () => {
    const bazi = calculateBazi('1980-01-04 12:00:00', 116.4, 39.9, 'Asia/Shanghai', '女');
    const r = analyzeLiuqinDeep(bazi, '女', undefined);
    expect(r.spouse.score).toBeLessThanOrEqual(40);
    expect(r.spouse.reading).toContain('夫难偕老');
  });
});
