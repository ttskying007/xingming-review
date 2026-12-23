/**
 * B1434：地理辨惑（清·马泰清）+ 地理古镜歌（蒋大鸿纂）语料接通锁
 * - 辨惑 97 段（序 1 + 问答 96）；古镜歌 11 段（题识 1 + 10 节），殆知阁底本逐字录入
 * - 逐字 verbatim：OCR 变体（「之之」「为星」等）与「注：/星光按：」校勘注保留原样，不臆改
 * - keywords 机械提取自 text（去标点），断言子串自洽
 * - index.ts wiring：fengshuiPassagesBySource['地理辨惑'/'地理古镜歌'] + allFengshuiPassages 双路径
 */
import { describe, it, expect } from 'vitest';
import { diliBianhuoPassages } from '../../src/engine/fengshui/passages/dili_bianhuo';
import { diliGujingPassages } from '../../src/engine/fengshui/passages/dili_gujing';
import { fengshuiPassagesBySource, allFengshuiPassages } from '../../src/engine/fengshui/passages/index';

const stripP = (s: string) => s.replace(/[^\u4e00-\u9fff0-9a-zA-Z]/g, '');

describe('B1434 地理辨惑语料接通', () => {
  it('条目总数=97（序1+问答96），id 唯一，source/验证标记正确', () => {
    expect(diliBianhuoPassages).toHaveLength(97);
    const ids = new Set(diliBianhuoPassages.map(p => p.id));
    expect(ids.size).toBe(97);
    expect(diliBianhuoPassages.every(p => p.source === '地理辨惑')).toBe(true);
    expect(diliBianhuoPassages.every(p => p.sourceVerification === 'verified_original')).toBe(true);
    expect(diliBianhuoPassages.every(p => p.sourceUrl === 'https://daizhige.org/易藏/术数/地理辨惑.html')).toBe(true);
    expect(diliBianhuoPassages.every(p => !!p.chapter)).toBe(true);
  });

  it('章节分布：序 1 条 + 问答 96 条；辨惑不设 school（形势理气混谈）', () => {
    const dist = new Map<string, number>();
    for (const p of diliBianhuoPassages) dist.set(p.chapter ?? '', (dist.get(p.chapter ?? '') ?? 0) + 1);
    expect(dist.get('序')).toBe(1);
    expect(dist.get('问答')).toBe(96);
    expect(diliBianhuoPassages.every(p => p.school === undefined)).toBe(true);
  });

  it('逐字锚·序：首「堪舆之之术」（OCR 复字保留）末「慧心人一见自知之耳」', () => {
    const seq = diliBianhuoPassages[0];
    expect(seq.id).toBe('DBH_001');
    expect(seq.chapter).toBe('序');
    expect(stripP(seq.text)).toContain('堪舆之之术自古迄今代出名师');
    expect(stripP(seq.text)).toContain('慧心人一见自知之耳');
  });

  it('逐字锚·首问一问：问「近日地理多门」答「看龙之来必须有起伏摆折」', () => {
    const firstQA = diliBianhuoPassages[1];
    expect(firstQA.id).toBe('DBH_002');
    expect(firstQA.chapter).toBe('问答');
    expect(stripP(firstQA.text)).toContain('一问近日地理多门当以何者为专主');
    expect(stripP(firstQA.text)).toContain('答看龙之来必须有起伏摆折');
  });

  it('逐字锚·末条（一百问+卷尾十不葬附录+结语）与关键词全覆盖', () => {
    const last = diliBianhuoPassages[96];
    expect(last.id).toBe('DBH_097');
    expect(stripP(last.text)).toContain('一百问曰元空家动云恐泄天机');
    expect(stripP(last.text)).toContain('十不葬');
    expect(stripP(last.text)).toContain('敬守而慎行之可耳');
    // footer 不得混入（B1434 修复：原截断锚导致 daizhige 页脚吞入末条）
    expect(diliBianhuoPassages.every(p => !p.text.includes('标题：') && !p.text.includes('转换自'))).toBe(true);
    expect(diliBianhuoPassages.every(p => (p.keywords ?? []).length > 0)).toBe(true);
  });

  it('底本问序跳号诚实登记：仅 96 问实存，缺十五/二十/三十五/七十四问（不臆造补齐）', () => {
    const cn = ['十五问', '二十问', '三十五问', '七十四问'];
    const joined = diliBianhuoPassages.map(p => stripP(p.text)).join('|');
    for (const miss of cn) {
      expect(joined.includes(miss + '曰：') || joined.includes(miss + '：')).toBe(false);
    }
    // 实存序号抽查
    expect(stripP(diliBianhuoPassages[15].text).startsWith('十六问')).toBe(true);
  });

  it('keywords 机械提取自洽：每个 keyword 均为该条 text 去标点子串', () => {
    for (const p of diliBianhuoPassages) {
      const t = stripP(p.text);
      for (const k of p.keywords ?? []) {
        expect(t.includes(stripP(k)), `${p.id} keyword「${k}」不在 text 中`).toBe(true);
      }
    }
  });
});

