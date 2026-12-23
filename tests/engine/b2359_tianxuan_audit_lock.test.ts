/** B2359 锁：神峰通考天玄赋后段（@16560-17960）审计批——查重证实已装域 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2359 天玄赋后段审计', () => {
  it('制杀太过已装（bazi_lun_qisha zhiFuGuoShen）', () => {
    const s = readFileSync('src/engine/bazi/bazi_lun_qisha.ts', 'utf-8');
    expect(s).toContain('zhiFuGuoShen');
    expect(s).toContain('制之太过');
  });
  it('食神制杀太过已装（bazi_patterns）', () => {
    const s = readFileSync('src/engine/bazi/bazi_patterns.ts', 'utf-8');
    expect(s).toContain('食神制杀太过');
  });
  it('杀多生印/杀印相生域已装（B2357 bazi_shenfeng_fu ③判）', () => {
    const s = readFileSync('src/engine/bazi/bazi_shenfeng_fu.ts', 'utf-8');
    expect(s).toContain('身柔杀重印透');
  });
  it('本批诚实不装引语在语料（杀重身轻例）', () => {
    const t = readFileSync('docs/gj/txt/shenfeng_tongkao.txt', 'utf-8');
    expect(t.split('只作杀重身轻').length - 1).toBeGreaterThanOrEqual(1); // 语料出现 2 处，非唯一
    expect(t.split('土重水轻格').length - 1).toBe(1);
  });
  it('台账含 B2359 审计结论', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2359（九百一十四');
  });
});
