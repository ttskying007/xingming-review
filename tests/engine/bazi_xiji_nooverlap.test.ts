/**
 * B215 永久测试：喜忌集合层不重叠 + 伤官佩印实装
 *
 * 权威基准：
 *  - 喜忌不两立：《三命通会》五行集合层一元素不得同列喜忌两册（重叠导致大运 ym 层双侧计数）
 *  - 伤官佩印：《千里命稿》应运篇蒋例（丁亥 庚戌 己巳 庚午）「庚金伤官，既得九秋余气，
 *    矧复双透干头，妙有火印制伤……以伤官佩印为用。运喜逢印，不必再见伤食」——
 *    伤官格+身强+印透干时印由忌反转入喜、食伤让位于忌
 *  - 实例校准（重叠修复）：马例（乙酉丁亥己丑甲子）调候火∈xi 曾被维3盲推入忌；
 *    王例（己亥癸酉甲辰丙寅）比劫木∈xi 曾被盲推入忌；宋例（甲午乙亥庚申己卯）帮身金同理
 *
 * 诚实注记：蒋例本命为偏印格（月令戌中丁火不透、戌藏辛金伤官不透），韦「伤官佩印」
 * 判词基于干头双庚伤官透出口径 vs 引擎格局主源月令口径——本命集合层不触发，
 * 运层已由 B207 gejuCtx.shangGuanTou 通道覆盖（蒋例运级 4/5）。实装为机制可用+单元锁定。
 */
import { describe, it, expect } from 'vitest';
import { getXiJiElements } from '../../src/engine/bazi/bazi_scoring';
import { compileFullReport } from '../../src/engine/processor';

describe('B215 喜忌集合层不重叠（三命通会喜忌不两立）', () => {
  it('单元：伤官佩印——伤官格+身强+印透干→印入喜、食伤入忌、比劫仍忌', () => {
    // 庚金日主（金），ws=65 身强，正印透干（土），伤官格
    const r = getXiJiElements('金', 65, '庚', '戌', { '正印': 10, '伤官': 20 }, '伤官格');
    expect(r.xi).toContain('土');       // 印反喜（火印制伤→土印制伤，机制同）
    expect(r.xi).not.toContain('金');   // 比劫仍忌
    expect(r.ji).toContain('金');
    expect(r.ji).toContain('水');       // 「不必再见伤食」——食伤让位于忌
    expect(r.ji).not.toContain('土');   // 印不得同列忌
    // xi∩ji = ∅
    for (const e of r.xi) expect(r.ji).not.toContain(e);
  });

  it('单元：身强无佩印——常规身强喜忌不变（官杀/财/食伤喜，比劫/印忌）', () => {
    const r = getXiJiElements('金', 65, '庚', '戌', { '伤官': 20 }, '伤官格'); // 印不透→不触发
    expect(r.xi).toContain('水');       // 食伤仍喜
    expect(r.xi).not.toContain('土');   // 印未反喜
    expect(r.ji).toContain('土');       // 印仍忌
  });

  it('单元：维3补位不盲推——调候/十神已收喜的五行不得再入忌（马例火/王例木校准）', () => {
    // 模拟：喜已含「火」（调候），维3 补位时 self=火 不得盲推入忌 → fallback 官杀
    const r = getXiJiElements('火', 50, '丁', '亥', { '食神': 20 }); // 中和
    for (const e of r.xi) expect(r.ji).not.toContain(e);
    for (const e of r.ji) expect(r.xi).not.toContain(e);
  });

  it('集成：马例（乙酉丁亥己丑甲子）xi∩ji=∅ 且调候火∈xi 不在忌', { timeout: 900000 }, async () => {
    const rep = await compileFullReport('1885-11-30T00:00', 121.47, 31.23, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const s: any = (rep as any).baziScoring;
    expect(s.geJuName).toBe('正官格');
    for (const e of s.xiElements) expect(s.jiElements).not.toContain(e);
    for (const e of s.jiElements) expect(s.xiElements).not.toContain(e);
    expect(s.xiElements).toContain('火');   // 调候丁火煦融
    expect(s.jiElements).not.toContain('火');
  });
});
