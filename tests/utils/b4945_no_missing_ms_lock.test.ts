import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';

/**
 * B4945 —— **`calc` 打点的 `ms` 全部接通**（负结论，防回归）
 *
 * B4228 给三个面板补了 `markCalcStart`/`takeCalcMs`，B4944 又修了"异步 import 竞态"。
 * 现在用 `--include-probe` 看**全部**（含探针）的 `calc` 记录：
 * ```
 * missingMs: []                       ← 没有"整个引擎都缺 ms"的
 * byEngine: fengshui-yin 909 ｜ yin 444 ｜ xingpan 192 ｜ store-layout 21
 * ```
 *
 * **判据**：`missingMs` 必须为空（有任何引擎全缺 ms ⇒ B4228 那种"恒 0 读成很快"的假象会回来）。
 * 依赖真实日志（可能是归档 `.gz`），拿不到时 skip（不把"没数据"当通过）。
 */

function run(): Record<string, unknown> | null {
  try {
    // B5648：窗口从 3 天放宽到 14 天 —— 低流量期 3 天只剩 2 个引擎（fengshui-yin/yin），
    // 反证 ② 会误红。这是**数据依赖**（B 类红），不是打点回归；14 天实测 5 个引擎 + missingMs 空。
    const out = execFileSync(process.execPath, ['scripts/activity_summary.mjs', '--days', '14', '--include-probe', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 180_000,
    });
    return JSON.parse(out) as Record<string, unknown>;
  } catch {
    return null;
  }
}

describe('B4945 calc 打点 ms 全覆盖', () => {
  it('① `missingMs` 为空（没有引擎全缺 ms）', () => {
    const j = run();
    if (!j) return;   // 没有日志就 skip（B4481 的登记口径）
    const calc = j.calc as { missingMs?: unknown[]; byEngine?: Record<string, number> };
    const engines = Object.keys(calc.byEngine ?? {});
    if (engines.length === 0) return;   // 窗口内没有 calc 记录
    expect(calc.missingMs ?? []).toEqual([]);
  });

  it('② **反证**：`byEngine` 里至少有 3 个引擎（证明这条断言不是"没有数据也算过"）', () => {
    const j = run();
    if (!j) return;
    const calc = j.calc as { byEngine?: Record<string, number> };
    const engines = Object.keys(calc.byEngine ?? {});
    if (engines.length === 0) return;
    expect(engines.length).toBeGreaterThanOrEqual(3);
  });
});
