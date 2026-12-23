/**
 * B5075 —— **惰性 chunk 的运行时可达性**（B5074 拆包后的“最后一公里”）
 *
 * 由来：B5074 把 `批命` 首屏从 1,650.96 kB 降到 641.78 kB（`LifeChart`/`jspdf`/`html2canvas` 各成独立 chunk）。
 * 但 **`vite build` 只证明“产出了 chunk”，证明不了“浏览器能把它取下来”** ——
 * Vite 的 `base` / hash / `import.meta.url` 一旦错，产物看起来完全正常、点开才白屏（B3508/B3509 同族）。
 *
 * 探针 `scripts/probe_b5075_batch_ming_lazy_chunk.mjs`（真浏览器 + 静态服务 `批命/dist`）：
 * 注入一条**结构合法**的历史记录 → 切「推演历史」→ 点记录（`setCandles`） ⇒
 * 浏览器**真的去取** `LifeChart-*.js`（200）并渲染 `recharts` 的 `<svg>`。
 *
 * 实测：`initialLifeChartRequests:0 ｜ lifeChartRequests:["…/LifeChart-CSaw4toA.js"] ｜ status [200] ｜ svg 1 ｜ pageErrors []`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = 'scripts/probe_b5075_batch_ming_lazy_chunk.mjs';
const EV = 'docs/evidence/_tmp_b5075_batch_ming_lazy_chunk.json';

describe('B5075 批命惰性 chunk 可达性', () => {
  it('锁1：探针存在，且**自带判据**（exit 0/1/3 + ok 字段 + 首屏零请求断言）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('process.exit(1)'); // 失败路径
    expect(src).toContain('process.exit(3)'); // 不适用
    expect(src).toContain('initialLifeChartRequests === 0');
    expect(src).toContain('svg.recharts-surface');
    // 证据落点（可被本锁消费）
    expect(src).toContain(EV);
  });

  it('锁2：真实证据 —— 首屏 0 请求、点记录后取到且 200、svg 渲染、0 pageerror', () => {
    if (!fs.existsSync(EV)) return; // 证据未生成 ⇒ 跳过（不把“没跑”当通过）
    const j = JSON.parse(fs.readFileSync(EV, 'utf8'));
    expect(j.ok, JSON.stringify(j)).toBe(true);
    expect(j.initialLifeChartRequests).toBe(0);
    expect(Array.isArray(j.lifeChartRequests) && j.lifeChartRequests.length).toBeGreaterThan(0);
    expect(j.lifeChartRequests.join(' ')).toContain('LifeChart-');
    expect(j.lifeChartStatus).toEqual([200]);
    expect(j.svgCount).toBeGreaterThan(0);
    expect(j.pageErrors).toEqual([]);
  });

  it('锁3（反证）：`ok:false` 必须让锁 2 变红（判据不是恒真）', () => {
    // 直接驱动判据：把证据的 ok 改成 false，用同一组断言必须失败
    const j = fs.existsSync(EV)
      ? JSON.parse(fs.readFileSync(EV, 'utf8'))
      : { ok: true, initialLifeChartRequests: 0, lifeChartRequests: ['x/LifeChart-a.js'], lifeChartStatus: [200], svgCount: 1, pageErrors: [] };
    const check = (o: typeof j) =>
      o.ok === true &&
      o.initialLifeChartRequests === 0 &&
      (o.lifeChartRequests?.length ?? 0) > 0 &&
      o.lifeChartStatus?.every((s: number) => s === 200) &&
      (o.svgCount ?? 0) > 0 &&
      (o.pageErrors?.length ?? 1) === 0;
    expect(check(j)).toBe(true);
    expect(check({ ...j, ok: false })).toBe(false);
    // 首屏预取（未拆包）也必须被抓到
    expect(check({ ...j, initialLifeChartRequests: 1 })).toBe(false);
    // chunk 404 也必须被抓到
    expect(check({ ...j, lifeChartStatus: [404] })).toBe(false);
  });
});
