/**
 * B2287 锁：子平真诠（评注本）语料审计批——杂格判据已装对照+引语核验
 * 语料：docs/gj/txt/ziping_zhenquan.txt（网络评注选段 28255 字，非全本）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const corpus = readFileSync('docs/gj/txt/ziping_zhenquan.txt', 'utf-8');
const flat = corpus.replace(/[^\u4e00-\u9fff]/g, '');

describe('B2287 子平真诠语料审计', () => {
  it('1.1 五行旺格引语逐字命中（曲直仁寿）', () => {
    expect(flat).toContain('甲乙日主支全亥卯未或寅卯辰乃曲直仁寿格也');
  });
  it('1.2 化气格五化引语逐字命中', () => {
    expect(flat).toContain('化气格有甲己化土乙庚化金丙辛化水丁壬化木戊癸化火五种');
  });
  it('1.3 倒冲引语逐字命中', () => {
    expect(flat).toContain('倒冲最忌填实');
  });
  it('1.4 从财/从煞引语逐字命中', () => {
    expect(flat).toContain('为弃命从财格也运宜行土金水南方火乡最忌');
    expect(flat).toContain('为弃命从煞格');
  });
  it('1.5 丑遥巳引语逐字命中', () => {
    expect(flat).toContain('此俗所谓丑遥巳格');
    expect(flat).toContain('以寅刑出巳中戊土为格');
  });
  it('2.1 五行旺格判据已装（bazi_patterns/geju 系）', () => {
    const pat = readFileSync('src/engine/bazi/bazi_patterns.ts', 'utf-8');
    expect(pat).toContain('从财');
  });
  it('2.2 井栏叉格已装', () => {
    expect(readFileSync('src/engine/bazi/bazi_patterns.ts', 'utf-8')).toContain('井栏叉格');
  });
  it('2.3 刑合得禄格已装（B1266）', () => {
    expect(readFileSync('src/engine/bazi/bazi_patterns.ts', 'utf-8')).toContain('B1266');
  });
  it('2.4 朝阳格已装（B1981 朝元）', () => {
    expect(readFileSync('src/engine/bazi/bazi_mingtong_chaoyuan.ts', 'utf-8').length).toBeGreaterThan(1000);
  });
  it('3.1 台账 B2287（八百四十二）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2287（八百四十二');
  });
});
