/**
 * B3637（**已于 B4024 迁移**）—— 反向地理编码预算与冷却（请求次数/超时语义）
 *
 * ⚠️ 本锁的历史意义：它建的时候测的是 `tileProxyRouter` 里的 `/api/geo/reverse`，
 * 而那个路由**永不命中**（`geoProxyRouter` 在 `server.ts` 更早注册）——
 * 也就是说 B3637 那批「无 key 不调 / 2.5s 预算 / 404 带 reason」的修复**从未在生产生效**。
 *
 * B4024 的处置：
 *   ① 删除 `tile_proxy.ts` 里的死端点；
 *   ② 把能力（无 key 不调 / 2.5s 预算 / 源级冷却 / skipped diagnostics）迁到**真处理者** `geo_proxy.ts`；
 *   ③ 新的行为锁写在 `tests/server/b4024b_geo_reverse_real_router_lock.test.ts`（对真 router 起 express 实测）。
 *
 * 本文件保留为**历史记录**（skip）：它断言的注入点已在死代码里删除。
 * 若要恢复，请改为对 `geoProxyRouter` 断言，而不是恢复 `tileProxyRouter` 的同名路由。
 */
import { describe, it } from 'vitest';

describe.skip('B3637（已迁移至 b4024b）反向地理编码预算与冷却', () => {
  it('历史锁：见 tests/server/b4024b_geo_reverse_real_router_lock.test.ts', () => {
    // 空置：能力断言已在 b4024b 覆盖
  });
});
