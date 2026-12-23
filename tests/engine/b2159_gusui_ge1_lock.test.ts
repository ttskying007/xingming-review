/**
 * B2159 锁：三命通会·明津先生骨髓歌批一（4 判据·十神结构域）
 * 语证：@460438 起；引语逐字含异体（刼/頺）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessGusuiGe1 } from '../../src/engine/bazi/bazi_gusui_ge1.ts';

const mk = (gz: string[]) => gz.map((s) => ({ gan: s[0], zhi: s[1] }));
const ranks = (pil: string[][], dg: string) => assessGusuiGe1(mk(pil as any), dg).hits.map((h) => h.rank);
const S = 'docs/gj/txt/sanming_tonghui.txt';

describe('B2159 骨髓歌批一锁', () => {
  it('1.1 语证逐字（4 引语含异体）', () => {
    const src = readFileSync(S, 'utf-8');
    expect(src.includes('自专偏正皆为福兄弟同分是祸媒')).toBe(true);
    expect(src.includes('若是逢财来害印悬梁落水恶中亡')).toBe(true);
    expect(src.includes('印不逢财人不死')).toBe(true);
    expect(src.includes('官不受伤财不刼夀山髙耸岂能頺')).toBe(true);
  });
  it('1.2 台账 B2159（七百一十四）落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2159（七百一十四');
    expect(led).toContain('assessGusuiGe1');
    expect(led).toContain('骨髓歌批一');
  });
  it('1.3 正例 4', () => {
    expect(ranks([['戊', '辰'], ['己', '巳'], ['甲', '午'], ['庚', '午']], '甲')).toEqual(['偏正财混']);
    expect(ranks([['戊', '午'], ['壬', '寅'], ['甲', '子'], ['庚', '午']], '甲')).toEqual(['财来害印']);
    expect(ranks([['壬', '申'], ['癸', '卯'], ['甲', '子'], ['甲', '戌']], '甲')).toEqual(['印不逢财']);
    expect(ranks([['戊', '辰'], ['辛', '未'], ['甲', '午'], ['辛', '未']], '甲')).toEqual(['官财保全']);
  });
  it('1.4 反例空命中+summary+短路', () => {
    expect(ranks([['丙', '寅'], ['丁', '卯'], ['甲', '午'], ['丙', '子']], '甲')).toEqual([]);
    expect(assessGusuiGe1(mk([['丙', '寅'], ['丁', '卯'], ['甲', '午'], ['丙', '子']] as any), '甲').summary).toBeNull();
    expect(assessGusuiGe1(mk([['甲', '子']] as any), '甲').summary).toBeNull();
  });
  it('1.5 接线 mgg1 存续', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessGusuiGe1 } from './bazi_gusui_ge1.ts'");
    expect(src).toContain('const mgg1 = assessGusuiGe1');
    expect(src).toContain('骨髄歌·${gg1.rank}');
  });
});
