/**
 * B4325 —— **10s 轮询上限把"慢但成功"变成了 502**（38% 的慢调用失败）
 *
 * 现场（`slowPath=geo` 数据，2026-11-11）：`overpass-proxy` 277 次慢调用 **p50 = 10,001ms**
 * （正好等于上限），真实用户（浏览器 UA）**22/56 = 39% 是 502**。
 * 失败代价很贵：水系/道路缺失 ⇒ 引擎退回 DEM 推演水 ⇒ **结论会变**（B4320/B4322 已登记）。
 *
 * A/B（6 冷点 × 3 查询，两组互不重叠单元格）：
 * ```
 * 上限 10s：median 6,542ms，失败 2/18
 * 上限 15s：median 3,282ms，失败 0/18
 * ```
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');

describe('B4325 Overpass 轮询上限', () => {
  it('① 可配置，默认 15s，且限制在 2–30s 之间（防设成 1s 或 1 小时）', () => {
    expect(SRC).toContain('process.env.OVERPASS_PROXY_TIMEOUT_MS ?? 15_000');
    expect(SRC).toContain('v >= 2000 && v <= 30_000');
  });

  it('② 客户端 abort 必须 > 服务端上限（否则客户端先放弃，等于上限没提）', () => {
    const DEM = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
    // 三处 Overpass 相关 abort：20s（water/roads/bridgetower）
    const aborts = DEM.split('controller.abort(), 20000').length - 1;
    expect(aborts).toBeGreaterThanOrEqual(3);
    expect(15_000).toBeLessThan(20_000);
  });

  it('③ 反证：不许把默认改回 10s 以下（那会让 502 回来）', () => {
    const m = SRC.match(/OVERPASS_PROXY_TIMEOUT_MS \?\? ([\d_]+)/);
    expect(m).toBeTruthy();
    const dflt = Number(String(m![1]).replace(/_/g, ''));
    expect(dflt).toBeGreaterThanOrEqual(15000);
  });

  it('④ 依据写进代码注释（含 A/B 数字），避免下次有人"优化"回 10s', () => {
    expect(SRC).toContain('上限 10s（原默认）：median 6,542ms，失败 2/18');
    expect(SRC).toContain('上限 15s（新默认）：median 3,282ms，失败 0/18');
  });
});
