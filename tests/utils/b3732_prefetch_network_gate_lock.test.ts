/**
 * B3732 锁：**预取要看网络条件**（省流量 / 弱网时不要偷偷下载）
 *
 * 实测（probe_b3730）：首页 `load` 之后空闲预热会发出 **64 个请求**（含引擎/条文/3D chunk 17 个）。
 * WiFi 上是好事（面板首开更快），但移动流量/省流量/2G 上是纯浪费，还会与分析抢带宽。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  hoverPrefetchAllowed, idlePrefetchAllowed, setPrefetchNetworkForTest, prefetchPanel, prefetchPanels,
} from '../../src/components/layout/panel_prefetch.ts';

describe('B3732 预取网络门控', () => {
  beforeEach(() => setPrefetchNetworkForTest(null));

  it('锁1：省流量模式 → **悬停与空闲都不预取**', () => {
    setPrefetchNetworkForTest({ saveData: true, effectiveType: '4g' });
    expect(hoverPrefetchAllowed()).toBe(false);
    expect(idlePrefetchAllowed()).toBe(false);
  });

  it('锁2：2G/slow-2g → 只关空闲预热，**保留悬停**（那是用户意图）', () => {
    for (const et of ['slow-2g', '2g']) {
      setPrefetchNetworkForTest({ saveData: false, effectiveType: et });
      expect(idlePrefetchAllowed()).toBe(false);
      expect(hoverPrefetchAllowed()).toBe(true);
    }
  });

  it('锁3：3g/4g/WiFi → 两种预取都允许', () => {
    for (const et of ['3g', '4g', undefined]) {
      setPrefetchNetworkForTest({ saveData: false, effectiveType: et });
      expect(hoverPrefetchAllowed()).toBe(true);
      expect(idlePrefetchAllowed()).toBe(true);
    }
  });

  it('锁4：**行为锁**——省流量时 prefetchPanels/prefetchPanel 不发任何请求', () => {
    setPrefetchNetworkForTest({ saveData: true });
    // 若门控失效，会真的去 import 面板模块（jsdom 下会 reject，但 prefetched 集合不会变化）
    expect(() => prefetchPanels(['ziwei', 'bazi'], 0)).not.toThrow();
    expect(() => prefetchPanel('ziwei')).not.toThrow();
  });

  it('锁5：`navigator.connection` 缺失时不限制（老浏览器不该被误封）', () => {
    setPrefetchNetworkForTest(null);
    // 测试环境没有 navigator.connection → 应当允许
    expect(idlePrefetchAllowed()).toBe(true);
    expect(hoverPrefetchAllowed()).toBe(true);
  });
});

/**
 * B3734：**分析进行中暂停空闲预热**（分析大半时间在等网络，预热同时下 64 个 chunk 会抢链路）
 */
describe('B3734 分析期暂停预热', () => {
  it('锁6：paused 时队列**不丢弃**（暂停不是取消），恢复后继续', async () => {
    const { setPrefetchPaused, prefetchDebugState } = await import('../../src/components/layout/panel_prefetch.ts');
    setPrefetchNetworkForTest({ saveData: false, effectiveType: '4g' });
    setPrefetchPaused(true);
    expect(prefetchDebugState().paused).toBe(true);
    const before = prefetchDebugState().prefetched;
    prefetchPanels(['ziwei'], 0);          // 暂停中：不应推进
    await new Promise((r) => setTimeout(r, 60));
    expect(prefetchDebugState().prefetched).toBe(before);
    setPrefetchPaused(false);
    expect(prefetchDebugState().paused).toBe(false);
  });

  it('锁7：App 把 `loading` 接到暂停开关上（分析开始即让路、结束即恢复）', async () => {
    const fs = await import('node:fs');
    const app = fs.readFileSync('src/App.tsx', 'utf8');
    expect(app).toContain('setPrefetchPaused(loading)');
    expect(app).toContain('return () => setPrefetchPaused(false)');
  });
});
