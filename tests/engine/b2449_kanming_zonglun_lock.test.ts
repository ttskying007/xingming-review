/** B2449 锁：紫微全书第603篇看命总论 @104104 查重审计锁批（照法已装/阴阳段不装/方法论句不装） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const CORPUS = readFileSync('docs/gj/txt/ziwei_doushu_quanshu.txt', 'utf-8');
const JIAZHAO = readFileSync('src/engine/ziwei/ziwei_jiazhao.ts', 'utf-8');

describe('B2449 看命总论审计锁', () => {
  it('语料锚点 @104104 第603篇（引语在语料中各唯一一次）', () => {
    expect(CORPUS).toContain('全集中的看命总论');
    const quotes = [
      '正照不如拱照，合照不如夹',
      '何谓正照？对宫是也',
      '夹宫虽恶，而本宫见吉星正坐',
      '则可以凶论',
      '凡身宫宜清贵之宿',
      '数中议论最精微，断法在人活变',
    ];
    for (const q of quotes) {
      let n = 0, i = -1;
      while ((i = CORPUS.indexOf(q, i + 1)) !== -1) n++;
      expect(n).toBe(1);
    }
  });

  it('照法论已装 ziwei_jiazhao.ts（原文注释 + 本宫翻转规则）', () => {
    expect(JIAZHAO).toContain('然正照不如拱照，');
    expect(JIAZHAO).toContain('合照不如夹');
    expect(JIAZHAO).toContain('何谓正照？对宫是也');
    expect(JIAZHAO).toContain('然夹宫虽恶，而本宫见吉星正坐，则亦可以福言');
    expect(JIAZHAO).toContain('夹星虽善，而本宫见恶曜畢临，则可以凶论');
    expect(JIAZHAO).toContain('夹宫虽恶，本宫吉星正坐，可以福言');
  });

  it('诚实不装登记：身宫阴阳段（语料自注缺星曜阴阳表）', () => {
    expect(CORPUS).toContain('阳星主文');
    expect(CORPUS).toContain('并未指出哪些星曜属阳');
    // 引擎不得臆造星曜阴阳表
    expect(JIAZHAO).not.toContain('阳星主文');
  });

  it('台账 B2449（一千零四）在案', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B2449（一千零四）');
    expect(ledger).toContain('查重审计锁批');
  });
});
