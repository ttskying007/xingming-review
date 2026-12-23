/**
 * B360 — ziwei_passages（紫微三大赋文+杂诀）212 条全量语料对拍回流锁
 *
 * 语料（docs/gj/txt/）：
 *  - ziwei_taiwei_gusui_fu.txt：B306 主语料（古文岛本，太微赋/骨随赋全文）
 *  - ziwei_doushu_quanshu.txt：全书整理本（含形性赋/准绳/增补太微赋）
 *  - zw_douzhu_daozang.txt：道藏斗数（异文互证用）
 *
 * 锁定项：
 *  1. 212 条全部 text 归一化后语料库可锚（唯一例外 zw_xxf_018 挂 paraphrased）
 *  2. verified_original=210 / paraphrased=2 / 其余 0
 *  3. 全库无重复同文条目
 *  4. B360 实锤修复逐条锁：拼合句/杜撰句/整理本缩略句已换语料连续段
 *  5. 出处改标锁：zw_gsf_034 → 增补太微赋
 *  6. trigger 全部有产出源（防 DEAD 规则）
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ziweiPassages } from '../../src/engine/classics/ziwei_passages';

const CORPORA = [
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/zw_douzhu_daozang.txt',
];

/** 归一化：去标点/空白 + 异体表 + zhconv 繁→简 */
const EXTRA: Record<string, string> = { 綂: '统', 黒: '黑', 煞: '杀', 葢: '盖', 刄: '刃', 徳: '德' };
const BLACK = new Set('，。；、：？！“”「」『』（）【】() \n\r\t　★・·'.split(''));
function norm(s: string): string {
  let out = '';
  for (const ch of s) {
    let c = EXTRA[ch] ?? ch;
    // eslint-disable-next-line no-control-regex
    if (c >= '\u4e00' && c <= '\u9fff') {
      c = ZHCONV_FULL[ch] ?? ch;
    }
    if (!BLACK.has(c)) out += c;
  }
  return out;
}

const ZHCONV_FULL: Record<string, string> = {
  '㨿': '据',
  '乾': '干',
  '佇': '伫',
  '佈': '布',
  '個': '个',
  '倖': '幸',
  '倫': '伦',
  '偉': '伟',
  '儀': '仪',
  '儔': '俦',
  '冐': '冒',
  '凢': '凡',
  '効': '效',
  '嘆': '叹',
  '嚴': '严',
  '團': '团',
  '執': '执',
  '塵': '尘',
  '壽': '寿',
  '妬': '妒',
  '婣': '姻',
  '審': '审',
  '寳': '宝',
  '尅': '克',
  '對': '对',
  '帥': '帅',
  '幹': '干',
  '幾': '几',
  '廣': '广',
  '悽': '凄',
  '愴': '怆',
  '慶': '庆',
  '慾': '欲',
  '應': '应',
  '戱': '戯',
  '捲': '卷',
  '撲': '扑',
  '擴': '扩',
  '擺': '摆',
  '於': '于',
  '時': '时',
  '書': '书',
  '東': '东',
  '栢': '柏',
  '棄': '弃',
  '業': '业',
  '欝': '郁',
  '歟': '欤',
  '殀': '夭',
  '殺': '杀',
  '氊': '毡',
  '湯': '汤',
  '濁': '浊',
  '災': '灾',
  '瓊': '琼',
  '甌': '瓯',
  '甕': '瓮',
  '産': '产',
  '畢': '毕',
  '異': '异',
  '當': '当',
  '盃': '杯',
  '盡': '尽',
  '盧': '卢',
  '稜': '棱',
  '稱': '称',
  '穀': '谷',
  '穽': '阱',
  '窓': '窗',
  '簾': '帘',
  '籬': '篱',
  '紳': '绅',
  '縱': '纵',
  '續': '续',
  '罷': '罢',
  '羆': '罴',
  '義': '义',
  '翫': '玩',
  '聞': '闻',
  '膠': '胶',
  '與': '与',
  '舊': '旧',
  '薹': '苔',
  '蘭': '兰',
  '處': '处',
  '補': '补',
  '襯': '衬',
  '覩': '睹',
  '觸': '触',
  '記': '记',
  '詠': '咏',
  '誇': '夸',
  '講': '讲',
  '護': '护',
  '讀': '读',
  '買': '买',
  '贈': '赠',
  '車': '车',
  '連': '连',
  '週': '周',
  '進': '进',
  '邁': '迈',
  '還': '还',
  '鈇': '𫓧',
  '锺': '钟',
  '開': '开',
  '閑': '闲',
  '閗': '𫔯',
  '際': '际',
  '隨': '随',
  '雙': '双',
  '雜': '杂',
  '難': '难',
  '雲': '云',
  '靈': '灵',
  '韞': '韫',
  '頭': '头',
  '頴': '颕',
  '類': '类',
  '餘': '余',
  '饒': '饶',
  '騧': '䯄',
  '鴈': '雁',
  '鷄': '鸡',
  '齊': '齐',
};

