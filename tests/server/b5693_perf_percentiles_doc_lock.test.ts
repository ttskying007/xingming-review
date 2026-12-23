/**
 * B5693 —— 性能分位基线文档必须写清边界：n<30 ⇒ P95≈max、不是验收门槛；
 * 三阶段（分析/寻龙就绪/2D）都有 P50/P95/成功轮数。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

const DOC_PATH = 'docs/性能分位基线_20261222.md';
const PROBE = readFileSync('scripts/probe_b5693_surface_perf_percentiles.mjs', 'utf8');

describe('B5693 · 性能分位（可复跑基线）', () => {
  it('文档存在且含三阶段表 + 口径（不是验收门槛）', () => {
    expect(existsSync(DOC_PATH)).toBe(true);
    const d = readFileSync(DOC_PATH, 'utf8');
    expect(d).toContain('A 选名墓 → 报告');
    expect(d).toContain('B 点🐲寻龙');
    expect(d).toContain('C 点🗺️2D');
    expect(d).toContain('不是验收门槛');
    expect(d).toContain('不是验收门槛');
    expect(d).toMatch(/n=30（≥30 轮）nearest-rank P50\/P95/);
  });

  it('B5694：弱网档（CDP 4Mbps/150ms）也能出分位，且有独立文档', () => {
    expect(PROBE).toContain("PROBE_THROTTLE");
    expect(PROBE).toContain('emulateNetworkConditions');
    expect(PROBE).toContain('downloadThroughput');
    expect(existsSync('docs/性能分位基线_20261222_weak.md')).toBe(true);
    const w = readFileSync('docs/性能分位基线_20261222_weak.md', 'utf8');
    expect(w).toContain('弱网 4Mbps/150ms');
    expect(w).toContain('30/30');
  });

  it('探针用 nearest-rank 出 P50/P95（不编造统计）', () => {
    expect(PROBE).toContain('Math.ceil(p * s.length) - 1');
    expect(PROBE).toContain('p50: nearest(v, 0.5)');
    expect(PROBE).toContain('p95: nearest(v, 0.95)');
  });

  it('每轮新 context（冷存储）+ 未就绪判失败（不能被"半成品"当成功）', () => {
    expect(PROBE).toContain('await browser.newContext(');
    expect(PROBE).toContain('st.nonEmpty >= 20');
    expect(PROBE).toContain('if (n2 < 400) throw');
  });
});
