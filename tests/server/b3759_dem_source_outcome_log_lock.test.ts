/**
 * B3759 — DEM 真实源全灭时**必须留下"谁失败、为什么"的一行**
 *
 * 实测：`fetchTerrainData(hd)` 8.2s 后直接返回合成地形，日志里**一条线索都没有**；
 * 而同一 bbox 单独 curl `/api/dem/copernicus` 是 200 + 真实高程。
 * 于是"阴宅全是合成地形"这件事只能靠猜（其实是上游 429 限流 + 超时）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('B3759 DEM 源结果留痕', () => {
  it('锁1（源码）：每个源的结果/耗时/原因被收集并打一行汇总', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'dem_client.ts'), 'utf8');
    expect(s).toContain('sourceOutcomes');
    expect(s).toContain('[DEM] 源结果:');
    // 四态齐全：ok / timeout / null / error
    expect(s).toContain("'ok' | 'timeout' | 'null' | 'error'");
  });

  it('锁2（行为）：全部源失败时该行确实被打印（用坏 bbox 逼出失败路径）', async () => {
    const mod = await import('../../src/engine/fengshui/dem_client.ts');
    const lines: string[] = [];
    const prevWarn = console.warn;
    console.warn = (...a: unknown[]) => { lines.push(a.map(String).join(' ')); };
    try {
      // 代理不可达（本地无该端口）→ 所有网络源必然失败 → 合成地形
      process.env.XMSY_SELF_BASE = 'http://127.0.0.1:9';
      const dem = await mod.fetchTerrainData([109.2691, 34.3723, 109.2879, 34.3911], {
        resolution: 30, gridSize: 'standard',
      } as never).catch(() => null);
      expect(dem === null || dem.metadata?.synthetic || dem.metadata?.source).toBeTruthy();
      const hit = lines.find((l) => l.includes('[DEM] 源结果:'));
      expect(hit, `未打印源结果行；实际日志：${lines.slice(0, 5).join(' / ')}`).toBeTruthy();
    } finally {
      console.warn = prevWarn;
      delete process.env.XMSY_SELF_BASE;
    }
  }, 180000);
});
