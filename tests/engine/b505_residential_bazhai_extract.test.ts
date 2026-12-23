/**
 * B505 居家布局八宅数据接入守门
 * 修复：extractBazhaiStars 查 details.palaceResults[].star（字段不存在，永远 miss），
 * 导致全宅落入「按方向序固定排八星」的伪默认表（与坐向无关，每宅相同）。
 * 修复后：主路径读 bazhaiPlugin details.chart.stars；空时以 calculateBazhai 真表兜底。
 */
import { describe, it, expect } from 'vitest';
import {
  designResidentialLayout, extractBazhaiStarsForTest,
} from '../../src/engine/fengshui/yang/residential_layout_engine';
import { calculateBazhai } from '../../src/engine/fengshui/yang/bazhai_residential';
import { bazhaiPlugin } from '../../src/engine/fengshui/yang/bazhai';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

function makePlan(): FloorPlan {
  return {
    id: 'p1', name: '测试户型', orientation: 0,
    dimensions: { width: 100, height: 100 },
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 40, y: 0, width: 20, height: 20 },
      { id: 'r2', name: '客厅', type: 'living', x: 80, y: 40, width: 20, height: 20 },
    ],
    doors: [], walls: [], windows: [], furniture: [],
  };
}

describe('B505 居家布局八宅真数据接入', () => {
  it('① extract：有 report 时读 details.chart.stars（真契约），与 calculateBazhai 对拍一致（键归一为 EIGHT_DIRECTIONS 长名）', () => {
    const report = { schoolResults: [bazhaiPlugin.analyze({ sitting: '乾', ownerBirthYear: 1990, gender: 'male' } as never)] } as never;
    const map = extractBazhaiStarsForTest(report, '乾', 1990, 'male');
    const truth = calculateBazhai('乾', 1990, 'male');
    const toLong = (d: string) => (['北', '南', '东', '西'].includes(d) ? '正' + d : d);
    for (const pos of truth.positions) {
      expect(map[toLong(pos.direction)]).toBe(pos.starName);
    }
    expect(Object.keys(map).length).toBe(8);
  });

  it('② extract：无 report 时真表兜底，乾宅生气在西、坎宅生气在东南（伪表时代全宅相同）', () => {
    const qian = extractBazhaiStarsForTest({ schoolResults: [] } as never, '乾', 1990, 'male');
    const kan = extractBazhaiStarsForTest({ schoolResults: [] } as never, '子', 1990, 'male');
    expect(qian['正西']).toBe('生气');
    expect(kan['东南']).toBe('生气');
    expect(qian['正西']).not.toBe(kan['正西']); // 不同宅不同表
  });

  it('③ 端到端：空 report 下乾宅与坎宅同位置房间游年星不同（伪表回归哨兵）', () => {
    const base = { floorPlan: makePlan(), favorableElements: ['木'], moveInYear: 2025, ownerBirthYear: 1990, ownerGender: 'male' as const };
    const dQian = designResidentialLayout({ ...base, sitting: '乾', facing: '坤' }, { schoolResults: [] } as never);
    const dKan = designResidentialLayout({ ...base, sitting: '子', facing: '午' }, { schoolResults: [] } as never);
    // r1 主卧在户型上方 = 正北（B504 方向约定）
    expect(dQian.rooms.r1.analysis).toContain('六煞');  // 乾宅北=六煞
    expect(dKan.rooms.r1.analysis).toContain('伏位');  // 坎宅北=伏位
    expect(dQian.rooms.r1.score).not.toBe(dKan.rooms.r1.score);
  });
});
