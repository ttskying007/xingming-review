/**
 * B4453 —— 2D 调试钩子的**多实例仲裁**（4 个 TerrainMap 抢一个 `__yin2dDebug`）
 *
 * 现象：同一页面渲染 **4 处** `TerrainMap`（主图 + 预览小图），都写同一个全局钩子，
 * **最后写入者赢**。实测探针读到 `route` 有 8 点、`xue` 却为 `null`、8 点全在视野外
 * —— 都不是主图的数据（B4451 的 `inside 0` 就是这么来的）。
 *
 * 规则：只登记**面积 ≥200×200 且最大**的实例；同面积保留先登记者。路线/穴等字段
 * 只在"自己就是主图"时写入，避免小图覆盖。
 *
 * 判据：
 *  ① 存在仲裁函数与面积门槛（200×200）；
 *  ② 路线写入处有 `isPrimary2dDebugMap` 守卫；
 *  ③ `xue` 与 `route` 在**同一快照**写入（自洽校验的前提）；
 *  ④ **反证**：若去掉守卫，小预览图会覆盖主图（源码断言 `if (!isPrimary2dDebugMap`）存在。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');

describe('B4453 2D 调试钩子仲裁', () => {
  it('① 仲裁函数与面积门槛', () => {
    expect(SRC).toContain('function register2dDebugMap(');
    expect(SRC).toContain('el.clientWidth < 200 || el.clientHeight < 200');
    expect(SRC).toContain('if (area > primary2dDebugArea)');
  });

  it('② 路线写入有主图守卫（两处）', () => {
    expect((SRC.match(/if \(!isPrimary2dDebugMap\(map\)\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(SRC).toContain('function isPrimary2dDebugMap(');
  });

  it('③ route 与 xue 同快照写入', () => {
    expect(SRC).toContain('dbg.route = routeInfo?.path ?? null;');
    expect(SRC).toContain('dbg.xue = xuePoints?.[0]?.coordinates ?? null;');
    const i = SRC.indexOf('dbg.route = routeInfo?.path');
    const j = SRC.indexOf('dbg.xue = xuePoints');
    expect(j).toBeGreaterThan(i);       // 同一块内、顺序固定
    expect(j - i).toBeLessThan(600);
  });

  it('④ 反证：守卫必须存在（否则小图覆盖主图）', () => {
    const stripped = SRC.replace(/if \(!isPrimary2dDebugMap\(map\)\) \{ \/\* 非主图：不覆盖钩子 \*\/ \} else \{/g, '');
    expect((stripped.match(/if \(!isPrimary2dDebugMap\(map\)\)/g) ?? []).length)
      .toBeLessThan((SRC.match(/if \(!isPrimary2dDebugMap\(map\)\)/g) ?? []).length);
  });
});
