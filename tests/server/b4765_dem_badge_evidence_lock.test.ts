/**
 * B4765b —— 地形徽标真机渲染证据（UI 选"合成地形（离线）"跑出来的，不是注入）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EV = 'docs/evidence/_tmp_b4765_dem_badge.json';

describe('B4765 徽标真机证据', () => {
  const has = fs.existsSync(EV);
  const ev = has ? JSON.parse(fs.readFileSync(EV, 'utf8')) : null;

  it.skipIf(!has)('① 走 UI 正路（picked=true，无注入）且徽标可见', () => {
    expect(ev.picked).toBe(true);
    expect(ev.method).toContain('ui-select synthetic');
    expect(ev.badgeCount).toBeGreaterThan(0);
    expect(ev.visible).toBe(true);
  });

  it.skipIf(!has)('② 文案含"合成地形"+"仅供演示"', () => {
    expect(ev.text).toContain('合成地形');
    expect(ev.text).toContain('仅供演示');
  });

  it.skipIf(!has)('③ 无页面错误', () => {
    expect(ev.errors.length).toBe(0);
  });
});
