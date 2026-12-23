/**
 * B2171 锁：神峰通考·格局段批一（5 判据·结构域·语料切换）
 * 语证：docs/gj/txt/shenfeng_tongkao.txt @58512~@69239 段；引语逐字。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessShenfengGe1 } from '../../src/engine/bazi/bazi_shenfeng_ge1.ts';

const mk = (gz: string[]) => gz.map((s) => ({ gan: s[0], zhi: s[1] }));
const ranks = (pil: string[][], dg: string) => assessShenfengGe1(mk(pil as any), dg).hits.map((h) => h.rank);
const S = 'docs/gj/txt/shenfeng_tongkao.txt';

describe('B2171 神峰通考格局段批一锁', () => {
  it('1.1 语证逐字（5 引语）', () => {
    const src = readFileSync(S, 'utf-8');
    expect(src.includes('阴土逢蛇鸡与牛，名为福德号貔貅。秀气火来侵克破，须教名利一时休')).toBe(true);
    expect(src.includes('癸巳癸酉月临风，名物迟延作事空。名利生成难有望，始知成败若匆匆')).toBe(true);
    expect(src.includes('辛巳鸡牛三位运，合作金局禄贵全。若遇丁火寅午戌，平生衣禄也熬煎')).toBe(true);
    expect(src.includes('阴木加临丑酉蛇，生居六月暗咨磋。为官得禄难长久，纵有文章不足夸')).toBe(true);
    expect(src.includes('富贵天干顺食奇，地支拱来少人知。两干不杂顺还贵，一气生成世上稀')).toBe(true);
  });
  it('1.2 台账 B2171（七百二十六）落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2171（七百二十六');
    expect(led).toContain('assessShenfengGe1');
    expect(led).toContain('shenfeng_tongkao');
  });
  it('1.3 正例 5', () => {
    expect(ranks([['己', '巳'], ['乙', '亥'], ['己', '丑'], ['辛', '未']], '己')).toEqual(['阴土福德']);
    expect(ranks([['癸', '巳'], ['丁', '巳'], ['癸', '酉'], ['壬', '子']], '癸')).toEqual(['阴水月临风']);
    expect(ranks([['辛', '丑'], ['己', '酉'], ['辛', '巳'], ['戊', '子']], '辛')).toEqual(['阴金合局禄贵全']);
    expect(ranks([['乙', '丑'], ['癸', '未'], ['乙', '酉'], ['壬', '午']], '乙')).toEqual(['阴木六月']);
    expect(ranks([['癸', '亥'], ['癸', '亥'], ['癸', '丑'], ['癸', '丑']], '癸')).toEqual(['一气生成']);
  });
  it('1.4 反例空命中+summary+短路', () => {
    expect(ranks([['庚', '午'], ['丙', '子'], ['甲', '寅'], ['壬', '戌']], '甲')).toEqual([]);
    expect(assessShenfengGe1(mk([['庚', '午'], ['丙', '子'], ['甲', '寅'], ['壬', '戌']] as any), '甲').summary).toBeNull();
    expect(assessShenfengGe1(mk([['甲', '子']] as any), '甲').summary).toBeNull();
  });
  it('1.5 接线 sfg1 存续', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessShenfengGe1 } from './bazi_shenfeng_ge1.ts'");
    expect(src).toContain('const sfg1 = assessShenfengGe1');
    expect(src).toContain('神峰通考·${sg1.rank}');
  });
});
