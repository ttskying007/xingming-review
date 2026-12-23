/**
 * B3650 锁：地名拿不到时，用**本地城市点**给一个零依赖的定位提示
 *
 * 由来：`/api/geo/reverse` 依赖高德 key，而 `public/geo_keys.json` 缺失 → 地名恒空，
 * 用户选点后看不到"这是哪儿"（B3637/B3645 只解决了"别白等 8 秒"和"报出配置缺失"，
 * 但**界面上仍然什么都没有**）。这里用 39 个本地城市点算最近城市 + 大圆距离：
 * 零网络、零 key、不会失败；并且**诚实标注**"近 X 约 N km"，不冒充行政区划地名。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { nearestCity, CITY_PRESETS } from '../../src/engine/fengshui/city_presets.ts';

const PANEL = fs.readFileSync(
  path.join(process.cwd(), 'src', 'components', 'panels', 'FengshuiYinPanel.tsx'), 'utf8');

describe('B3650 最近城市兜底', () => {
  it('锁1：西安附近选点 → 最近城市是西安，距离量级正确', () => {
    const r = nearestCity(108.94, 34.26)!; // 秦始皇陵在西安以东约 35km
    expect(r.name).toBe('西安');
    expect(r.km).toBeGreaterThanOrEqual(0);
    expect(r.km).toBeLessThan(5);      // 就在城市点上（同一坐标时为 0）
  });

  it('锁2：真实坐标（秦始皇陵 109.28/34.42）→ 最近城市仍是西安，距离 ≈30–60km', () => {
    const r = nearestCity(109.28, 34.42)!;
    expect(r.name).toBe('西安');
    expect(r.km).toBeGreaterThan(25);
    expect(r.km).toBeLessThan(70);
  });

  it('锁3：预设名里的括号注解要剥掉（「北京 (大都极星对照点)」→「北京」）', () => {
    const r = nearestCity(116.40, 39.90)!;
    expect(r.name).toBe('北京');
    expect(r.name).not.toContain('(');
    expect(r.name).not.toContain('（');
  });

  it('锁4：非法坐标返回 null（不许抛、不许瞎给一个城市）', () => {
    expect(nearestCity(NaN, 30)).toBeNull();
    expect(nearestCity(120, Infinity)).toBeNull();
  });

  it('锁5：面板真的接到这条兜底上（地名空 → 显示「近 X 约 N km」，且不冒充地名）', () => {
    expect(PANEL).toContain('nearestCity');
    expect(PANEL).toContain('xuePlaceFallback');
    expect(PANEL).toContain('近{xuePlaceFallback.name}');
    // 反证：兜底文案里不许出现"📍 {xuePlaceName}"式的冒充（那是真地名分支）
    const idx = PANEL.indexOf('xuePlaceFallback.name');
    expect(PANEL.slice(idx - 200, idx + 120)).toContain('约');
    // 预设数量健全性（防止有人把城市表清空导致兜底退化成空）
    expect(CITY_PRESETS.length).toBeGreaterThanOrEqual(15);
  });
});
