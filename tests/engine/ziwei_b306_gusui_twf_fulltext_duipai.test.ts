/**
 * B306 紫微《太微赋》《骨髓赋》缺句补录对拍测试
 *
 * 语料锚：docs/gj/txt/ziwei_taiwei_gusui_fu.txt（古文岛本《紫微斗数全书》卷一，B223 采集，自带标点）。
 * 背景：
 * - 太微赋语料 60 句，引擎旧录 zw_twf_001~036 覆盖 42 句，B306 补 zw_twf_037~048 共 12 条。
 * - 骨髓赋语料 90 句，引擎旧录 zw_gsf_001~042 覆盖 34 句，B306 补 zw_gsf_043~098 共 56 条。
 * - 剩余语料句为异文（材善/才擅、犯水/泛水、带剑/带箭等），已按 B265 律在既有条目 interpretation 加互证注，
 *   不重复落表（异文白名单见 VARIANT_OK）。
 * 红线：verified_original 逐句人工校勘；形讹照录不改（茍/干/戍）；解释型条文不挂 rule 不计分（红线 5）。
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ziweiPassages from '../../src/engine/classics/ziwei_passages';

const TWF_NEW_IDS = Array.from({ length: 12 }, (_, i) => `zw_twf_${String(37 + i).padStart(3, '0')}`);
const GSF_NEW_IDS = Array.from({ length: 56 }, (_, i) => `zw_gsf_${String(43 + i).padStart(3, '0')}`);
const NEW_IDS = [...TWF_NEW_IDS, ...GSF_NEW_IDS];

/** 逐句对拍后确认的异文句（已由既有条目互证注覆盖，允许未直录） */
const VARIANT_OK = new Set([
  '君臣庆会材善经邦',
  '马头带剑镇卫边疆',
  '贵入贵乡逢者富贵',
  '贪居亥子名为犯水桃花',
  '善福守于空位天竺生涯',
  '羊铃合于命宫遇白虎须当刑戮',
  '先明格局次看众星',
  '廉贞主下贱孤寒太阴主一生快乐',
]);

function loadCorpus(): string {
  return readFileSync(path.resolve('docs/gj/txt/ziwei_taiwei_gusui_fu.txt'), 'utf-8').replace(/\r/g, '');
}

/** 去除全部空白（跨行合并条目逐字比对用，标点保留） */
function squash(s: string): string {
  return s.replace(/\s/g, '');
}

const stripPunct = (s: string) => s.replace(/[，。；、\s]/g, '');

describe('B306 太微赋/骨髓赋缺句补录', () => {
  it('68 条新 id 均存在、chapter 与 system 正确、等级 verified_original', () => {
    for (const id of NEW_IDS) {
      const p = ziweiPassages.find(x => x.id === id);
      expect(p, id).toBeDefined();
      expect(p!.system).toBe('ziwei');
      expect(['太微赋', '骨髓赋']).toContain(p!.chapter);
      expect(p!.sourceVerification).toBe('verified_original');
    }
    const twf = TWF_NEW_IDS.map(id => ziweiPassages.find(x => x.id === id)!);
    const gsf = GSF_NEW_IDS.map(id => ziweiPassages.find(x => x.id === id)!);
    expect(twf.every(p => p.chapter === '太微赋')).toBe(true);
    expect(gsf.every(p => p.chapter === '骨髓赋')).toBe(true);
  });

  it('每条新条目主文均在语料中逐字找到（标点照录）', () => {
    const corpus = loadCorpus();
    for (const id of NEW_IDS) {
      const p = ziweiPassages.find(x => x.id === id)!;
      expect(squash(corpus).includes(squash(p.text)), `${id}: ${p.text}`).toBe(true);
    }
  });

  it('语料逐句覆盖率：未直录句 ⊆ 异文白名单', () => {
    const raw = loadCorpus();
    const gsStart = raw.indexOf('斗数骨随赋');
    expect(gsStart).toBeGreaterThan(0);
    const stripBrackets = (s: string) => s.replace(/【[^】]*】/g, '').replace(/（[^）]*）/g, '');
    const corpus = stripBrackets(raw);
    const splitAt = stripBrackets(raw.slice(0, gsStart)).length;
    const engTexts = ziweiPassages.map(p => stripPunct(p.text));
    const collect = (body: string) =>
      body.split(/[。；]/).map(stripPunct).filter(s => s.length >= 6);
    const twfSents = collect(corpus.slice(0, splitAt));
    const gsfSents = collect(corpus.slice(splitAt));
    const uncovered: string[] = [];
    for (const s of [...twfSents, ...gsfSents]) {
      const hit = engTexts.some(e => e.includes(s.slice(0, 12)) || s.includes(e.slice(0, 12)));
      if (!hit) uncovered.push(s);
    }
    expect(uncovered.length, `未覆盖句: ${uncovered.join(' | ')}`).toBeLessThanOrEqual(VARIANT_OK.size);
    for (const s of uncovered) {
      expect(VARIANT_OK.has(s), `白名单外未覆盖句: ${s}`).toBe(true);
    }
  });

  it('关键新条目抽查：直录开篇/格局/行限/结句名句', () => {
    const get = (id: string) => ziweiPassages.find(x => x.id === id)!;
    // 太微赋首部总纲
    expect(get('zw_twf_037').text).toContain('十二垣');
    expect(get('zw_twf_037').text).toContain('三十六位');
    // 骨髓赋开篇
    expect(get('zw_gsf_043').text).toContain('太极星缠');
    // 夹宫系列
    expect(get('zw_gsf_049').text).toContain('夹贵夹禄');
    expect(get('zw_gsf_050').text).toContain('夹羊夹陀');
    // 著名断语
    expect(get('zw_gsf_073').text).toBe('铃昌罗武限至投河，巨火擎羊终身缢死。');
    expect(get('zw_gsf_085').text).toBe('天同戌宫为反背，丁人化吉主大贵。');
    // 全赋结句
    expect(get('zw_gsf_098').text).toContain('学者须当仔细详');
  });

  it('形讹照录：茍/干 三处不改（B265 律）', () => {
    const get = (id: string) => ziweiPassages.find(x => x.id === id)!;
    expect(get('zw_twf_039').text).toContain('茍');
    expect(get('zw_twf_041').text).toContain('茍');
    expect(get('zw_gsf_081').text).toContain('武曲居干戌亥上');
    expect(get('zw_twf_039').interpretation || '').toContain('形讹照录');
    expect(get('zw_gsf_081').interpretation || '').toContain('形讹');
  });

  it('异文互证注：8 处既有条目均已挂 ※异文/※互证 注记', () => {
    const expectNote = (id: string) => {
      const p = ziweiPassages.find(x => x.id === id)!;
      const note = p.interpretation || '';
      expect(note.includes('※异文') || note.includes('※互证'), `${id} 缺异文注: ${note}`).toBe(true);
    };
    ['zw_twf_010', 'zw_twf_014', 'zw_twf_017', 'zw_twf_023', 'zw_twf_034', 'zw_twf_035', 'zw_gsf_002', 'zw_gsf_042'].forEach(expectNote);
  });

  it('id 无重复，ziwei 条文总量较 249 基线只增不减', () => {
    const ids = ziweiPassages.map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ziweiPassages.length).toBeGreaterThanOrEqual(249 + NEW_IDS.length - 1);
  });
});
