/**
 * B1433：《平砂玉尺经》（殆知阁底本，元刘秉忠撰+刘基注解）语料接通锁
 * - 153 原文段全部落盘，每段附「刘基释」（153/153），与既有 '玉尺经'（ctext 四库本）并存不冲突
 * - 逐字 verbatim：OCR 缺损（'****'）保留原样，不臆改
 * - index.ts wiring：fengshuiPassagesBySource['平砂玉尺经'] + allFengshuiPassages
 */
import { describe, it, expect } from 'vitest';
import { pingshaYuchiPassages } from '../../src/engine/fengshui/passages/pingsha_yuchi';
import { fengshuiPassagesBySource, allFengshuiPassages } from '../../src/engine/fengshui/passages/index';

const stripP = (s: string) => s.replace(/[^\u4e00-\u9fff0-9a-zA-Z]/g, '');

describe('B1433 平砂玉尺经语料接通', () => {
  it('条目总数=153，id 唯一，source/验证标记正确', () => {
    expect(pingshaYuchiPassages).toHaveLength(153);
    const ids = new Set(pingshaYuchiPassages.map(p => p.id));
    expect(ids.size).toBe(153);
    expect(pingshaYuchiPassages.every(p => p.source === '平砂玉尺经')).toBe(true);
    expect(pingshaYuchiPassages.every(p => p.sourceVerification === 'verified_original')).toBe(true);
    expect(pingshaYuchiPassages.every(p => p.sourceUrl?.includes('daizhige.org'))).toBe(true);
  });

  it('九篇章分布落锁（审势17/审气15/审龙5/审穴5/审向3/审砂24/造微12/天机40/逐吉32）', () => {
    const dist = new Map<string, number>();
    for (const p of pingshaYuchiPassages) dist.set(p.chapter ?? '', (dist.get(p.chapter ?? '') ?? 0) + 1);
    expect(dist.get('审势篇')).toBe(17);
    expect(dist.get('第二节 审气篇')).toBe(15);
    expect(dist.get('第三节 审龙篇')).toBe(5);
    expect(dist.get('第四节 审穴篇')).toBe(5);
    expect(dist.get('审向篇')).toBe(3);
    expect(dist.get('审砂篇')).toBe(24);
    expect(dist.get('造微赋')).toBe(12);
    expect(dist.get('天机赋')).toBe(40);
    expect(dist.get('第九节逐吉赋')).toBe(32);
    expect(pingshaYuchiPassages.every(p => !!p.chapter)).toBe(true);
  });

  it('逐字锚·首条：天分星宿地列山川（含刘基释）', () => {
    const first = pingshaYuchiPassages[0];
    expect(stripP(first.text)).toContain('天分星宿地列山川仰观牛斗之墟');
    expect(first.chapter).toBe('审势篇');
    expect(first.text).toContain('（刘基释：');
    expect(first.school).toBe('luantou');
  });

  it('OCR 噪声逐字保留：PSCJ_021「金临火地，**** 厥辰」不臆改', () => {
    const noise = pingshaYuchiPassages.find(p => p.text.includes('金临火地，**** 厥辰'));
    expect(noise?.id).toBe('PSCJ_021');
    expect(noise?.text).toContain('木入金乡');
  });

  it('逐字锚·末条：逐吉赋「见地可以知人而察来验于已往」', () => {
    const last = pingshaYuchiPassages[152];
    expect(stripP(last.text)).toContain('见地可以知人而察来验于已往');
    expect(last.chapter).toBe('第九节逐吉赋');
  });

  it('刘基释全覆盖（153/153），school 双派标注正确', () => {
    expect(pingshaYuchiPassages.every(p => p.text.includes('（刘基释：'))).toBe(true);
    const liqi = pingshaYuchiPassages.filter(p => p.school === 'liqi');
    const luantou = pingshaYuchiPassages.filter(p => p.school === 'luantou');
    expect(liqi.length).toBe(15 + 3 + 12 + 40 + 32); // 审气/审向/造微/天机/逐吉
    expect(luantou.length).toBe(17 + 5 + 5 + 24);   // 审势/审龙/审穴/审砂
  });

  it('keywords 与 text 自洽（去标点后为子串），无空 keywords', () => {
    for (const p of pingshaYuchiPassages) {
      expect(p.keywords?.length).toBeGreaterThan(0);
      const stripped = stripP(p.text);
      for (const kw of p.keywords ?? []) {
        expect(stripped.includes(kw), `${p.id} keyword ${kw}`).toBe(true);
      }
    }
  });

  it('wiring：bySource 平砂玉尺经=153 且 allFengshuiPassages 已纳入；与玉尺经并存', () => {
    expect(fengshuiPassagesBySource['平砂玉尺经']).toHaveLength(153);
    const psIds = new Set(pingshaYuchiPassages.map(p => p.id));
    const inAll = allFengshuiPassages.filter(p => psIds.has(p.id));
    expect(inAll.length).toBe(153);
    // 既有 ctext 四库本'玉尺经'不被合并/替换
    const ycj = allFengshuiPassages.filter(p => p.source === '玉尺经');
    expect(ycj.length).toBeGreaterThan(0);
    expect(ycj.every(p => p.source === '玉尺经')).toBe(true);
  });
});
