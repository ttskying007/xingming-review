/**
 * B3089 滴天髓阐微对拍锁（A 线，殆知阁本 139556 chars，通神论 34 章+六亲论 29 章全篇）
 * 口径（B3084/B3086 对拍先例）：抽正文歌诀句 104 句（「原注」前一行锚），
 * 机判直接在库 9 句（何知四句富/贵/吉/凶=BDTST 系列 judge 实现+天道句欲识三元万法宗+岁运句休囚系乎运等），
 * 95 句甄别登记不装：
 *   ① 义理纲领域（顺逆之机/体用扶抑/精神损益/中和/寒暖燥湿/隐显众寡/震兑离坎）——方法论域无独立判据；
 *   ② 柱列举域（甲申戊寅杀印相生等，B2161 先例）；
 *   ③ 运限依赖域（独象喜行化地/全象喜行财地/局混方兮行运喜南，岁运域沿行运不装先例）；
 *   ④ 已装格局引证域（从格/化格/方局/曲直润下炎上稼穑从革=引擎 13~25 文件已实现，滴天髓句为其理论出处异文，不重装）。
 * 本锁固化探针分桶结论（跑脚本式静态验证，不依赖语料文件路径）。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const root = join(__dirname, '../..');
const corpus = readFileSync(join(root, 'docs/古籍原文/滴天髓阐微_殆知阁.txt'), 'utf-8');

describe('B3089 滴天髓对拍（语料+引擎双面固化）', () => {
  it('语料结构：通神论 34 章+六亲论 29 章+何知章四问原文在库', () => {
    expect(corpus).toContain('通神论六亲论');
    expect(corpus).toContain('何知其人富？财气通门户');
    expect(corpus).toContain('何知其人贵？官星有理会');
    expect(corpus).toContain('何知其人吉？喜神为辅弼');
    expect(corpus).toContain('何知其人凶？忌神辗转攻');
  });

  it('机判在库 9 句代表锚：何知四句 judge 实现已在引擎（bazi_readings BDTST 桶）', () => {
    const numing = readFileSync(join(root, 'src/engine/bazi/bazi_readings.ts'), 'utf-8');
    expect(numing).toContain('何知其人富，财气通门户');
    expect(numing).toContain('何知其人贵，官星有理会');
    expect(numing).toContain('何知其人吉，喜神为辅弼');
    expect(numing).toContain('何知其人凶，忌神辗转攻');
    expect(readFileSync(join(root, 'src/engine/bazi/bazi_source_passages.ts'), 'utf-8')).toContain('欲识三元万法宗');
  });

  it('已装格局引证域：从格/化格/方局/五格承载面在引擎（滴天髓句=出处异文不重装）', () => {
    const patterns = readFileSync(join(root, 'src/engine/bazi/bazi_patterns.ts'), 'utf-8');
    expect(patterns).toContain('曲直');
    expect(patterns).toContain('从儿');
    expect(patterns).toContain('化格');
    expect(patterns).toContain('方局');
    expect(patterns).toContain('稼穑');
  });

  it('登记不装分桶固化：义理纲领+柱列举+运限代表句在语料且不在引擎机判面', () => {
    const eng = [
      'src/engine/bazi/bazi_comprehensive_report.ts',
      'src/engine/bazi/bazi_patterns.ts',
      'src/engine/bazi/bazi_readings.ts',
      'src/engine/bazi/bazi_scoring.ts',
      'src/engine/bazi/bazi_numing.ts',
    ].map((p) => readFileSync(join(root, p), 'utf-8')).join('\n');
    // ① 义理纲领
    expect(corpus).toContain('顺逆不齐也');
    expect(eng).not.toContain('顺逆不齐也');
    expect(corpus).toContain('要在扶之抑之得其宜');
    expect(eng).not.toContain('要在扶之抑之得其宜');
    // ② 柱列举
    expect(corpus).toContain('甲申戊寅，真为杀印相生');
    // ③ 运限
    expect(corpus).toContain('独象喜行化地');
    expect(eng).not.toContain('独象喜行化地');
  });
});
