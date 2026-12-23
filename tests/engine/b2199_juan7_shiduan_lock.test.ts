/**
 * B2199 锁：命海卷七「子平诸格集解诗断」格诗四组
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJuan7Shiduan } from '../../src/engine/bazi/bazi_minghai_juan7_shiduan.ts';

describe('B2199 卷七格诗', () => {
  it('1.1 正官格：甲日酉月+卯冲', () => {
    const r = assessJuan7Shiduan({ dayGan: '甲', dayZhi: '卯', monthZhi: '酉', hourGZ: '丙寅', yearGan: '壬', monthGan: '癸', hourGan: '丙' });
    const g = r.find((n) => n.ge === '正官');
    expect(g?.detail).toContain('正官');
    expect(g?.detail).toContain('逢冲破');
  });
  it('1.2 杂气财官：戊日辰月透癸壬', () => {
    const r = assessJuan7Shiduan({ dayGan: '戊', dayZhi: '午', monthZhi: '辰', hourGZ: '壬戌', yearGan: '癸', monthGan: '丙', hourGan: '壬' });
    const g = r.find((n) => n.ge === '杂气财官');
    expect(g?.detail).toContain('杂气');
    expect(g?.detail).toContain('正财');
  });
  it('1.3 金神三时+魁罡四日双命中', () => {
    const r = assessJuan7Shiduan({ dayGan: '庚', dayZhi: '戌', monthZhi: '寅', hourGZ: '癸酉', yearGan: '甲', monthGan: '丙', hourGan: '癸' });
    expect(r.map((n) => n.ge)).toEqual(['金神', '魁罡']);
  });
  it('1.4 干净盘不命中', () => {
    expect(assessJuan7Shiduan({ dayGan: '甲', dayZhi: '辰', monthZhi: '寅', hourGZ: '庚午', yearGan: '丙', monthGan: '丙', hourGan: '庚' }).length).toBe(0);
  });
  it('1.5 魁罡四日全覆盖', () => {
    for (const dgz of ['庚戌', '庚辰', '壬辰', '壬戌']) {
      const r = assessJuan7Shiduan({ dayGan: dgz[0], dayZhi: dgz[1], monthZhi: '子', hourGZ: '甲子', yearGan: '甲', monthGan: '甲', hourGan: '甲' });
      expect(r.some((n) => n.ge === '魁罡')).toBe(true);
    }
  });
  it('1.6 注记级（不出评分字段）', () => {
    const r = assessJuan7Shiduan({ dayGan: '庚', dayZhi: '戌', monthZhi: '寅', hourGZ: '癸酉', yearGan: '甲', monthGan: '丙', hourGan: '癸' });
    expect(r.every((n) => !('score' in n) && !('severity' in n))).toBe(true);
  });
  it('2.1 接线+台账落账', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessJuan7Shiduan');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2199（七百五十四');
  });
});
