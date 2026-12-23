/**
 * B5086 —— 建除十二神：**支名无法解析时判「建」日（黑道凶日，−15 分）**
 *
 * 现场（2026-11-25 读 `date_selection/jianchu.ts`）：
 * ```ts
 * const jianIdx = BRANCHES.indexOf(jianBranchResolved);
 * const dayIdx  = BRANCHES.indexOf(dayBranch);
 * if (jianIdx === -1 || dayIdx === -1) return JIAN_CHU_12[0];   // ← {name:'建', grade:'黑'}
 * ```
 * `JIAN_CHU_12[0]` = `{ name: '建', grade: '黑' }` ⇒ “查不到”被落成**一个具体的黄黑结论**
 * （建日·黑道凶日，`score -= 15`）。与 B3956（`MONTH_JIAN[month] ?? '寅'` ⇒ 判「建」日）**同一条弧线，只是入口不同**：
 * B3956 修的是“月缺失”，本批修的是“支名解析不出”。
 *
 * 口径（B3921 / B3956 / B5085 同族）：**输入无法解析 ⇒ 不判定**，不拿“表里第一项”当结论。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';
import { getJianChuGod, JIAN_CHU_12 } from '../../src/engine/date_selection/jianchu.ts';

const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

describe('B5086 建除十二神：支名解析不出 ⇒ 不判定', () => {
  it('锁1：非法日支 / 非法月建 ⇒ **未判定**（不是「建」日·黑）', () => {
    for (const [m, day, jian] of [
      [1, 'X', '寅'],
      [1, '子', 'X'],
      [1, '', '寅'],
      [1, '子', ''],
    ] as [number, string, string][]) {
      const g = getJianChuGod(m, day, jian);
      expect(g.name, `day=${day} jian=${jian}`).toBe('未判定');
      expect(g.favorable).toEqual([]);
      expect(g.unfavorable).toEqual([]);
      expect(g.note).toMatch(/不作判定/);
    }
  });

  it('锁2：**反证 · 合法输入仍出真神**（不许把判据关掉）', () => {
    // 寅月（正月建寅）**寅日** ⇒ offset 0 ⇒ 「建」
    expect(getJianChuGod(1, '寅', '寅').name).toBe('建');
    // 寅月**卯日** ⇒ offset 1 ⇒ 「除」
    expect(getJianChuGod(1, '卯', '寅').name).toBe('除');
    // 寅月**子日** ⇒ offset (0-2+12)%12=10 ⇒ 「开」（旧探针实测如此）
    expect(getJianChuGod(1, '子', '寅').name).toBe('开');
  });

  it('锁3：**定义域完整** —— 12 支两两组合都能解析（null 支是防御，不是日常）', () => {
    let n = 0;
    for (const jian of BRANCHES) {
      for (const day of BRANCHES) {
        const g = getJianChuGod(1, day, jian);
        expect(g.name, `${jian}/${day}`).not.toBe('未判定');
        expect(JIAN_CHU_12.map((x) => x.name)).toContain(g.name);
        n += 1;
      }
    }
    expect(n).toBe(144);
    // 12 个神各出现 12 次（偏移均匀）
    const counts: Record<string, number> = {};
    for (const jian of BRANCHES) for (const day of BRANCHES) {
      const nm = getJianChuGod(1, day, jian).name;
      counts[nm] = (counts[nm] ?? 0) + 1;
    }
    expect(Object.values(counts).every((c) => c === 12)).toBe(true);
  });

  it('锁4（反证）：旧的 `return JIAN_CHU_12[0]` 兜底已消失（剥注释后）', () => {
    const code = stripComments(fs.readFileSync('src/engine/date_selection/jianchu.ts', 'utf8'));
    expect(code).not.toContain('return JIAN_CHU_12[0]');
    expect(code).toContain('建除十二神不作判定');
  });

  it('锁5：未判定**不产出“平日”结论**（连十二神之一都不是）', () => {
    const src = fs.readFileSync('src/engine/date_selection/jianchu.ts', 'utf8');
    // score() 里必须有专门的未判定分支，且该分支**只进 inauspicious**（不产出“平日”结论）
    const at = src.indexOf("god.name === '未判定'");
    expect(at).toBeGreaterThan(0);
    const end = src.indexOf('} else {', at);
    expect(end).toBeGreaterThan(at);
    const block = src.slice(at, end);
    expect(block).toContain('inauspicious.push');
    // 注意：`inauspicious.push` **包含** `auspicious.push` 子串 ⇒ 必须用词边界（lookbehind）
    expect(/(?<![a-z])auspicious\.push/.test(block)).toBe(false);
  });
});
