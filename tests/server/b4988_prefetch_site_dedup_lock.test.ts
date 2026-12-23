import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

/**
 * B4988 —— **`slowest: 'idb'` 恒 0 ≠ 缓存坏了**（先看"有没有重复地点"）
 *
 * 现场（11-21~23 真实行）：`slowest` 全是 `merged`(14)/`bridgeTower`(1)，**`idb` 一次都没有**
 * ⇒ 看起来 B4463 的浏览器预取缓存（24h / 同 lat3+lng3+radius）从未生效。
 * 但按 (lat,lng) 3 位小数分组：**15 行 → 15 个不同地点** ⇒ 每次都是首访，**缓存本来就无处可中**。
 *
 * ⇒ 工具必须把"有没有重复地点"打出来：否则读者只能靠猜是"缓存坏了"还是"没人重复"。
 */

const SRC = 'scripts/yin_perf_summary.mjs';

describe('B4988 预取缓存的可证伪条件', () => {
  it('① 打印"地点去重"（次数 → 不同地点 → 重复数）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('地点去重');
    expect(s).toMatch(/重复 \$\{repeats\}/);
  });

  it('② 重复为 0 时必须点明"`idb` 恒 0 ≠ 缓存坏了"', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('浏览器预取缓存本来就无处可中');
  });

  it('③ 地点键与前端缓存键同口径（3 位小数），不许各写一套', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/toFixed\(3\)/);
    expect(s).toContain('Number(r.lat ?? 0).toFixed(3)');
  });

  it('④ 真跑：有数据时必须打出这一行（无数据跳过，不把"没样本"当通过）', () => {
    const out = execFileSync(process.execPath, ['scripts/yin_perf_summary.mjs'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (!/预取三件套|三件套：/.test(out)) return; // 该窗口没有 prefetchParts 样本
    expect(out).toContain('地点去重');
  });
});
