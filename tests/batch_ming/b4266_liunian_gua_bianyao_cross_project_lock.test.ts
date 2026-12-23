/**
 * B4266 —— 提示词的**流年卦/流年变爻**：与刚修好的"值年卦查表"自相矛盾，且变爻用了命主年龄
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   ① 「流年卦：(流年数 mod 8) + (流年月数 mod 8) = 流年上卦，(流年日数 mod 8) + (流时数 mod 8) = 流年下卦」
 *      —— 与同文件已修正的「值年卦＝方圆图查表」**互相矛盾**（同一术语两套算法）；
 *   ② 「流年卦变爻由 (流年数 + **命主年龄**) mod 6 决定」
 *
 * 引擎（`huangji_engine.ts`）：
 *   值年卦 = `FANGYUAN_60[(year−1984)%60]`；流年变爻 = `((yearInCycle60 − 1) % 6) + 1`
 *   = **((公历年 − 1984) mod 6) + 1**，与命主年龄无关。
 *   实测：1984→1（初爻）、1989→6（上爻）、1990→1、2024→5、2025→6。
 *
 * ⇒ 若按提示词的"年龄公式"，同一个 2025 年，不同命主会得到不同变爻 → 与 App 盘面必然不同，且不报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { calculateHuangji } from '../../src/engine/huangji/huangji_engine.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const rule = (y: number) => ((((y - 1984) % 6) + 6) % 6) + 1;

describe('B4266 批命提示词流年卦/流年变爻 ↔ 皇极引擎对拍', () => {
  it('① 行为侧：五个年份的变爻 = ((年−1984) mod 6)+1（且与命主生辰无关）', () => {
    const birthA = { year: 1990, month: 6, day: 15, hour: 12 } as never;
    const birthB = { year: 1975, month: 2, day: 3, hour: 23 } as never;
    for (const y of [1984, 1989, 1990, 2024, 2025]) {
      const a = calculateHuangji(birthA, y, 1);
      expect(a.bianYao, `${y} 年变爻`).toBe(rule(y));
      // 换一个命主，同一年变爻必须相同（证明"与命主年龄无关"）
      const b = calculateHuangji(birthB, y, 1);
      expect(b.bianYao, `${y} 年（换命主）变爻`).toBe(a.bianYao);
    }
  });

  it('② 行为侧：流年卦就是值年卦（2024 丰 / 2025 革），不随命主变化', () => {
    const birthA = { year: 1990, month: 6, day: 15, hour: 12 } as never;
    const birthB = { year: 1975, month: 2, day: 3, hour: 23 } as never;
    expect(calculateHuangji(birthA, 2024, 1).annualGua).toBe('丰');
    expect(calculateHuangji(birthB, 2024, 1).annualGua).toBe('丰');
    expect(calculateHuangji(birthA, 2025, 1).annualGua).toBe('革');
  });

  it('③ 文本侧：旧的两处写法不许复活', () => {
    expect(SRC).not.toContain('(流年数 mod 8) + (流年月数 mod 8)');
    expect(SRC).not.toContain('(流年数 + 命主年龄) mod 6');
  });

  it('④ 文本侧：正确口径必须在场（流年卦=值年卦 + 变爻公式 + 与命主年龄无关）', () => {
    expect(SRC).toContain('流年卦：**就是值年卦**');
    expect(SRC).toContain('((公历年 − 1984) mod 6) + 1');
    expect(SRC).toContain('与**命主年龄无关**');
  });

  it('⑤ 反证：旧"年龄公式"会让同一年不同命主得到不同变爻（引擎不会）', () => {
    const oldRule = (year: number, age: number) => ((year + age) % 6) || 6;
    // 同一 2025 年、两位命主年龄不同 ⇒ 旧公式给出不同变爻
    expect(oldRule(2025, 30)).not.toBe(oldRule(2025, 45));
    // 引擎侧同年恒为 6
    expect(rule(2025)).toBe(6);
  });
});
