/**
 * B4250 —— 批命提示词的「大限宫计算规则」与引擎对拍
 *
 * 现场（`批命/prompts.ts` 的 PROMPT_ROLE，运行时进 systemInstruction）：
 *   「起运年龄按**子平起运数**为准…兜底默认命宫为第一大限（**1-10岁**）…大限宫 = 命宫 + 起运年龄（**顺排**）」
 *
 * 引擎（`ziwei_engine.ts` 步骤11，据《全书》卷二安大限诀）：
 *   起运 = **五行局数**（水二2/木三3/金四4/土五5/火六6）；首限 = 局数 ~ 局数+9（木三局 = 3–12 岁）；
 *   方向 = **阳男阴女顺行、阴男阳女逆行**（「从命前一宫起顺行…从命后一宫起逆行」）。
 *
 * ⇒ 提示词三处都反：起运来源（子平 vs 五行局）、首限年龄（1-10 vs 局数起）、方向（一律顺 vs 阳男阴女顺/阴男阳女逆）。
 * 后果：AI 讲的大限年龄与宫位与 App 盘面**整体错位**（12 限全镜像或差 1–5 岁），不报错。
 *
 * 本锁：文本侧（错写法不许复活）+ **行为侧**（引擎实算：首限年龄=局数、顺逆随「年干阴阳×性别」）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');

function chart(yearGan: string, yearZhi: string, gender: 'male' | 'female') {
  return calculateZiweiChart({
    lunarYear: 1990, lunarMonth: 1, lunarDay: 15, hour: 0,
    yearGan, yearZhi, gender,
  });
}

describe('B4250 批命提示词大限规则 ↔ 引擎对拍', () => {
  it('① 错写法不许复活：子平起运数 / 1-10岁兜底 / 大限宫=命宫+起运年龄（顺排）', () => {
    expect(SRC).not.toContain('起运年龄按子平起运数为准');
    expect(SRC).not.toContain('默认命宫为第一大限（1-10岁）');
    expect(SRC).not.toContain('大限宫 = 命宫 + 起运年龄（顺排）');
  });

  it('② 正确规则必须在场：五行局数起运 + 阳男阴女顺/阴男阳女逆', () => {
    expect(SRC).toContain('起运年龄＝**五行局数**');
    expect(SRC).toContain('阳男阴女从命前一宫起顺行，阴男阳女从命后一宫起逆行');
    expect(SRC).toContain('不得一律顺排');
  });

  it('③ 行为侧：首限起于「五行局数」，不是 1 岁', () => {
    const c = chart('庚', '午', 'male'); // 庚午年（阳）男 ⇒ 顺行
    expect(c.daxian.length).toBe(12);
    const first = c.daxian[0];
    expect(first.startAge).toBe(c.wuxingJu);       // 起运 = 局数
    expect(first.endAge).toBe(c.wuxingJu + 9);     // 首限 10 年
    expect(first.palace).toBe(c.mingGong);         // 第一大限在命宫
    // 反证：旧提示词的"1-10 岁"必然不等（局数 ≥2）
    expect(first.startAge).not.toBe(1);
  });

  it('④ 行为侧：阳男顺行（命→父母）、阳女逆行（命→兄弟）', () => {
    const male = chart('庚', '午', 'male');     // 年干庚=阳、男 ⇒ 顺
    const female = chart('庚', '午', 'female'); // 年干庚=阳、女 ⇒ 逆
    expect(male.daxian[1].palace).toBe((male.mingGong + 1) % 12);
    expect(female.daxian[1].palace).toBe((female.mingGong - 1 + 12) % 12);
    // 反证：两者第二限**不可能**同宫（旧"一律顺排"会让它们相等）
    expect(male.daxian[1].palace).not.toBe(female.daxian[1].palace);
  });

  it('⑤ 行为侧：阴男亦逆行（辛年）——方向由「年干阴阳×性别」共同决定', () => {
    const yinMale = chart('辛', '未', 'male');   // 辛=阴、男 ⇒ 逆
    expect(yinMale.daxian[1].palace).toBe((yinMale.mingGong - 1 + 12) % 12);
  });
});
