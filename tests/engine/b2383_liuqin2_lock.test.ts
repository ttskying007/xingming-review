/** B2383 锁：渊海六亲各节 6 判 */
import { describe, it, expect } from 'vitest';
import { assessYuanhaiLiuQin2 } from '../../src/engine/bazi/bazi_yuanhai_liuqin2.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const vs = (r: ReturnType<typeof assessYuanhaiLiuQin2>) => r.map((x) => x.verse);

describe('B2383 渊海六亲各节', () => {
  it('克兄伤弟：比劫支现+官杀透', () => {
    expect(vs(assessYuanhaiLiuQin2(m('庚午,丁卯,甲寅,己巳')))).toContain('克兄伤弟');
  });
  it('兄弟夺财：比劫干支计≥3', () => {
    expect(vs(assessYuanhaiLiuQin2(m('甲戌,乙亥,甲寅,乙丑')))).toContain('兄弟夺财');
  });
  it('比劫局伤妻：亥卯未全+财透', () => {
    expect(vs(assessYuanhaiLiuQin2(m('辛亥,己未,甲卯,丁卯')))).toContain('比劫局伤妻');
  });
  it('日坐财官：日支藏财/官', () => {
    expect(vs(assessYuanhaiLiuQin2(m('庚午,丁卯,甲戌,己巳')))).toContain('日坐财官');
  });
  it('时上伤官空亡：时柱透伤官', () => {
    expect(vs(assessYuanhaiLiuQin2(m('庚午,丁卯,甲戌,丁卯')))).toContain('时上伤官空亡');
  });
  it('官杀得地：官杀透+支藏根', () => {
    expect(vs(assessYuanhaiLiuQin2(m('庚午,丁卯,甲戌,庚午')))).toContain('官杀得地');
  });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['见庚则剋兄', '夺财不和', '亥卯未伤妻', '主妻多内助', '时上伤官及空亡', '言其有子']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessYuanhaiLiuQin2');
  });
  it('台账含 B2383 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2383（九百三十八');
  });
});
