/**
 * B3076 锁：精防论批三+惊神论批三 15 判据（bazi_jingfang_3.ts）
 * 每判正例断言目标判命中；防同批误触为设计内（多触不断言其他判）。
 * 语料坐标：@471850~@472638（现行），quote verbatim 含异体（徳/刼/妬/幇/天=夭）与 PUA \uea40。
 */
import { describe, it, expect } from 'vitest';
import { assessJingfang3 } from '../../src/engine/bazi/bazi_jingfang_3.ts';

type P = { gan: string; zhi: string };
const p = (gz: string): P => ({ gan: gz[0], zhi: gz[1] });
const run = (pillars: string[], dayGan?: string) =>
  assessJingfang3(pillars.map(p), dayGan ?? pillars[2][0]);
const ranks = (r: ReturnType<typeof assessJingfang3>) => r.hits.map((h) => h.rank);
const find = (r: ReturnType<typeof assessJingfang3>, rank: string) => r.hits.find((h) => h.rank === rank);

describe('B3076 精防论批三+惊神论批三 15 判', () => {
  // ① 财气长生：甲日主，年柱己酉（己=正财，己长生=酉）
  it('①财气长生', () => {
    const r = run(['己酉', '丙子', '甲子', '甲戌'], '甲');
    const h = find(r, '财气长生');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('财气逢长生田肥万顷');
  });

  // ② 两态：庚辰日柱=日德∩魁罡交柱→贫寒态；庚戌日魁罣+官/财透→衣禄态
  it('②日德魁罡两态', () => {
    const r1 = run(['甲子', '戊寅', '庚辰', '丙子'], '庚');
    expect(find(r1, '日德魁罡两态')!.quote).toBe('日徳见魁罡纵吉遇贫寒之士');
    // 庚戌日+乙（正财）透：乙庚合化财？shiShen 乙对庚=正财（合不论）——直接断言衣禄态
    const r2 = run(['乙酉', '戊子', '庚戌', '丁亥'], '庚');
    const h2 = find(r2, '日德魁罡两态');
    expect(h2).toBeDefined();
    expect(h2!.quote).toBe('魁罡值财官任得地衣禄之人');
  });

  // ③ 金神遇水：时柱己巳（金神三时）+水≥2（壬干+子支+子支=3）
  it('③金神遇水', () => {
    const r = run(['壬子', '壬申', '甲辰', '己巳'], '甲');
    const h = find(r, '金神遇水');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('金神遇水乃贫寒带疾之徒');
  });

  // ④ 亡神拱煞：年支卯→亥卯未组亡神=寅在日支+七煞透（甲日庚=七煞）
  it('④亡神拱煞', () => {
    const r = run(['辛卯', '庚午', '甲寅', '壬申'], '甲');
    const h = find(r, '亡神拱煞');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('亡神拱煞贼盗之徒');
  });

  // ⑤ 印旺嗜酒：壬日主，两金印透（庚辛=偏印正印）
  it('⑤印旺嗜酒', () => {
    const r = run(['庚戌', '辛巳', '壬子', '丙午'], '壬');
    const h = find(r, '印旺嗜酒');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('印旺身强多嗜酒');
  });

  // ⑥ 丁壬妒化：两壬一丁
  it('⑥丁壬妒化', () => {
    const r = run(['壬申', '丁未', '甲午', '壬申'], '甲');
    const h = find(r, '丁壬妒化');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('丁壬妬化犯淫讹');
  });

  // ⑦ 刑合咸池：子卯刑+辰酉合+咸池酉在柱（年支申→酉/日支辰→酉双基准）
  it('⑦刑合咸池', () => {
    const r = run(['辛酉', '乙卯', '甲辰', '丙子'], '甲');
    const h = find(r, '刑合咸池');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('干支刑合带咸池娼门幇客');
  });

  // ⑧ 马多禄少：甲日禄=寅。年/日支取寅午戌组→驿马申。四支须≥3 个申且无寅。
  it('⑧马多禄少', () => {
    const r = run(['壬申', '戊申', '甲戌', '壬申'], '甲');
    const h = find(r, '马多禄少');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('马多禄少奔驰诡诈之徒');
  });

  // ⑨ 咸池带合遇鬼：咸池支在柱+六合+官杀透
  it('⑨咸池带合遇鬼', () => {
    // 年支辰→咸池酉在柱；辰酉六合；甲日庚=七煞透
    const r = run(['庚辰', '壬申', '甲子', '癸酉'], '甲');
    const h = find(r, '咸池带合遇鬼');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('咸池带合遇鬼贼家败人离');
  });

  // ⑩ 劫煞魁罡：庚戌日魁罣+劫煞支在柱（年支辰→申子辰组劫煞=巳；改年支子→劫煞巳）
  it('⑩劫煞魁罡', () => {
    const r = run(['甲子', '丙寅', '庚戌', '己巳'], '庚');
    const h = find(r, '劫煞魁罡');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('刼煞遇魁罡巫医术士');
  });

  // ⑪ 劫亡煞刃会伤官：庚日+伤官癸透+七煞丙透+羊刃酉在时支（庚羊刃=酉）=3 类≥2
  it('⑪劫亡煞刃会伤官', () => {
    const r = run(['癸未', '丙戌', '庚辰', '乙酉'], '庚');
    const h = find(r, '劫亡煞刃会伤官');
    expect(h).toBeDefined();
    expect(h!.quote).toContain('顽招祸');
  });

  // ⑫ 德生印：子月天德=巳（支）在柱+印透（甲日癸=正印）
  it('⑫知武能文德生印', () => {
    const r = run(['己巳', '丙子', '甲子', '癸酉'], '甲');
    const h = find(r, '德生印');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('知武能文天徳贵人生印');
  });

  // ⑬ 二德财印忠臣：德+印+财三合（癸=印，己=财）
  it('⑬二德财印忠臣', () => {
    const r = run(['己巳', '丙子', '甲子', '癸巳'], '甲');
    const h = find(r, '二德财印');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('贵填财印遇二徳得作忠臣');
  });

  // ⑭ 身弱食多：甲日三食伤（丙丁）+比印≤1
  it('⑭身弱食多', () => {
    const r = run(['丙寅', '丁卯', '甲戌', '丙寅'], '甲');
    const h = find(r, '身弱食多');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('身弱食多则天');
  });

  // ⑮ 女命伤官归禄：甲日时支寅（禄）+月干丁伤官透（丁巳月柱）
  it('⑮女命伤官归禄', () => {
    const r = run(['庚午', '丁巳', '甲辰', '丙寅'], '甲');
    const h = find(r, '女命伤官归禄');
    expect(h).toBeDefined();
    expect(h!.quote).toBe('女命伤官归禄得之极吉');
    expect(h!.verdict).toContain('女命域');
  });

  it('summary 汇总与空盘', () => {
    const r = run(['甲子', '甲戌', '甲寅', '甲戌'], '甲');
    expect(r.summary).toBe('精防论批三/惊神论批三：无触发');
  });
});
