/**
 * B443 — 《葬法倒杖》补遗 +《疑龙经·附疑龙十问》四库本逐字实装守门
 *
 * 来源：docs/gj/txt/hanlong_yilong_zangfa.txt（殆知阁/CTP ctp:wb171437）
 * 防臆造核心：每条 text 逐字出现在本地四库本原文中（十问为「题+文」拼接，
 * 拆开校验题、文各自为原文子串）。
 * 与 zangfa_daozhang.ts 的边界：该文件已有认太极/分两仪/求四象/倒杖十二法，
 * 本测试只守门补充文件（倍八卦+十六详论+总论+二十四砂逐字+十问）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { zangfaDaozhangSupplementPassages } from '../../src/engine/fengshui/passages/zangfa_daozhang_supplement';
import { allFengshuiPassages, fengshuiPassagesBySource } from '../../src/engine/fengshui/passages';

const SRC = readFileSync(
  path.resolve(process.cwd(), 'docs/gj/txt/hanlong_yilong_zangfa.txt'),
  'utf-8',
).replace(/\r\n/g, '\n'); // 源文件 CRLF：与提取侧（Python universal newlines）归一化

describe('B443 葬法倒杖补遗+疑龙十问 条文实装', () => {
  it('条目结构：52 条、ID 唯一、text 非空、来源与校验标记正确', () => {
    expect(zangfaDaozhangSupplementPassages.length).toBe(52);
    const ids = new Set(zangfaDaozhangSupplementPassages.map(p => p.id));
    expect(ids.size).toBe(52);
    for (const p of zangfaDaozhangSupplementPassages) {
      expect(p.text.length).toBeGreaterThan(20);
      expect(p.sourceVerification).toBe('verified_original');
      expect(['葬法倒杖', '疑龙经']).toContain(p.source);
      expect(p.school).toBeTruthy();
    }
  });

  it('防臆造：每条 text（或题/文分段）逐字命中四库本原文', () => {
    for (const p of zangfaDaozhangSupplementPassages) {
      if (p.chapter?.includes('疑龙十问')) {
        // 题为「……疑龙如何？」，其后为问答正文；两者各自须为原文子串
        const qEnd = p.text.indexOf('？');
        const title = p.text.slice(0, qEnd + 1);
        const body = p.text.slice(qEnd + 1);
        expect(SRC.includes(title)).toBe(true);
        expect(SRC.includes(body)).toBe(true);
      } else {
        expect(SRC.includes(p.text)).toBe(true);
      }
    }
  });

  it('章节覆盖：倍八卦+十六详论+总论+二十四砂逐字+十问', () => {
    const chapters = zangfaDaozhangSupplementPassages.map(p => p.chapter ?? '');
    expect(chapters.filter(c => c === '葬法倒杖·倍八卦').length).toBe(1);
    expect(chapters.filter(c => c.includes('十六葬法详论')).length).toBe(16);
    expect(chapters.filter(c => c === '葬法倒杖·总论').length).toBe(1);
    expect(chapters.filter(c => c.startsWith('葬法倒杖·二十四砂葬法·')).length).toBe(24);
    expect(chapters.filter(c => c.includes('疑龙十问')).length).toBe(10);
  });

  it('关键锚点抽查：倍八卦盖法/详论吊坠/担伞/沉葬/一问抱养/十问博换', () => {
    const bei = zangfaDaozhangSupplementPassages.find(p => p.chapter === '葬法倒杖·倍八卦');
    expect(bei!.text).toContain('脉缓者，用盖法');
    expect(bei!.text).toContain('平地阴龙用之');
    for (const f of ['盖', '粘', '倚', '撞', '斩', '截', '吊', '坠', '正', '求', '架', '折', '挨', '并', '斜', '插']) {
      expect(zangfaDaozhangSupplementPassages.some(p => p.chapter === `葬法倒杖·十六葬法详论·${f}`)).toBe(true);
    }
    expect(zangfaDaozhangSupplementPassages.some(p => p.chapter?.includes('担伞'))).toBe(true);
    expect(zangfaDaozhangSupplementPassages.some(p => p.chapter?.includes('马鬣封'))).toBe(true);
    expect(zangfaDaozhangSupplementPassages.some(p => p.chapter?.includes('牵弓'))).toBe(true);
    const q1 = zangfaDaozhangSupplementPassages.find(p => p.text.includes('抱养及僧道嗣续'));
    expect(q1!.text).toContain('问君葬者乘生气');
    expect(zangfaDaozhangSupplementPassages.some(p => p.text.includes('十问博换疑龙'))).toBe(true);
    // 总论锚
    expect(zangfaDaozhangSupplementPassages.find(p => p.chapter === '葬法倒杖·总论')!.text.startsWith('夫观龙观其起')).toBe(true);
  });

  it('注册完整性：进入 allFengshuiPassages 与 bySource 分组', () => {
    const inAll = allFengshuiPassages.filter(p => p.id.startsWith('ZFDZS_') || p.id.startsWith('YLW_'));
    expect(inAll.length).toBe(52);
    expect(fengshuiPassagesBySource['葬法倒杖']!.length).toBe(26 + 42); // 原文件26 + 补遗52-10问
    expect(fengshuiPassagesBySource['疑龙经']!.some(p => p.text.includes('抱养及僧道嗣续'))).toBe(true);
  });
});
