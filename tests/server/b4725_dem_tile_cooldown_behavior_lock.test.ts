/**
 * B4725 —— 瓦片冷却的**行为锁**（B4721 只有源码锁）：标记失败后进入冷却，重置后清空。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  markDemTileFailedForTest,
  isDemTileCoolingForTest,
  demTileFailCooldownState,
  resetDemTileFailCooldownForTest,
  demTileFailCooldownMs,
} from '../../server/routes/dem_proxy';

describe('B4725 瓦片冷却行为', () => {
  beforeEach(() => resetDemTileFailCooldownForTest());

  it('① 标记后进入冷却，状态里能看到条目与剩余秒数', () => {
    markDemTileFailedForTest('N23E110', 'readRasters 超时');
    expect(isDemTileCoolingForTest('N23E110')).toBe(true);
    const st = demTileFailCooldownState();
    expect(st.entries).toBe(1);
    expect(st.nextResumeSec).toBeGreaterThan(0);
    expect(st.nextResumeSec).toBeLessThanOrEqual(Math.ceil(demTileFailCooldownMs() / 1000));
  });

  it('② 未标记的瓦片不在冷却（不能连坐）', () => {
    markDemTileFailedForTest('N23E110');
    expect(isDemTileCoolingForTest('N23E111')).toBe(false);
  });

  it('③ 重置后清空（测试隔离）', () => {
    markDemTileFailedForTest('N23E110');
    resetDemTileFailCooldownForTest();
    expect(isDemTileCoolingForTest('N23E110')).toBe(false);
    expect(demTileFailCooldownState().entries).toBe(0);
  });
});
