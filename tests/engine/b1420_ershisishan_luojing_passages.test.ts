/**
 * B1420：数据完整性——《二十四山罗经》条文接通锁。
 * 二十四山每山两兼向（兼左/兼右）各一条吉凶断，共 48 条；
 * 由脚本对 docs/gj/txt/ershisishan_luojing.txt 逐字切分生成
 * （零手抄臆造），罗经分金层（坐向分金判定）直接语证。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  allFengshuiPassages,
  fengshuiPassagesBySource,
} from '../../src/engine/fengshui/passages';
import { ershisishanLuojingPassages } from '../../src/engine/fengshui/passages/ershisishan_luojing';

const corpus = readFileSync('docs/gj/txt/ershisishan_luojing.txt', 'utf-8');

describe('B1420 二十四山罗经条文接通', () => {
  it('锁1：48 条全部逐字命中在仓语料（无臆造）', () => {
    expect(ershisishanLuojingPassages.length).toBe(48);
    for (const p of ershisishanLuojingPassages) {
      expect(p.sourceVerification, p.id).toBe('verified_original');
      expect(corpus.includes(p.text), `${p.id} 未命中语料: ${p.text.slice(0, 30)}`).toBe(true);
      // 每条以「X山兼Y：」开头（分金断原格式）
      expect(p.text, p.id).toMatch(/^[坤艮震巽坎离乾兑甲乙丙丁庚辛壬癸子丑寅卯辰巳午未申酉戌亥]山兼[坤艮震巽坎离乾兑甲乙丙丁庚辛壬癸子丑寅卯辰巳午未申酉戌亥]：/);
    }
  });

  it('锁2：24 山 × 2 兼向全覆盖无重复', () => {
    const tags = ershisishanLuojingPassages.map(p => p.text.slice(0, 4));
    expect(new Set(tags).size).toBe(48);
    const shans = new Set(tags.map(t => t[0]));
    // 二十四山全（四维八干十二支）
    expect(shans.size).toBe(24);
    for (const s of '甲乙丙丁庚辛壬癸子丑寅卯辰巳午未申酉戌亥乾坤艮巽') {
      expect(shans.has(s), `缺山：${s}`).toBe(true);
    }
  });

  it('锁3：index 三处注册 + 计数', () => {
    const bySource = fengshuiPassagesBySource['二十四山罗经'];
    expect(bySource).toBeDefined();
    expect(bySource.length).toBe(48);
    expect(bySource[0].id).toBe('ESSLJ_001');
    expect(bySource[0].text.startsWith('壬山兼子：')).toBe(true);
    const wired = allFengshuiPassages.filter(p => p.source === '二十四山罗经');
    expect(wired.length).toBe(48);
    // 源码锁：import + 数组 + 展开 + bySource 四处接线
    const src = readFileSync('src/engine/fengshui/passages/index.ts', 'utf-8');
    expect(src.includes("from './ershisishan_luojing'")).toBe(true);
    expect(src.includes('ershisishanLuojingPassages,')).toBe(true);
    expect(src.includes('...ershisishanLuojingPassages,')).toBe(true);
    expect(src.includes("'二十四山罗经': ershisishanLuojingPassages")).toBe(true);
  });
});