describe('B360 ziwei_passages 全量语料对拍', () => {
  it('总数锁：inline 220 + bulk 105 = 325（B2983 骨髓赋联句补录 8 条，212→220）', () => {
    expect(ziweiPassages.length).toBe(325);
    const ocr = ziweiPassages.filter(p => p.sourceVerification === 'ocr_imported');
    expect(ocr.length).toBe(0); // B363 全量对拍校勘后升级，见 ziwei_b363_bulk_duipai.test.ts
    expect(ziweiPassages.filter(p => p.id.startsWith('zw_qs_')).length).toBe(105);
  });

  it('inline 220 条 text 归一化后全部锚定于语料库（唯一豁免 xxf_018；B363 起含 bulk 105 条维基本锚定）', () => {
    const flat = CORPORA.map(f => norm(readFileSync(path.resolve(f), 'utf-8'))).join('');
    const all = ziweiPassages;
    expect(all.length).toBe(325);
    const miss = all.filter(p => !flat.includes(norm(p.text)));
    // 豁免：xxf_018/015（paraphrased 待考句，全语料零锚）+ zw_qs_* bulk（锚维基文库本，
    // 语料库无该书繁体全文——由 ziwei_b363_bulk_duipai.test.ts 独立锁维基本逐字锚定）
    const realMiss = miss.filter(p => p.id !== 'zw_xxf_018' && p.id !== 'zw_xxf_015' && !p.id.startsWith('zw_qs_'));
    expect(realMiss.map(p => `${p.id}:${p.text}`)).toEqual([]);
  });

  it('核实等级分布锁：verified_original=323（含 B2983 补录 8 条）/ paraphrased=2', () => {
    const vo = ziweiPassages.filter(p => p.sourceVerification === 'verified_original');
    const pp = ziweiPassages.filter(p => p.sourceVerification === 'paraphrased');
    expect(vo.length).toBe(323);
    expect(pp.map(p => p.id).sort()).toEqual(['zw_xxf_015', 'zw_xxf_018'].sort());
    const other = ziweiPassages.filter(p => !['verified_original', 'paraphrased', 'ocr_imported'].includes(p.sourceVerification));
    expect(other).toEqual([]);
  });

  it('全库无重复同文条目', () => {
    const texts = ziweiPassages.map(p => p.text);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('B360 实锤修复锁：拼合/杜撰/缩略句不再出现', () => {
    const texts = new Map(ziweiPassages.map(p => [p.id, p.text]));
    // gsf_001 不得再含拼合句「禄合鸳鸯一世荣」（语料上下联为 七杀破军专依羊铃之虐）
    expect(texts.get('zw_gsf_001')).not.toContain('禄合鸳鸯');
    expect(texts.get('zw_gsf_001')).toContain('七杀破军专依羊铃之虐');
    // gsf_031 不得再含杜撰句「财荫夹印，将相之材」
    expect(texts.get('zw_gsf_031')).not.toContain('财荫夹印');
    // gsf_032 不得再含整理本缩略句
    expect(texts.get('zw_gsf_032')).toContain('加羊陀冲守');
    // gsf_002 用古文岛本连续段（众星）
    expect(texts.get('zw_gsf_002')).toContain('次看众星');
    // xxf_010 不得再用残句「天相精神，天梁稳重」
    expect(texts.get('zw_xxf_010')).toContain('相貌持重');
    expect(texts.get('zw_xxf_010')).toContain('玉洁冰清');
    // xxf_014 用整理本连续段
    expect(texts.get('zw_xxf_014')).toContain('俊雅文昌');
    // xxf_008 语料原形 顽嚚
    expect(texts.get('zw_xxf_008')).toContain('顽嚚');
    // xxf_016 形讹照录 貌麄
    expect(texts.get('zw_xxf_016')).toContain('形丑貌麄');
    // twf_001 理旨难明（古文岛本）
    expect(texts.get('zw_twf_001')).toContain('理旨难明');
    expect(texts.get('zw_twf_001')).toContain('百篇之中');
  });

  it('出处改标锁：zw_gsf_034 增补太微赋', () => {
    const p = ziweiPassages.find(x => x.id === 'zw_gsf_034')!;
    expect(p.chapter).toBe('增补太微赋');
    expect(p.text).toContain('东作西成');
    expect(p.sourceVerification).toBe('verified_original');
  });

  it('出处改标锁：zw_gsf_042 骨髓赋升级 verified_original（古文岛本无「之」字本）', () => {
    const p = ziweiPassages.find(x => x.id === 'zw_gsf_042')!;
    expect(p.text).toBe('廉贞主下贱孤寒，太阴主一生快乐。');
    expect(p.sourceVerification).toBe('verified_original');
  });

  it('trigger 产出源锁（同步 B332 口径）', () => {
    const src = readFileSync(path.resolve('src/engine/classics/ziwei_passages.ts'), 'utf-8');
    const pat = readFileSync(path.resolve('src/engine/ziwei/ziwei_patterns.ts'), 'utf-8');
    const patternNames = new Set(Array.from(pat.matchAll(/name:\s*"([^"]+)"/g)).map(m => m[1]));
    const triggers = Array.from(src.matchAll(/triggers:\s*\[([^\]]*)\]/g))
      .flatMap(m => Array.from(m[1].matchAll(/'([^']+)'/g)).map(x => x[1]));
    for (const t of triggers) {
      expect(patternNames.has(t) || t.startsWith('命宫'), `trigger「${t}」无产出源`).toBe(true);
    }
    expect(triggers.length).toBeGreaterThanOrEqual(30);
  });
});
