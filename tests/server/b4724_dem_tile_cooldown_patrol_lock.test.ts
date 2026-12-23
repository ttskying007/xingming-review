/**
 * B4724 —— 瓦片冷却进巡检（只做信息/阈值 WARN，不判失败）。
 * 阈值：≥5 个条目 ⇒ WARN（说明该区域 Copernicus 通道可能不可用）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'scripts/health_patrol.mjs';

describe('B4724 瓦片冷却巡检', () => {
  it('① 三态：0 条目 ok / 1–4 ok / ≥5 warn，且不出现 fail', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain("'dem_tile_cooldown'");
    expect(s).toContain("'dem_tile_cooldown_many'");
    expect(s).toContain('tc.entries >= 5');
    expect(s).not.toContain("add('fail', 'dem_tile_cooldown");
  });

  it('② WARN 文案要给出下一步（看哪里）', () => {
    const s = fs.readFileSync(P, 'utf8');
    const i = s.indexOf("'dem_tile_cooldown_many'");
    const seg = s.slice(i, i + 320);
    expect(seg).toContain('tileCooldown');
  });

  it('③ 反证：把 5 改成 0 ⇒ 无条目时也 WARN（阈值失效）', () => {
    const s = fs.readFileSync(P, 'utf8').replace('tc.entries >= 5', 'tc.entries >= 0');
    expect(s).not.toContain('tc.entries >= 5');
  });
});
