/**
 * B4257 —— 批命提示词的**邵子 FactSum** 是第三套自造公式
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   「FactSum = 生年序数（甲子1-癸亥60） + 生日序数（农历1-30/29） + 生时序数（子时1-亥时12）
 *     + 六亲数（父=年干太玄数、母=年支太玄数、妻=日干太玄数、子=日支太玄数）」
 *   「Step 1: 计算生年/生日/生时序数及六亲数，求和得 FactSum」
 *
 * 引擎（`shaozi_engine.ts`）：
 *   - **主路径** `factSum = calculateTianshuDishu(birthData).total`：四柱八字按「邵子数取法」取值
 *     （天干 戊1/乙癸2/庚3/辛4/壬甲6/丁7/丙8/己9；地支 子1亥6/寅3卯8/巳2午7/申4酉9/辰戌5/丑未10），
 *     **奇数之和=天数、偶数之和=地数**，total=天数+地数；
 *   - 旧法（`useLegacyFactSum`）才是 `calculateFactSum`：八个值**不分奇偶**直接求和。
 *
 * ⇒ 提示词是**第三套**（生年 60 序数 + 农历日 + 时辰序 + 六亲太玄数），与引擎两种口径都不同，
 * 邵子 ID / 条文全对不上，且不报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import {
  calculateTianshuDishu,
  calculateFactSum,
  getGanNumber,
  getZhiNumber,
} from '../../src/engine/shaozi/shaozi_engine.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const BIRTH = {
  yearGan: '庚', yearZhi: '午', monthGan: '壬', monthZhi: '午',
  dayGan: '甲', dayZhi: '子', hourGan: '庚', hourZhi: '午',
  birthHour: 12, birthMinute: 0, gender: 'male', birthYear: 1990,
} as never;

describe('B4257 批命提示词邵子 FactSum ↔ 引擎对拍', () => {
  it('① 行为侧：天数=奇数之和、地数=偶数之和、total=两者相加', () => {
    const t = calculateTianshuDishu(BIRTH);
    const vals = ['庚', '午', '壬', '午', '甲', '子', '庚', '午'].map((c, i) => (i % 2 === 0 ? getGanNumber(c) : getZhiNumber(c)));
    const odd = vals.filter((v) => v % 2 === 1).reduce((a, b) => a + b, 0);
    const even = vals.filter((v) => v % 2 === 0).reduce((a, b) => a + b, 0);
    expect(t.tianshu).toBe(odd);
    expect(t.dishu).toBe(even);
    expect(t.total).toBe(odd + even);
    expect(t.total).toBeGreaterThan(0);
  });

  it('② 行为侧：旧法 calculateFactSum = 八值不分奇偶求和（但主路径用的是 total）', () => {
    const legacy = calculateFactSum(BIRTH);
    const total = calculateTianshuDishu(BIRTH).total;
    expect(legacy).toBe(total); // 同一批数取法，只是"分不分奇偶"不改变总和
    // 注意：因此 FactSum 的**构成**是"数取法八值之和"，而不是"生年60序+农历日+时辰序+六亲数"
    expect(legacy).toBeGreaterThan(0);
  });

  it('③ 文本侧：旧的三段拼算式不许复活', () => {
    expect(SRC).not.toContain('FactSum = 生年序数（甲子1-癸亥60）');
    expect(SRC).not.toContain('计算生年/生日/生时序数及六亲数，求和得 FactSum');
  });

  it('④ 文本侧：正确口径必须在场（天数+地数 + 数取法 + 奇偶 + 旧法注明）', () => {
    expect(SRC).toContain('FactSum = **天数 + 地数**');
    expect(SRC).toContain('奇数之和 = 天数');
    expect(SRC).toContain('useLegacyFactSum');
    expect(SRC).toContain('戊1、乙2、癸2、庚3、辛4、壬6、甲6、丁7、丙8、己9');
  });

  it('⑤ 反证：旧公式的核心"六亲太玄数"与引擎数取法**不是同一批数**（太玄数 4–9 vs 数取法 1–10 且分组不同）', () => {
    // 太玄数：甲己9、乙庚8、丙辛7、丁壬6、戊癸5 —— 至少 庚=8、壬=6
    // 邵子数取法：庚=3、壬=6 ⇒ 庚 相差 5，说明混用会系统性偏移
    expect(getGanNumber('庚')).toBe(3);
    expect(getGanNumber('壬')).toBe(6);
    expect(getGanNumber('庚')).not.toBe(8); // 太玄数 庚=8
  });
});
