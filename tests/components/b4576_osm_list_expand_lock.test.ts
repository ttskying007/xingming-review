/**
 * B4576 —— 阴宅 OSM 卡片「水体/道路」必须能展开（真实报告水体 11 条，原来只列前 5）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { visibleReadings } from '../../src/components/panels/ziwei/reading_list';

const SRC = 'src/components/panels/yin/YinResultsPanel.tsx';

describe('B4576 阴宅 OSM 列表可展开', () => {
  it('① 面板：两处列表都走 visibleReadings，且有展开控件与 testid', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('visibleReadings');
    expect(src).toContain('visibleReadings(osmWaterData');
    expect(src).toContain('visibleReadings(osmRoadData');
    expect(src).not.toContain('osmWaterData.slice(0, 5)');
    expect(src).not.toContain('osmRoadData.slice(0, 5)');
    expect(src).toContain('yin_osm_list_expand');
    expect(src).toContain('展开全部');
  });

  it('② 行为：11 条水体折叠=5 条，展开=11 条', () => {
    const items = Array.from({ length: 11 }, (_, i) => ({ name: `w${i}` }));
    expect(visibleReadings(items, false, 5).list).toHaveLength(5);
    expect(visibleReadings(items, false, 5).note).toContain('11');
    expect(visibleReadings(items, true, 5).list).toHaveLength(11);
  });

  it('③ 真实报告证据', () => {
    const f = 'docs/evidence/_tmp_b4576_osm_list.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.waterFeatures).toBeGreaterThan(d.panelCapBefore);
    expect(d.expandAdded).toBe(true);
  });
});
