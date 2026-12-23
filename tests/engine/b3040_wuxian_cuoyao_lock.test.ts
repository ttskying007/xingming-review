/**
 * B3040 巫咸撮要第一切片锁（通会卷十 L367615-372269，7 大节 4654 字）
 * ① 机判 4 组全触发：二德豪富（天德月德+财官）/三合滋荣（亥卯未甲乙等 4 局+四库戊己）/
 *    主本有力·本主无气（党数互斥）/宫位组（岁月相扶·时日相冲·衰墓·生旺）；
 * ② verbatim 语证锚逐判对通会原文（OCR 变体：夘=卯/徳=德/嵗=岁/巳=戊己之己）；
 * ③ 接线出注（comprehensive_report huaqiNotes，【三命通会·巫咸撮要·grid】面）；
 * ④ 互斥分支：主本有力与本主无气不并出；半句分支（柱无财官透→二德日时）；
 * ⑤ 查重：官煞混杂 B2375/伤官四柱 shangguan_lun/魁罡金神 B2371·B2395/润下稼穑主域/德秀
 *    B1735·B1755/归禄 B1673/三合会局主域——本批为巫咸组合句语境另立。
 * 诚实登记（不装）：化气入格/金神水乡运句/五行德性衰旺组/强弱语义组（见模块头注）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessWuXianCuoyao, type WuXianHit } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';

const ROOT = resolve(__dirname, '../..');
const TONGHUI = readFileSync(resolve(ROOT, 'docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
const REPORT = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
const MODULE = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_wuxian_cuoyao.ts'), 'utf-8');

const P = (gan: string, zhi: string) => ({ gan, zhi });

describe('b3040 巫咸撮要第一切片', () => {
  it('①二德豪富：日时带二德+财官透→豪富全句；无财官透→半句注记', () => {
    // 卯月天德=申（支）、月德=甲；日柱甲申=日柱双德（甲=月德干、申=天德支）；
    // 财官透：甲日财=戊己土、官=庚辛金
    const rich = assessWuXianCuoyao([P('丙', '寅'), P('丁', '卯'), P('甲', '申'), P('庚', '午')], '甲');
    const hit = rich.find((h) => h.grid === '二德豪富');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('百事无凶');
    expect(hit!.verdict).toContain('豪富');
    // 无财官透（金日干财=木官=火；柱无木火干）
    const half = assessWuXianCuoyao([P('庚', '辰'), P('己', '丑'), P('癸', '巳'), P('癸', '丑')], '辛');
    // 辛日：丑月月德=庚（年干庚=月德）、天德=庚（干）→年干带二德但不在日时——不应命中
    const hit2 = half.find((h) => h.grid.startsWith('二德'));
    // 日时无德则无命中；重新构造：日时带德但柱无财官透
    // 卯月天德=申（支）、月德=甲（干）：日柱甲申=双德；甲日财=土官=金——干避戊己庚辛（丙丁食伤）→ 半句
    const noCaiGuan = assessWuXianCuoyao([P('丙', '寅'), P('丁', '卯'), P('甲', '申'), P('丙', '寅')], '甲');
    const hit3 = noCaiGuan.find((h) => h.grid === '二德日时');
    expect(hit3).toBeTruthy();
    expect(hit3!.verdict).toContain('半句注记');
  });

  it('②三合滋荣：三合全+同五行日干命中；四库全+戊己日命中', () => {
    const cases: [string, string, string][] = [
      ['甲', '亥', '亥卯未滋荣'], ['丙', '寅', '聚福丙丁'], ['壬', '申', '文学贵显'], ['庚', '巳', '从革'],
    ];
    for (const [dg, firstZhi, kw] of cases) {
      const zhis = { 亥: ['亥', '卯', '未'], 寅: ['寅', '午', '戌'], 申: ['申', '子', '辰'], 巳: ['巳', '酉', '丑'] }[firstZhi]!;
      const hits = assessWuXianCuoyao([P('甲', zhis[0]), P('丙', zhis[1]), P(dg, zhis[2]), P('戊', '午')], dg);
      const hit = hits.find((h) => h.grid === '三合滋荣');
      expect(hit, `${dg}日${zhis.join('')}`).toBeTruthy();
      expect(hit!.verdict).toContain(kw);
    }
    const tuHits = assessWuXianCuoyao([P('戊', '辰'), P('壬', '戌'), P('己', '丑'), P('丁', '未')], '戊');
    const tuHit = tuHits.find((h) => h.verdict.includes('忻逢四季'));
    expect(tuHit).toBeTruthy();
    expect(tuHit!.verdict).toContain('富贵经商');
  });

  it('③主本鬼官互斥：主方盛→鬼可为官；鬼方盛主方衰→官来作鬼；两支不并出', () => {
    // 主方盛：甲日+柱多水木（癸甲甲子壬亥）
    const strong = assessWuXianCuoyao([P('癸', '亥'), P('甲', '子'), P('甲', '寅'), P('壬', '申')], '甲');
    const zs = strong.find((h) => h.grid === '主本有力');
    expect(zs).toBeTruthy();
    expect(zs!.verdict).toContain('鬼可为官');
    // 鬼方盛：甲日+柱多金（庚申庚酉辛丑）
    const weak = assessWuXianCuoyao([P('庚', '申'), P('癸', '酉'), P('甲', '申'), P('辛', '未')], '甲');
    const ws = weak.find((h) => h.grid === '本主无气');
    expect(ws).toBeTruthy();
    expect(ws!.verdict).toContain('官来作鬼');
    // 互斥：同一盘两分支不并出
    const grids = strong.map((h) => h.grid);
    expect(grids).not.toContain('本主无气');
    const grids2 = weak.map((h) => h.grid);
    expect(grids2).not.toContain('主本有力');
  });

  it('④宫位组：岁月相扶/时日相冲/衰墓孤立/生旺峥嵘逐判触发', () => {
    // 岁月相扶：年支月支同五行（寅卯皆木）
    const a = assessWuXianCuoyao([P('甲', '寅'), P('丁', '卯'), P('甲', '申'), P('庚', '午')], '甲');
    expect(a.find((h) => h.grid === '岁月相扶')).toBeTruthy();
    // 时日相冲：日支申时支午? 不冲；用午/子
    const b = assessWuXianCuoyao([P('甲', '寅'), P('丙', '子'), P('庚', '午'), P('壬', '子')], '庚');
    expect(b.find((h) => h.grid === '时日相冲')).toBeTruthy();
    // 衰墓：甲日年月支=辰（衰）未（墓）→弱弱
    const c = assessWuXianCuoyao([P('戊', '辰'), P('丁', '未'), P('甲', '申'), P('壬', '申')], '甲');
    const cHit = c.find((h) => h.grid === '衰墓孤立');
    expect(cHit).toBeTruthy();
    expect(cHit!.verdict).toContain('平生孤立');
    // 生旺：甲日年月支=亥（长生）卯（帝旺）
    const d = assessWuXianCuoyao([P('乙', '亥'), P('癸', '卯'), P('甲', '申'), P('庚', '午')], '甲');
    const dHit = d.find((h) => h.grid === '生旺峥嵘');
    expect(dHit).toBeTruthy();
    expect(dHit!.verdict).toContain('一世峥嵘');
  });

  it('⑤verbatim 语证锚逐判对通会原文（OCR 变体容忍）', () => {
    const anchors = [
      '日时俱逢二徳百事无凶更值财官定主豪富',
      '亥夘未滋荣甲乙',
      '寅午戌聚福丙丁',
      '壬癸喜生润下',
      '庚辛爱见从革',
      '土稼穑兮富贵经商',
      '主本有力鬼可为官',
      '本主无气官来作鬼',
      '嵗月相扶因祖而发',
      '时日相冲妻子无功',
      '衰墓平生孤立',
      '生旺一世峥嵘',
    ];
    for (const a of anchors) {
      expect(TONGHUI.includes(a), `语证：${a}`).toBe(true);
    }
    // 模块 quote 全部源自原文短语
    expect(MODULE).toContain("quote: '日时俱逢二徳百事无凶更值财官定主豪富'");
  });

  it('⑥接线锁：comprehensive huaqiNotes 出注【三命通会·巫咸撮要·grid】', () => {
    expect(REPORT).toContain("assessWuXianCuoyao } from './bazi_wuxian_cuoyao.ts'; // B3040");
    expect(REPORT).toContain('【三命通会·巫咸撮要·${wxh.grid}】');
    expect(REPORT).toContain('B3040 巫咸撮要第一切片');
  });

  it('⑦诚实登记与查重面在模块头注', () => {
    expect(MODULE).toContain('诚实登记（不实装）');
    expect(MODULE).toContain('化气入格');
    expect(MODULE).toContain('金神运到水乡');
    expect(MODULE).toContain('五行德性句群');
    expect(MODULE).toContain('玉井奥诀 167 注');
    expect(MODULE).toContain('B2375');
    expect(MODULE).toContain('bazi_shangguan_lun');
  });

  it('⑧空输入/缺柱防御不抛', () => {
    expect(assessWuXianCuoyao([], '甲')).toEqual([]);
    expect(assessWuXianCuoyao([P('甲', '子')], '甲')).toEqual([]);
  });
});
