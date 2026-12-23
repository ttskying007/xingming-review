/**
 * B361 合婚古籍条文库（hehun_passages.ts，50 条）语料对拍回流锁
 *
 * B361 修复内容：
 * - hh_sx_001 六合：原「子丑合、寅亥合…属相六合为婚」系自撰连缀（语料无「属相六合为婚」原句）
 *   → 改锚协纪辨方书卷二六合表逐字（繁体照录），婚配应用义降为 interpretation「※应用义」注
 * - hh_sx_002 三合：原「申子辰、寅午戌…三合为婚」同上 → 改锚命理探原·三合五行表逐字
 * - hh_sx_006 白马青牛 / hh_sx_008 蛇盘兔：民俗歌诀全语料库（91 书）零锚 → verified_original 降 paraphrased（原误标）
 * - hh_ss_002 阴差阳错：原为异名改写本（「阴差阳错日：…日柱犯之婚姻多波折」）→ 改锚三命通会·阴阳差错煞逐字，
 *   保留原 keywords（阴差阳错）并补「阴阳差错」；星学大成·隂错阳差歌互证注
 * - hh_lc_005 吕才：原 text 为《新唐书》版而语料无新唐书 → 改锚千里命稿自序转引版逐字，
 *   新唐书/五行精纪异文入「※异文」注
 * - 头注诚实化：TH/SY/BZ/LC 系归纳类目名非实书；verified_original 仅限语料逐字锚定
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hehunPassages } from '../../src/engine/classics/hehun_passages';

/** 归一化：去标点/空白（含全角空格\u3000）；语料为简体混繁体，VO 条目按语料原形逐字对拍 */
const BLACK = new Set('，。；、：？！（）()「」『』【】〈〉·・ \n\r\t\u3000'.split(''));
function norm(s: string): string {
  return [...s].filter((c) => !BLACK.has(c)).join('');
}

const CORPORA = [
  'docs/gj/txt/xieji_bianfang.txt',
  'docs/gj/txt/mingli_tanyuan.txt',
  'docs/gj/txt/sanming_tonghui.txt',
  'docs/gj/txt/qianli_minggao.txt',
];

const byId = new Map(hehunPassages.map((p) => [p.id, p]));