describe('B1434 地理古镜歌语料接通', () => {
  it('条目总数=11（题识1+10节），id 唯一，school=liqi', () => {
    expect(diliGujingPassages).toHaveLength(11);
    const ids = new Set(diliGujingPassages.map(p => p.id));
    expect(ids.size).toBe(11);
    expect(diliGujingPassages.every(p => p.source === '地理古镜歌')).toBe(true);
    expect(diliGujingPassages.every(p => p.sourceVerification === 'verified_original')).toBe(true);
    expect(diliGujingPassages.every(p => p.school === 'liqi')).toBe(true);
  });

  it('章节分布与字数锚（题识19/为星体要1036/下穴浅深4870 等）', () => {
    const dist = new Map<string, number>();
    for (const p of diliGujingPassages) dist.set(p.chapter ?? '', (dist.get(p.chapter ?? '') ?? 0) + 1);
    expect(dist.size).toBe(11);
    expect(diliGujingPassages[0].chapter).toBe('题识');
    expect(diliGujingPassages[0].text.length).toBe(19);
    const byChapter = new Map(diliGujingPassages.map(p => [p.chapter ?? '', p]));
    expect(byChapter.get('辨为星吉凶体要')?.text.length).toBe(1036); // OCR「为星」保留
    expect(byChapter.get('辨二十四山逐字用度之义')?.text.length).toBe(1048);
    expect(byChapter.get('辨下穴浅深诀')?.text.length).toBe(4750); // B1434 修复后重测：原 4870 含 daizhige footer 120 字
    expect(byChapter.get('辨水路去来格')?.text.length).toBe(220);
    expect(byChapter.get('辨上下龙之异同格局')?.text.length).toBe(218);
    expect(byChapter.get('辨卦运修短诀')?.text.length).toBe(964);
  });

  it('逐字锚·题识：未闭合括号 OCR 原样保留「大鸿字平阶又号中阳子」', () => {
    const t = diliGujingPassages[0];
    expect(t.id).toBe('DGJ_001');
    expect(t.text.startsWith('大鸿，字平阶')).toBe(true);
    expect(t.text.endsWith('）')).toBe(true); // 原文括号未闭合，OCR 如此
    expect(stripP(t.text)).toContain('中阳子');
  });

  it('「注：」「星光按：」版本校勘注逐字保留（引绘图地理四秘全书）', () => {
    const annotated = diliGujingPassages.filter(p => p.text.includes('星光按：'));
    expect(annotated.length).toBeGreaterThan(0);
    expect(annotated.some(p => p.text.includes('绘图地理四秘全书'))).toBe(true);
  });

  it('「文终」终止标记不落入语料；首节体要 text 从歌诀正文起（节名入 chapter）', () => {
    expect(diliGujingPassages.every(p => !p.text.includes('】文终'))).toBe(true);
    expect(stripP(diliGujingPassages[1].text)).toContain('五星理气贵研穷格局分明造化功');
  });

  it('keywords 机械提取自洽：每个 keyword 均为该条 text 去标点子串', () => {
    for (const p of diliGujingPassages) {
      const t = stripP(p.text);
      for (const k of p.keywords ?? []) {
        expect(t.includes(stripP(k)), `${p.id} keyword「${k}」不在 text 中`).toBe(true);
      }
    }
  });
});

describe('B1434 index.ts 双路径接线', () => {
  it("fengshuiPassagesBySource['地理辨惑'] 与 ['地理古镜歌'] 分别指向对应数组", () => {
    expect(fengshuiPassagesBySource['地理辨惑']).toBe(diliBianhuoPassages);
    expect(fengshuiPassagesBySource['地理古镜歌']).toBe(diliGujingPassages);
  });

  it('allFengshuiPassages 展开包含两书全部条目（B1433 教训：漏展开即锁败）', () => {
    const ids = new Set(allFengshuiPassages.map(p => p.id));
    expect(diliBianhuoPassages.every(p => ids.has(p.id))).toBe(true);
    expect(diliGujingPassages.every(p => ids.has(p.id))).toBe(true);
  });
});
