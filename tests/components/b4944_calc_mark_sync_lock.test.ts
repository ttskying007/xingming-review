import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4944 —— **`markCalcStart` 用异步 import ⇒ 与主流程竞态 ⇒ 取不到 ms**
 *
 * 现场（`logs:activity --include-probe --days 2`）：
 * ```
 * store-layout  n=5  p50 0ms  p90 0ms  max 1ms    ← 8 条 calc，3 条**没有 ms**
 * ```
 * 而 B4228 已经给三面板加了 `markCalcStart`/`takeCalcMs`。根因：
 * ```ts
 * void import('../../utils/calc_timer').then((m) => m.markCalcStart('store-layout'));  // ← 异步
 * // …同步跑分析…
 * const ms = takeCalcMs('store-layout');   // ← 此时 .then 可能还没执行
 * ```
 * ⇒ `takeCalcMs` 拿到 `undefined` ⇒ 打点省略 `ms`（B4228 的"缺 = 未测"语义让这事**看起来正常**）。
 *
 * 修：`calc_timer` **零依赖**（无 import），改**静态 import + 同步调用**。
 */

describe('B4944 markCalcStart 同步', () => {
  const FILES: Array<[string, string]> = [
    ['src/components/panels/FengshuiStoreLayoutPanel.tsx', 'store-layout'],
    ['src/components/panels/yin/useYinAnalysis.ts', 'yin'],
  ];

  it('① 两处都是**静态 import + 同步调用**', () => {
    for (const [f, eng] of FILES) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s, `${f} 缺静态 import`).toMatch(/import \{ markCalcStart \} from '[^']*calc_timer'/);
      expect(s, `${f} 缺同步调用`).toContain(`markCalcStart('${eng}');`);
    }
  });

  it('② **反证**：不再有 `void import(...).then(...markCalcStart...)`（竞态写法）', () => {
    for (const [f] of FILES) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s).not.toMatch(/void import\([^)]*calc_timer'\)\.then\(\(m\) => m\.markCalcStart/);
    }
  });

  it('③ `calc_timer` 真的**零依赖**（静态 import 不会拖入大包）', () => {
    const s = fs.readFileSync('src/utils/calc_timer.ts', 'utf8');
    expect(s).not.toMatch(/^import .* from/m);
  });

  it('④ **反证**：`takeCalcMs` 仍在结果回调里，且"缺 = 未测"语义不变', () => {
    const s = fs.readFileSync(FILES[0][0], 'utf8');
    expect(s).toContain("takeCalcMs('store-layout')");
    expect(s).toContain('ms === undefined ? {} : { ms }');
  });
});
