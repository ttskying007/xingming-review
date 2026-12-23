/**
 * B302 紫微《全书》行限核心区补录（第350/352/353/355 篇）
 *
 * 语料锚：docs/gj/txt/ziwei_doushu_quanshu.txt
 *  - @60708 第350篇 论大限十年祸福何如？（7 块【原文】：总纲正反/陷地凶凑/四马四墓对照/左右昌曲/二限太岁并夹/寿星可解/太岁犯飞星）
 *  - @62151 第352篇 论行限分南北斗和流年太岁吉凶（2 块：南北斗应期/太岁三方对照）
 *  - @62968 第353篇 论羊陀迭并、七杀重逢、阴骘延寿（3 块：羊陀迭并定义/七杀重逢定义+诗曰/阴骘延寿）
 *  - @64093 第355篇 论大小二限星辰过十二宫遇十二支人所忌诀（歌诀 8 句+歌曰 1+立命行限宫歌 1）
 *
 * 体例：全部解释型行限总论，verified_original 直录不挂 rule（红线 5）；
 * 【注解】为现代白话（刘韫龄按语）不落（B293 律）；「戍」形讹照录（B265 律）。
 * 教训应用（B297/B300）：锚断言一律用 corpusFlat.indexOf(text, 篇区起点) 篇区内查找。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ziweiPassages from '../../src/engine/classics/ziwei_passages';

const corpus = readFileSync(join(process.cwd(), 'docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf-8').replace(/\r/g, '');
const corpusFlat = corpus.replace(/\n/g, '');

const S350 = corpusFlat.indexOf('第350篇 论大限十年祸福何如？');
const S352 = corpusFlat.indexOf('第352篇 论行限分南北斗和流年太岁吉凶');
const S353 = corpusFlat.indexOf('第353篇 论羊陀迭并、七杀重逢、阴骘延寿');
const S355 = corpusFlat.indexOf('第355篇 论大小二限星辰过十二宫遇十二支人所忌诀');
const S360 = corpusFlat.indexOf('第360篇 紫微在各宫垣庙旺及贫富论');

const get = (id: string) => {
  const e = ziweiPassages.find((x) => x.id === id);
  expect(e, `${id} 应存在`).toBeTruthy();
  return e!;
};

describe('B302 行限核心区补录（第350/352/353/355 篇）', () => {
  it('22 条均已登记且为 verified_original（不挂 rule，红线 5）', () => {
    for (let i = 1; i <= 22; i++) {
      const id = `zw_xx_${String(i).padStart(3, '0')}`;
      const e = get(id);
      expect(e.system).toBe('ziwei');
      expect(e.sourceVerification).toBe('verified_original');
      expect(e.rule, `${id} 解释型条文不应挂 rule`).toBeUndefined();
    }
  });

  it('语料直录校验：第350篇 7 块【原文】关键句均在篇区内', () => {
    expect(S350).toBeGreaterThan(0);
    const seg = corpusFlat.slice(S350, S352);
    expect(seg).toContain('宫分星缠，全吉庙旺得地，无擎羊、陀罗、火铃、空劫者，主十年安静，人财全美。');
    expect(seg).toContain('若限内有擎羊、陀罗、火铃、空劫忌星为伴，成败不一。');
    expect(seg).toContain('又加流年恶杀凑合，及小限巡逢凶杀，则官灾死亡立见。');
    expect(seg).toContain('凡行至寅申巳亥子午宫，遇紫微、天府、天同、太阳、太阴、昌曲、禄存、禄主吉星，主人财兴旺，添丁进口之庆。');
    expect(seg).toContain('怕脱凶限，怕逢凶限，又怕伤使、劫空、羊陀并夹岁限，如天伤在子，天使在寅，岁限在丑宫，乃并夹也。');
    expect(seg).toContain('若逃得过须看寿星，紫微、天同、天梁、贪狼坐命可解。');
    expect(seg).toContain('太岁行至奏书、将军、直符、天使、天伤、羊陀、火铃、空劫、忌星，逢一二位，主人离财散，疾病哭泣之兆。');
  });

  it('语料直录校验：第352/353篇关键句均在篇区内', () => {
    const s352 = corpusFlat.slice(S352, S353);
    expect(s352).toContain('阳男阴女南斗为福，阴男阳女北斗为福。');
    expect(s352).toContain('北斗诸星吉凶，大限断上五年应，小限断上半年应。');
    expect(s352).toContain('南斗诸星吉凶，大限断下五年应，小限断下半年应。');
    expect(s352).toContain('凡太岁看三方对照星辰吉凶何如，以定祸福；');
    const s353 = corpusFlat.slice(S353, S355);
    expect(s353).toContain('如庚生人，命在卯宫，迁移在酉宫，如遇羊陀流年，亦庚禄居申，流羊在酉，流陀在未');
    expect(s353).toContain('如命中三合原有七杀守照，而流年又遇流羊流陀冲照，谓之七杀重逢，二者为祸最毒，入庙灾晦减轻。');
    expect(s353).toContain('诗曰：羊陀迭并命难逃，七杀重逢祸必遭，太岁二限临此地，十生九死不坚牢。');
    expect(s353).toContain('阴骘延寿生百福，虽然倒限不遭伤。');
    expect(s353).toContain('如宋郊编荻桥渡蚁是也。');
  });

  it('语料直录校验：第355篇十二支忌诀歌诀+释文全量在篇区内', () => {
    expect(S355).toBeGreaterThan(0);
    const seg = corpusFlat.slice(S355, S360);
    for (const line of [
      '人生子命忌寅申', '丑午生人丑午嗔', '寅卯之人防巳亥', '龙蛇切忌本身临',
      '申人铃火灾殃重', '未遇猪鸡墓患殷', '戌亥羊陀须避忌', '酉人陀刃亦非亲',
    ]) expect(seg, line).toContain(line);
    expect(seg).toContain('假如子年生人切忌寅申岁限，灾悔至重，及忌子午岁限相冲。');
    expect(seg).toContain('限遇此主灾殃水厄之险，官非破财，忧制连连。');
    expect(seg).toContain('猪犬生人莫遇陀，辰戍切忌到网罗，预先整顿衣冠木，未免生人唱挽歌。');
    expect(seg).toContain('金人遇坎命须伤，木命逢离有祸殃，水遇艮宫应蹇滞，火来兑上祸难藏，');
    expect(seg).toContain('土到东南逢震巽，须防脓血及惊慌，纵然吉曜相逢照，未免宫灾闹一场。');
  });

  it('条文正文与语料【原文】块逐条程序化全等（B297 教训：防手写 drift）', () => {
    const strip = (s: string) => s.replace(/\s+/g, '');
    for (let i = 1; i <= 22; i++) {
      const e = get(`zw_xx_${String(i).padStart(3, '0')}`);
      expect(corpusFlat.includes(strip(e.text)), `${e.id} 正文应能在语料扁平化后直查`).toBe(true);
    }
  });

  it('形讹照录不改（B265 律）：辰戍/戍宫/荻桥均按语料直录', () => {
    expect(get('zw_xx_003').text).toContain('辰戍丑未卯酉');
    expect(get('zw_xx_019').text).toContain('忌行到戍宫岁限为地网');
    expect(get('zw_xx_021').text).toContain('辰戍切忌到网罗');
    expect(get('zw_xx_012').text).toContain('宋郊编荻桥渡蚁');
    // 形讹条目均有 interp 注记
    expect(get('zw_xx_003').interpretation).toContain('戍字形讹照录');
    expect(get('zw_xx_019').interpretation).toContain('戍字形讹照录');
  });

  it('现代白话注解不落表（B293 律）：【注解】按语与网页杂讯不得混入条文正文', () => {
    const banned = ['刘韫龄', '注解', '这段讲', '此种划分方式', '过于笼统', '紫微斗数取象派', 'www.ziweishuyuan.com'];
    for (let i = 1; i <= 22; i++) {
      const e = get(`zw_xx_${String(i).padStart(3, '0')}`);
      for (const b of banned) expect(e.text.includes(b), `${e.id} 不应含「${b}」`).toBe(false);
    }
  });

  it('id 全局唯一且 chapter 归属四篇正确', () => {
    const entries = ziweiPassages.filter((p) => p.id.startsWith('zw_xx_'));
    expect(new Set(entries.map((p) => p.id)).size).toBe(22);
    expect(entries.filter((p) => p.chapter === '论大限十年祸福何如').length).toBe(7);
    expect(entries.filter((p) => p.chapter === '论行限分南北斗和流年太岁吉凶').length).toBe(2);
    expect(entries.filter((p) => p.chapter === '论羊陀迭并、七杀重逢、阴骘延寿').length).toBe(3);
    expect(entries.filter((p) => p.chapter === '论大小二限星辰过十二宫遇十二支人所忌诀').length).toBe(9);
    expect(entries.filter((p) => p.chapter === '论立命行限宫歌').length).toBe(1);
  });
});
