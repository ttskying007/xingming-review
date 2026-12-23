/**
 * B4390 —— 高程降级文案的**组装点**必须可单测（B4389 的 `approx` 不能只停在服务端字段）
 *
 * 三层缺一层就等于没做（B4381/B4382 的老教训）：
 *   ① 服务端回 `approx:true / nearestDistanceM / staleAgeMs`（锁 b4389）
 *   ② 客户端把它变成 `metadata.warning`（**本锁**）
 *   ③ 面板「⚠ 高程降级说明」渲染 `metadata.warning`（`probe_b4382_dem_warning.mjs`）
 *
 * 为什么抽 `buildDemWarningList()`：`fetchFromOpenMeteo` 要跑几十个逐点批次（批间有延迟），
 * 测试里 8s 源超时就先到（直接合成地形）——**根本走不到组装那一行**。
 * 本批最初就是这么写的：测试跑 8.5s 拿到 `source:'synthetic'`，而文案一个字都没生成。
 */
import { describe, it, expect } from 'vitest';
import { buildDemWarningList } from '../../src/engine/fengshui/dem_client.ts';

const base = {
  validRate: 1,
  resolutionDegraded: false,
  degradationReason: null,
  staleServed: false,
  staleAgeMsMax: 0,
  approxServed: false,
  approxDistanceMax: 0,
};

describe('B4390 高程降级文案', () => {
  it('① approx ⇒ 「Nm 内最近缓存点近似」+ 分钟数，且**不**出现"高程来自…缓存"', () => {
    const w = buildDemWarningList({ ...base, approxServed: true, approxDistanceMax: 184, staleAgeMsMax: 42 * 60 * 1000 });
    expect(w).toHaveLength(1);
    expect(w[0]).toContain('184m');
    expect(w[0]).toContain('42 分钟前');
    expect(w[0]).toContain('近似');
    expect(w[0]).not.toContain('高程来自');
  });

  it('② 反证：普通 stale（无 approx）仍走原文案', () => {
    const w = buildDemWarningList({ ...base, staleServed: true, staleAgeMsMax: 30 * 60 * 1000 });
    expect(w[0]).toContain('高程来自 30 分钟前的缓存');
    expect(w[0]).not.toContain('最近缓存点近似');
  });

  it('③ 两者同时为真时**只输出近似**（近似是更弱的说辞，不能只说"旧缓存"）', () => {
    const w = buildDemWarningList({ ...base, approxServed: true, staleServed: true, approxDistanceMax: 90, staleAgeMsMax: 60_000 });
    expect(w).toHaveLength(1);
    expect(w[0]).toContain('最近缓存点近似');
  });

  it('④ 空输入 ⇒ 无文案（不许凭空造降级说明）', () => {
    expect(buildDemWarningList(base)).toEqual([]);
  });

  it('⑤ 比例不足与分辨率降级仍保留（未被打架掉）', () => {
    const w = buildDemWarningList({ ...base, validRate: 0.42, resolutionDegraded: true, degradationReason: '分辨率从30m扩大至227m' });
    expect(w.some((x) => x.includes('42.0%'))).toBe(true);
    expect(w.some((x) => x.includes('227m'))).toBe(true);
  });
});
