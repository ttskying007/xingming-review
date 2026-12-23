/**
 * B159 月谈赋断语库对拍测试（2026-09-03）
 *
 * 对拍基准：docs/gj/txt/yuetan_fu2.txt（B155a 采集，daizhige 殆知阁本《月谈赋》全文）。
 * 测试策略：不逐条复制 300 条断语硬编码，而是回读语料正文逐句核对——
 * ① 语料正文每个 ≤30 字断句必须能在断语库找到逐字等值条目（含逗号重组）；
 * ② 断语库每条必须逐字存在于语料正文（防臆造/改字）；
 * ③ 接线、分类枚举合法性、关键词受控词表、名句保全锚点。
 * 拆句为机械操作（。；切分 + 逗号贪心重组 ≤30 字），原文字序零改动。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ALL_BAZI_PASSAGES,
  PASSAGES_BY_CATEGORY,
  findRelevantPassages,
} from '../../src/engine/bazi/bazi_source_passages';
import { YUETAN_PASSAGES } from '../../src/engine/bazi/bazi_yuetan_passages';

const CORPUS_PATH = resolve(__dirname, '../../docs/gj/txt/yuetan_fu2.txt');

/** 回读语料正文（剥 daizhige 壳，与生成脚本同一剥壳规则） */
function loadCorpusBody(): string {
  const raw = readFileSync(CORPUS_PATH, 'utf-8');
  const skipMarks = ['目录', 'daizhige', '殆知阁', '最后修改', '浏览传统典籍', '数据来自', '欢迎提交反馈'];
  return raw
    .split('\n')
    .filter((l) => l.trim() && !skipMarks.some((m) => l.includes(m)))
    .join('\n');
}

const corpus = loadCorpusBody();
const norm = (s: string) => s.replace(/[\s]/g, '');

