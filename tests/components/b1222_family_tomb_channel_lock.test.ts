/**
 * B1222 永久测试：家族墓录入通道（用户真值库）
 *
 * ①store 行为（真实 Zustand store + localStorage）：校验/入库/删除/持久化/hydrate；
 * ②YinToolbar 接线源码锁：家族墓分组 Select + 录入弹窗 + onTombSelect 对接。
 *
 * 红线：24 山记载成对校验；坐向记载至少其一；非法坐标/坐向拒收不静默。
 */
import { describe, it, expect, beforeEach } from 'vitest';

// node 环境 localStorage 桩（store 仅在 add/remove/hydrate 内访问）
const mem = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

import {
  useFamilyTombStore,
  normalizeShan,
  FAMILY_TOMBS_STORAGE_KEY,
} from '../../src/stores/familyTombStore.ts';

const SCENE = require('fs').readFileSync(
  'src/components/panels/yin/YinToolbar.tsx', 'utf-8',
);

function resetStore() {
  localStorage.removeItem(FAMILY_TOMBS_STORAGE_KEY);
  useFamilyTombStore.setState({ records: [] });
}

describe('B1222 家族墓录入 store', () => {
  beforeEach(resetStore);

  it('normalizeShan：24 山单字合法，非法/空 → null', () => {
    expect(normalizeShan('丁')).toBe('丁');
    expect(normalizeShan('艮')).toBe('艮');
    expect(normalizeShan('丁 ')).toBe('丁');
    expect(normalizeShan('X')).toBeNull();
    expect(normalizeShan('')).toBeNull();
    expect(normalizeShan(undefined)).toBeNull();
  });

  it('合法录入：24 山坐向成对 + 坐标入界 → 入库（坐向度数归一 0-360）', () => {
    const err = useFamilyTombStore.getState().add({
      name: '李氏祖茔',
      coord: [34.38, 109.27],
      zuoShan: '丁',
      xiangShan: '癸',
      facingDeg: 375, // 归一 → 15
    });
    expect(err).toBeNull();
    const recs = useFamilyTombStore.getState().records;
    expect(recs).toHaveLength(1);
    expect(recs[0].zuoShan).toBe('丁');
    expect(recs[0].facingDeg).toBe(15);
    expect(recs[0].id).toMatch(/^ft-/);
  });

  it('校验拒收：空墓名/非法坐标/半截坐向/无坐向记载', () => {
    const s = useFamilyTombStore.getState();
    expect(s.add({ name: '', coord: [34, 109] })).toContain('墓名');
    expect(s.add({ name: 'A', coord: [95, 109] })).toContain('纬度');
    expect(s.add({ name: 'A', coord: [34, 190] })).toContain('经度');
    expect(s.add({ name: 'A', coord: [34, 109], zuoShan: '丁', xiangShan: 'X' })).toContain('24 山');
    expect(s.add({ name: 'A', coord: [34, 109] })).toContain('坐向');
  });

  it('度数兜底：无 24 山但有合法度数可入库；非法度数拒收', () => {
    const s = useFamilyTombStore.getState();
    expect(s.add({ name: 'B', coord: [34, 109], facingDeg: 195 })).toBeNull();
    expect(s.add({ name: 'C', coord: [34, 109], facingDeg: NaN })).toContain('坐向度数');
  });

  it('持久化与删除：add/remove 同步 localStorage；hydrate 恢复', () => {
    const s = useFamilyTombStore.getState();
    s.add({ name: 'D', coord: [30, 120], facingDeg: 90 });
    expect(JSON.parse(localStorage.getItem(FAMILY_TOMBS_STORAGE_KEY)!)).toHaveLength(1);
    const id = useFamilyTombStore.getState().records[0].id;
    useFamilyTombStore.getState().remove(id);
    expect(useFamilyTombStore.getState().records).toHaveLength(0);
    expect(JSON.parse(localStorage.getItem(FAMILY_TOMBS_STORAGE_KEY)!)).toHaveLength(0);
    // hydrate：外部写入 → 恢复
    localStorage.setItem(FAMILY_TOMBS_STORAGE_KEY, JSON.stringify([
      { id: 'ft-x', name: 'E', coord: [31, 121], createdAt: '2026-09-27T00:00:00Z' },
    ]));
    useFamilyTombStore.getState().hydrate();
    expect(useFamilyTombStore.getState().records).toHaveLength(1);
    expect(useFamilyTombStore.getState().records[0].name).toBe('E');
  });
});

describe('B1222 工具栏接线源码锁', () => {
  it('YinToolbar：家族墓分组 Select + 录入弹窗 + onTombSelect 对接 + hydrate', () => {
    expect(SCENE).toContain("useFamilyTombStore");
    expect(SCENE).toContain('⛰ 家族墓');
    expect(SCENE).toContain('FamilyTombManageDialog');
    expect(SCENE).toContain("onTombSelect(`family_${rec.id}`, rec.coord)");
    expect(SCENE).toContain('hydrateFamilyTombs');
    expect(SCENE).toContain('＋录入家族墓');
    // 与历史名墓选择器并存（不替代 R7-1）
    expect(SCENE).toContain('🏛 历史名墓');
  });
});
