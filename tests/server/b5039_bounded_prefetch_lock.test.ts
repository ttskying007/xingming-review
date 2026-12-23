import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B5039 —— 有界预取的两条**结构性**约束（本轮探针连挖出两个真缺陷后固化）
 *
 * B5037 探针（人为把 overpass-proxy 延迟 10s）暴露：
 *   ① `prefetchMs = 60,179ms` ⇒ **B5035 的机制生产里压根没生效**：
 *      `viteEnvValue('VITE_YIN_PREFETCH_TIMEOUT_MS')` 是动态 key，而本文件被拆进
 *      **懒加载 chunk** `FengshuiYinPanel-*.js` ⇒ Vite 只把变量内联进静态用到它的 chunk
 *      （实测只有 `index-*.js` 有 `"6000"`）⇒ 面板读到空串 ⇒ 上限恒 0。
 *   ② 修好后仍 `12,085ms` = 合并查询 6s + 回退三件套 6s ⇒ **"每段有界"不等于"整段有界"**。
 */

const SRC = 'src/components/panels/yin/useYinAnalysis.ts';

describe('B5039 有界预取的结构约束', () => {
  const s = fs.readFileSync(SRC, 'utf8');

  it('① env 必须是**字面量成员访问**（动态 key 在懒加载 chunk 读不到）', () => {
    expect(s).toContain('import.meta.env?.VITE_YIN_PREFETCH_TIMEOUT_MS');
    expect(s).not.toContain("viteEnvValue('VITE_YIN_PREFETCH_TIMEOUT_MS')");
  });

  it('② 整段有界：有 deadline + remaining，回退三件套用剩余预算', () => {
    expect(s).toContain('prefetchDeadline');
    expect(s).toContain('prefetchRemaining()');
    expect(s).toContain('const tripleCapMs = prefetchTimeoutMs > 0 ? prefetchRemaining() : 0;');
    expect(s).toContain('capByTimeout(fetchOSMWaterBodies(selectedPoint[0], selectedPoint[1], radius), tripleCapMs)');
  });

  it('③ 预算耗尽 ⇒ 不再等（三件套直接留 null，标 slowest:"timeout"）', () => {
    expect(s).toContain("slowest: 'timeout'");
    expect(s).toContain('tripleCapMs <= 0');
  });

  it('④ 默认关闭仍成立：`0` ⇒ capByTimeout 原样返回（纯函数锁 b5035 已覆盖）', () => {
    expect(s).toContain('resolvePrefetchTimeoutMs');
    const lib = fs.readFileSync('src/engine/fengshui/yin/prefetch_timeout.ts', 'utf8');
    expect(lib).toContain('if (!(ms > 0)) return p;');
  });

  it('⑤ 探针存在且退出码语义正确（0/1/3）', () => {
    const p = fs.readFileSync('scripts/probe_b5037_bounded_prefetch.mjs', 'utf8');
    expect(p).toContain("clientTimings.prefetchMs");
    expect(p).toContain('osmFailedParts');
    expect(p).toContain('process.exit(3)');
    expect(p).toContain("process.exit(out.ok ? 0 : 1)");
  });
});
