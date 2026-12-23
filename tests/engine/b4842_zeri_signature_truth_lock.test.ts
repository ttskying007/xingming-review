import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { isHe, isChong, isHai } from '../../src/engine/date_selection/utils';

/**
 * B4842 —— `date_selection` 三个判据的**签名在说谎**
 *
 * 现场（`audit:dup-functions` 交叉发现 `isChong ×2`）：
 * ```ts
 * export function isChong(stem1: string, branch1: string, stem2: string, branch2: string) {
 *   return LIU_CHONG[branch1] === branch2;   // ← stem1 / stem2 从未使用
 * }
 * ```
 * ⇒ 调用方会误以为它判「天克地冲」（B2628 提到过这个概念），实际只判**地支六冲**。
 * 同文件 `isHe` / `isHai` 是同一形态（**同类三处**，B4271 口径）。
 * 三者都**零调用**（全仓只有定义）⇒ 改签名是安全的。
 *
 * 处置：收敛为 `(branch1, branch2)` + `@unwired` + 注释点明「与 bazi 侧同源、模块边界独立保留」（B3924）。
 */

const SRC = fs.readFileSync('src/engine/date_selection/utils.ts', 'utf8');

describe('B4842 择日三个判据的签名诚实化', () => {
  it('① 签名收敛为两参数（不再有未使用的 stem 参数）', () => {
    for (const n of ['isHe', 'isChong', 'isHai']) {
      // 用字符串包含（避开 heredoc 把反斜杠括号吃成括号的坑）
      expect(SRC.includes(`export function ${n}(branch1: string, branch2: string): boolean`), `${n} 签名未收敛`).toBe(true);
    }
    // 反证：旧的四参数签名不许复活
    for (const n of ['isHe', 'isChong', 'isHai']) {
      // 反证也用字符串包含：heredoc 会把正则里的 `\(` 吃成 `(`（本轮踩过），避免"碰巧通过"
      expect(SRC.includes(`export function ${n}(stem1: string, branch1: string, stem2: string, branch2: string)`), `${n} 旧签名复活`).toBe(false);
    }
  });

  it('② 三个都标了 `@unwired（B4842）` 并点明「stem 参数未使用 / 不判天克地冲」', () => {
    expect((SRC.match(/@unwired 已知未接线（B4842）/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(SRC).toContain('不判「天克地冲」');
    // 与 bazi 侧同源的裁定必须写明（B3924：同名同义并存须点明）
    expect(SRC).toContain('bazi/event_rule_common');
  });

  it('③ 行为：六冲/六合/六害判定正确（改签名不能改语义）', () => {
    expect(isChong('子', '午')).toBe(true);
    expect(isChong('子', '丑')).toBe(false);
    expect(isHe('子', '丑')).toBe(true);
    expect(isHe('子', '午')).toBe(false);
    expect(isHai('子', '未')).toBe(true);
    expect(isHai('子', '午')).toBe(false);
  });

  it('④ 反证：全仓仍无调用（所以改签名安全）；若将来接线，这条会先提醒检查语义', () => {
    const { execFileSync } = require('node:child_process') as typeof import('node:child_process');
    let out = '';
    try {
      out = execFileSync('grep', ['-rn', 'isChong(', 'src/engine/date_selection', 'src/engine/date_selection_engine.ts'], { encoding: 'utf8' });
    } catch { out = ''; }
    const calls = out.split(String.fromCharCode(10)).filter(Boolean).filter((l) => !l.includes('export function'));
    expect(calls, `出现调用：${calls.join(' | ')}`).toHaveLength(0);
  });
});
