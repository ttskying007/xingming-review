/**
 * B4252 —— 批命提示词的**值年卦推导**与皇极引擎对拍
 *
 * 现场（`批命/prompts.ts` 的 PROMPT_LOGIC_DETAILED，运行时进 systemInstruction）：
 *   「按流年序数（甲子1-癸亥60），取流年序数÷8 余数为上卦（余数0=坤卦），
 *     **流年序数÷6 余数为下卦**（余数0=坎卦）」
 *
 * 三处问题：
 *   ① 引擎的**唯一主源是方圆图查表**（`FANGYUAN_60[(year-1984)%60]`，1984=鼎、2024=丰、2025=革），
 *      提示词却另立一套"取余公式" ⇒ AI 推出的值年卦与 App 不同；
 *   ② **下卦用 ÷6**：6 是爻数，八卦模数只能是 8 —— 范畴错误；
 *   ③ 公式里"上卦=序数÷8"也没定义八卦序号，模型只能自行发明。
 *
 * 本锁：行为侧用 `calculateHuangji(...).annualGua` 校验 6 个权威锚点；文本侧禁止旧公式复活。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { calculateHuangji, FANGYUAN_60 } from '../../src/engine/huangji/huangji_engine.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const BIRTH = { year: 1990, month: 6, day: 15, hour: 12 } as never;

function annualGuaOf(year: number): string {
  return String((calculateHuangji(BIRTH, year, 1) as { annualGua: string }).annualGua);
}

describe('B4252 批命提示词值年卦 ↔ 皇极引擎（方圆图）对拍', () => {
  it('① 行为侧：6 个权威锚点（1984鼎/2000小过/2010比/2020明夷/2024丰/2025革）', () => {
    const anchors: Array<[number, string]> = [[1984, '鼎'], [2000, '小过'], [2010, '比'], [2020, '明夷'], [2024, '丰'], [2025, '革']];
    for (const [y, gua] of anchors) expect(annualGuaOf(y), `${y} 年值年卦`).toBe(gua);
  });

  it('② 方圆表本身自洽：长度 60、首卦 鼎、跳过乾坤坎离四正卦', () => {
    expect(FANGYUAN_60.length).toBe(60);
    expect(FANGYUAN_60[0]).toBe('鼎');
    for (const zheng of ['乾', '坤', '坎', '离']) expect(FANGYUAN_60).not.toContain(zheng);
  });

  it('③ 文本侧：旧"÷6 取下卦"公式不许复活，且必须写明方圆图主源与锚点', () => {
    expect(SRC).not.toContain('流年序数÷6余数为下卦');
    expect(SRC).toContain('先天方圆图 60 卦序表');
    expect(SRC).toContain('2024=丰');
    expect(SRC).toContain('2025=革');
  });

  it('④ 文本侧：显式点出"下卦模数只能是 8，不是 6"（防再次混淆）', () => {
    expect(SRC).toContain('模数只能是 8，不是 6');
  });

  it('⑤ 反证：旧公式(÷8/÷6 取余)必然错 —— 2000 庚辰(#17) 与 2024 甲辰(#41) 余数完全相同(1,5) 但值年卦不同', () => {
    expect(17 % 8).toBe(41 % 8); // 上卦余数相同
    expect(17 % 6).toBe(41 % 6); // 下卦余数相同
    // 然而两年的值年卦必须不同 ⇒ 取余公式无法区分年份，不能作为推导方法
    expect(annualGuaOf(2000)).toBe('小过');
    expect(annualGuaOf(2024)).toBe('丰');
    expect(annualGuaOf(2000)).not.toBe(annualGuaOf(2024));
    // 而方圆图查表能区分：年偏移 16 vs 40
    expect(FANGYUAN_60[(2000 - 1984) % 60]).toBe('小过');
    expect(FANGYUAN_60[(2024 - 1984) % 60]).toBe('丰');
  });
});