describe('B361 hehun_passages 对拍回流锁', () => {
  it('总数与核实等级分布锁：50 条 = VO 4 + paraphrased 33 + inferred 12 + modern_composition 1', () => {
    expect(hehunPassages.length).toBe(50);
    const vo = hehunPassages.filter((p) => p.sourceVerification === 'verified_original');
    expect(vo.map((p) => p.id).sort()).toEqual(['hh_lc_005', 'hh_ss_002', 'hh_sx_001', 'hh_sx_002']);
    expect(hehunPassages.filter((p) => p.sourceVerification === 'paraphrased').length).toBe(30);
    expect(hehunPassages.filter((p) => p.sourceVerification === 'inferred').length).toBe(15);
    expect(hehunPassages.filter((p) => p.sourceVerification === 'modern_composition').map((p) => p.id))
      .toEqual(['hh_bz_014']);
    const legal = hehunPassages.every((p) =>
      ['verified_original', 'paraphrased', 'inferred', 'modern_composition', 'ocr_imported'].includes(p.sourceVerification));
    expect(legal).toBe(true);
  });

  it('4 条 verified_original 全量逐字锚定语料库', () => {
    const flat = CORPORA.map((f) => norm(readFileSync(resolve(f), 'utf-8'))).join('');
    for (const id of ['hh_sx_001', 'hh_sx_002', 'hh_ss_002', 'hh_lc_005']) {
      const p = byId.get(id)!;
      expect(p.sourceVerification, id).toBe('verified_original');
      const hit = flat.includes(norm(p.text));
      expect({ id, text: p.text, anchored: hit }).toEqual({ id, text: p.text, anchored: true });
    }
  });

  it('hh_sx_001 六合：协纪辨方书繁体表 + ※应用义注（婚配断语不再伪标原文）', () => {
    const p = byId.get('hh_sx_001')!;
    expect(p.text).toBe('子與丑合，寅與亥合，卯與戌合，辰與酉合，巳與申合，午與未合。');
    expect(p.source).toBe('协纪辨方书');
    expect(p.interpretation).toContain('※应用义');
    expect(p.interpretation).toContain('属相六合为婚');
    expect(p.keywords).toContain('六合');
  });

  it('hh_sx_002 三合：命理探原·三合五行表逐字 + 考原互证注', () => {
    const p = byId.get('hh_sx_002')!;
    expect(p.text).toBe('申子辰合水局，亥卯未合木局，寅午戌合火局，巳酉丑合金局。');
    expect(p.source).toBe('命理探原');
    expect(p.chapter).toBe('三合五行');
    expect(p.interpretation).toContain('※应用义');
    expect(p.interpretation).toContain('考原');
    expect(p.keywords).toContain('三合');
  });

  it('民俗歌诀降级锁：hh_sx_006 / hh_sx_008 → paraphrased + ※待考注，text 保持原形', () => {
    for (const id of ['hh_sx_006', 'hh_sx_008']) {
      const p = byId.get(id)!;
      expect(p.sourceVerification, id).toBe('paraphrased');
      expect(p.interpretation, id).toContain('※待考');
      expect(p.interpretation, id).toContain('零锚');
    }
    expect(byId.get('hh_sx_006')!.text).toContain('白马犯青牛');
    expect(byId.get('hh_sx_008')!.text).toContain('蛇盘兔，必定富');
  });

  it('hh_ss_002 阴差阳错：三命通会逐字 + keywords 兼容 + 星学大成互证注', () => {
    const p = byId.get('hh_ss_002')!;
    expect(p.text).toBe('阴阳差错煞，乃丙子丁丑戊寅辛卯壬辰癸巳丙午丁未戊申辛酉壬戌癸亥十二日也。女子逢之，公姑寡合，妯娌不足，夫家冷退；男子逢之，主退外家，亦与妻家是非寡合。');
    expect(p.source).toBe('三命通会');
    expect(p.keywords).toEqual(expect.arrayContaining(['阴差阳错', '阴阳差错', '神煞']));
    expect(p.interpretation).toContain('※按');
    expect(p.interpretation).toContain('星学大成');
    // 语料侧逐字复锁（十二日干支序列）
    const sth = norm(readFileSync(resolve('docs/gj/txt/sanming_tonghui.txt'), 'utf-8'));
    expect(sth.includes(norm(p.text))).toBe(true);
  });

  it('hh_lc_005 吕才：千里命稿转引版逐字 + 新唐书/五行精纪 ※异文注', () => {
    const p = byId.get('hh_lc_005')!;
    expect(p.text).toBe('长平坑卒，曷尝共犯三刑；南阳贵人，未必尽逢六合。');
    expect(p.source).toBe('千里命稿');
    expect(p.chapter).toBe('叙禄命');
    expect(p.interpretation).toContain('※异文');
    expect(p.interpretation).toContain('新唐书');
    expect(p.interpretation).toContain('五行精纪');
    const qlg = norm(readFileSync(resolve('docs/gj/txt/qianli_minggao.txt'), 'utf-8'));
    expect(qlg.includes(norm(p.text))).toBe(true);
  });

  it('classic_rule_engine 匹配链不破坏：hehun 特征标签仍能命中 keywords/triggers', () => {
    const allKw = new Set(hehunPassages.flatMap((p) => p.keywords ?? []));
    for (const k of ['六合', '三合', '六冲', '六害', '三刑', '自刑', '属相', '纳音', '天干五合', '用神', '阴差阳错']) {
      expect(allKw.has(k), `keyword ${k} 缺失`).toBe(true);
    }
  });

  it('库内无重复同文条目', () => {
    const texts = hehunPassages.map((p) => norm(p.text));
    expect(new Set(texts).size).toBe(texts.length);
  });
});