describe('B159 月谈赋断语库', () => {
  it('库规模 300 条、ID 唯一且符合 YTF_NNN 格式', () => {
    expect(YUETAN_PASSAGES.length).toBe(300);
    const ids = new Set(YUETAN_PASSAGES.map((p) => p.id));
    expect(ids.size).toBe(300);
    for (const p of YUETAN_PASSAGES) {
      expect(p.id).toMatch(/^YTF_\d{3}$/);
    }
  });

  it('断语库每条逐字存在于语料正文（防臆造/改字）', () => {
    const body = norm(corpus);
    for (const p of YUETAN_PASSAGES) {
      expect(body.includes(norm(p.text)), `${p.id} 未见于语料：${p.text}`).toBe(true);
    }
  });

  it('语料正文短断句（≤30字）已全量收录（机械拆句无遗漏）', () => {
    const library = new Set(YUETAN_PASSAGES.map((p) => norm(p.text)));
    const bodyLines = corpus.split('\n').filter((l) => l.trim());
    for (const line of bodyLines) {
      for (const piece of line.split(/[。；]/)) {
        const p = piece.trim();
        if (!p || p.length > 30) continue;
        expect(library.has(norm(p)), `语料断句未收录：${p}`).toBe(true);
      }
    }
  });

  it('超长段（>30字）重组条目逐字覆盖原文（逗号贪心重组无丢字）', () => {
    // 57 字名段整段重组验证：所有逗号子句及其贪心重组都能在库中找到等值覆盖
    const famous =
      '男以旺财为妻，正官为子，财得禄而妻贤，官得禄而子贵，伤枭两备，子懦妻愚，财绝官囚，妻迟子晚，女命食旺官透，子秀夫荣';
    expect(norm(corpus).includes(norm(famous))).toBe(true);
    const library = YUETAN_PASSAGES.map((p) => norm(p.text));
    // 名段拆出的每个逗号子句必须被某条库文包含（重组条目是其超串或本身）
    for (const clause of famous.split('，')) {
      expect(
        library.some((t) => t.includes(norm(clause))),
        `名段子句未覆盖：${clause}`,
      ).toBe(true);
    }
  });

  it('名句锚点：六亲核心断语逐条在库', () => {
    const texts = YUETAN_PASSAGES.map((p) => p.text);
    for (const kw of ['财得禄而妻贤', '官得禄而子贵', '以财为父，以印为母', '财源被劫，父命先亡', '印绶被伤，母年早丧', '七煞挂两头，东野到老无后', '四柱见伤官，伯道至死无儿']) {
      expect(texts.some((t) => t.includes(kw)), `名句缺失：${kw}`).toBe(true);
    }
  });

  it('分类枚举合法（BaziSourcePassage 八类之内）', () => {
    const legal = new Set(['pattern', 'shishen', 'liuqin', 'dayun', 'shensha', 'xingqing', 'jibing', 'nvming']);
    for (const p of YUETAN_PASSAGES) {
      expect(legal.has(p.category), `${p.id} 分类非法：${p.category}`).toBe(true);
      expect(p.source).toBe('《月谈赋》');
      expect(p.sourceVerification).toBe('verified_original');
    }
  });

  it('分类启发抽检（词面触发规则固化）', () => {
    const byId = new Map(YUETAN_PASSAGES.map((p) => [p.id, p]));
    const find = (frag: string) => YUETAN_PASSAGES.find((p) => p.text === frag)!;
    // 六亲：以财为父，以印为母，财印两全，椿萱并茂
    const fumu = find('以财为父，以印为母，财印两全，椿萱并茂');
    expect(fumu?.category).toBe('liuqin');
    // 疾病：食神入水，身投波涛
    const jibing = YUETAN_PASSAGES.find((p) => p.text.startsWith('食神入水，身投波涛'));
    expect(jibing?.category).toBe('jibing');
    // 女命：女命食旺官透（名段重组后位于 26 字条末尾，词面“女命”触发）
    const nv = YUETAN_PASSAGES.find((p) => p.text.includes('女命食旺官透'));
    expect(nv?.category).toBe('nvming');
    // 性情：木主仁，水主智（性情/五行段落）
    const xq = YUETAN_PASSAGES.find((p) => p.text.startsWith('木主仁，水主智'));
    expect(xq).toBeDefined();
    // 非六亲反例：发语词「盖夫」段不得判六亲
    const gai = YUETAN_PASSAGES.find((p) => p.text.startsWith('盖夫穷通造化'));
    expect(gai?.category).not.toBe('liuqin');
    void byId;
  });

  it('关键词为受控词表（十神/神煞/六亲/格局白名单），非语义标注', () => {
    const legal = new Set([
      '伤官', '食神', '正财', '偏财', '正官', '七杀', '比肩', '劫财', '正印', '偏印', '印绶', '羊刃',
      '驿马', '学堂', '魁罡', '天月二德', '六害', '三刑', '空亡',
      '父母', '兄弟', '子息', '妻妾',
      '三奇', '中和', '偏枯', '驳杂',
    ]);
    for (const p of YUETAN_PASSAGES) {
      expect(p.keywords!.length, `${p.id} 关键词数量`).toBeLessThanOrEqual(3);
      for (const kw of p.keywords!) {
        expect(legal.has(kw), `${p.id} 关键词越表：${kw}`).toBe(true);
      }
    }
    // 全库非空关键词条数 >0（检索可用性）
    expect(YUETAN_PASSAGES.filter((p) => p.keywords!.length > 0).length).toBeGreaterThan(80);
  });

  it('接线：ALL_BAZI_PASSAGES 与 PASSAGES_BY_CATEGORY 含月谈赋全量', () => {
    const inAll = ALL_BAZI_PASSAGES.filter((p) => p.source === '《月谈赋》');
    expect(inAll.length).toBe(300);
    const sumByCat = Object.values(PASSAGES_BY_CATEGORY)
      .reduce((acc, arr) => acc + arr.filter((p) => p.source === '《月谈赋》').length, 0);
    expect(sumByCat).toBe(300);
  });

  it('检索冒烟：十神/六亲关键词可召回月谈赋断语', () => {
    const hits = findRelevantPassages(['食神'], 'jibing').filter((p) => p.source === '《月谈赋》');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((p) => p.text.includes('食神'))).toBe(true);
    const liuqin = findRelevantPassages(['父母'], 'liuqin').filter((p) => p.source === '《月谈赋》');
    expect(liuqin.some((p) => p.text.includes('以财为父'))).toBe(true);
  });
});
