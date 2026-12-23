/**
 * B1599 永久锁：住宅布局面板显示缺口接线（b1568 同型复扫）
 *
 * RoomDesign/FurnitureItem 产出但未显示的四键接线：
 * - RoomDesign.roomType → 房间标题旁 indigo 徽章
 * - RoomDesign.direction → 房间标题旁朝向文本
 * - FurnitureItem.priority → required/recommended/optional 三档徽章（必需/宜设/可选）
 * - FurnitureItem.constraints → 家具行内约束条件括注
 * furnitureIds 豁免（内部引用，furnitureList 已按 f.room 关联展示，语义冗余）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PANEL = readFileSync(resolve(__dirname, '../../src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');

describe('B1599 住宅布局面板缺口接线锁', () => {
  it('锁1 房间卡：roomType 徽章 + direction 朝向透出', () => {
    expect(PANEL).toContain('rd.roomType');
    expect(PANEL).toMatch(/rd\.direction[\s\S]{0,120}rd\.direction/); // 标题旁双消费（条件+文本）
  });

  it('锁2 家具行：priority 三档徽章 + constraints 括注', () => {
    expect(PANEL).toContain("f.priority === 'required'");
    expect(PANEL).toContain("f.priority === 'recommended'");
    expect(PANEL).toContain("f.priority === 'optional'");
    expect(PANEL).toContain('f.constraints');
  });

  it('锁3 语义文本：必需/宜设/可选 徽章文案在场', () => {
    expect(PANEL).toContain('必需');
    expect(PANEL).toContain('宜设');
    expect(PANEL).toContain('可选');
  });
});
