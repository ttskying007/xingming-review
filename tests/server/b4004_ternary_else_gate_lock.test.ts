/**
 * B4004 — 「三元链 else 分支兜底」闸门（既有审计的**盲区**）
 *
 * 盲区由来（B3957/B4003）：`grep "?? '土'"` 抓不到下面这种写法 —— 它不是查表兜底，而是**判断链的默认分支**：
 * ```ts
 * const el = s.includes('金') ? '金' : s.includes('木') ? '木' : '土';   // ← 末尾 '土' 同样是“缺特征落成具体值”
 * ```
 * 实例：B3864（点穴坐向 +5）、B4003（纳音三元链 ⇒ 「会三元」误判）、本轮 5 处三合局/季节链。
 *
 * 判据（实测校准过三次，与台账一致）：
 *   1. 行内含 `.includes(` 且**剥掉 `?.` 与 `??` 后**仍有 ≥2 个 `?`（否则把可选链/空值合并误判成三元链）；
 *   2. 行尾是 `: "具体值"`；
 *   3. 该值不是空串、不是诚实哨兵（未判定/未收录…）、不是合法枚举档（白名单 `neutral`）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SCRIPT = 'scripts/audit_ternary_else_fallbacks.mjs';
const SRC = fs.readFileSync(SCRIPT, 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

function run(env: Record<string, string> = {}): number {
  try {
    execFileSync(process.execPath, [SCRIPT, '--gate'], {
      stdio: 'ignore',
      env: { ...process.env, TERNARY_EVIDENCE_FILE: 'tests/fixtures/_audit_b4004/ternary.json', ...env },
    });
    return 0;
  } catch (e) {
    return (e as { status?: number }).status ?? 1;
  }
}

describe('B4004 三元链 else 兜底闸门', () => {
  it('锁1：当前基线通过（0 处）', () => {
    fs.mkdirSync('tests/fixtures/_audit_b4004', { recursive: true });
    expect(run()).toBe(0);
    const ev = JSON.parse(fs.readFileSync('tests/fixtures/_audit_b4004/ternary.json', 'utf8'));
    expect(ev.total).toBe(0);
    expect(ev.hits).toEqual([]);
  });

  it('锁2（反证）：基线压到 -1 ⇒ exit 1（闸门真会红）', () => {
    expect(run({ TERNARY_ELSE_BASELINE: '-1' })).toBe(1);
  });

  it('锁3：判据能区分「可选链/空值合并」与「三元链」（防误报把闸门变成噪音）', () => {
    // 剥 `?.` 与 `??` 的实现必须在位
    expect(SRC).toContain("code.split('?.').join('').split('??').join('')");
    // 合法枚举档白名单在位
    expect(SRC).toContain('ENUM_TAIL_OK');
    expect(SRC).toContain("'neutral'");
    // 诚实哨兵不报
    expect(SRC).toContain('SENTINELS');
  });

  it('锁4：有 npm 入口（“找得到闸门”，B3892 口径）', () => {
    expect(PKG.scripts['audit:ternary-else']).toContain('audit_ternary_else_fallbacks.mjs');
  });
});
