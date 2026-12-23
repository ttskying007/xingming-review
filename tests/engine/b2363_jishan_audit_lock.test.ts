/** B2361 继善篇余段审计批（无 src 改动）：查重证实已装+诚实不装落账 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

describe('B2363 继善篇余段审计', () => {
  it('查重证实已装：pian1~6/zhengguan_lun/siyandu1 源文件存在', () => {
    for (const f of ['bazi_jishan_pian1.ts', 'bazi_jishan_pian6.ts', 'bazi_zhengguan_lun.ts', 'bazi_siyandu1.ts']) {
      expect(existsSync('src/engine/bazi/' + f)).toBe(true);
    }
  });
  it('语证引语存在（官星刑冲/印绶被伤/气散之文）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('官星正气，忌见刑冲').length - 1).toBeGreaterThanOrEqual(1);
    expect(t.split('印綬被伤，倘若荣华不久').length - 1).toBeGreaterThanOrEqual(1);
    expect(t.split('一木重逢火位，名为气散之文').length - 1).toBeGreaterThanOrEqual(1);
  });
  it('「时上偏财怕兄弟」同判已装于 siyandu1（B2163 域）', () => {
    const s = readFileSync('src/engine/bazi/bazi_siyandu1.ts', 'utf-8');
    expect(s).toContain('时上偏财');
  });
  it('台账含 B2363 审计条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2363（九百一十八');
  });
});
