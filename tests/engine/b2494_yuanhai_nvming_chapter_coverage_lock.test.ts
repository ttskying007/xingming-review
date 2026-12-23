/** B2494 锁：渊海子平·女命章覆盖度审计（A 方向古籍语证，纯审计批）
 *
 * 渊海女命章诗诀/断语逐条三态：
 *   ①「财官印绶三般物旺夫」→ bazi_nvming_ge 规则1 实装 ✓
 *   ②「女命伤官福不真（无财无印守孤贫/堂前使唤）」→ 规则2 实装 ✓（yuetan 补充）
 *   ③「官带桃花福寿长/桃花带杀/劫比桃花」→ 规则3 桃花三态 ✓
 *   ④「带财带印福方坚」→ 规则2 反向口径并入 reason（语义互补闭环）✓
 *   ⑤「官杀被合，婢妾姊妹争权/招嫁不定」→ marriage_combos m021 夫星被合 ✓
 *     （B1640 L1608「有夫带合两读多」诚实登记不实装——口径未定不臆造）
 *   ⑥「飞天禄马井栏叉女命不佳」→ 格局层 bazi_patterns/飞财神实装 ✓
 *   ⑦「破了伤官损寿元」→ 寿元红线不实装（B1776 同口径）
 *   ⑧孤鸾煞/阴错阳差 → yuanhai_guanluan/yincuo_yangcha/shensha 全链 ✓
 * 本锁固化渊海女命章覆盖状态。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2494 渊海女命章覆盖锁', () => {
  it('锁1 女命歌 4 规则域实装在案（B1640 财官印/伤官孤贫/桃花三态+女命夫子域）', () => {
    const g = readFileSync('src/engine/bazi/bazi_nvming_ge.ts', 'utf-8');
    for (const k of ['财官印旺夫', '伤官孤贫', '桃花三态', 'genderScoped']) {
      expect(g).toContain(k);
    }
  });

  it('锁2 夫星被合 m021 在案（渊海「官杀被合」婚域对应实现）', () => {
    const m = readFileSync('src/engine/bazi/bazi_marriage_combos.ts', 'utf-8');
    expect(m).toContain('m021');
    expect(m).toContain('夫星被合');
    expect(m).toContain('officerStarCombined');
  });

  it('锁3 孤鸾煞/阴错阳差全链在案（渊海女命嫁娶凶日域）', () => {
    const gl = readFileSync('src/engine/bazi/bazi_yuanhai_guanluan.ts', 'utf-8');
    expect(gl).toContain('孤鸾');
    const yc = readFileSync('src/engine/bazi/bazi_yincuo_yangcha.ts', 'utf-8');
    expect(yc).toContain('阴错阳差');
  });
});
