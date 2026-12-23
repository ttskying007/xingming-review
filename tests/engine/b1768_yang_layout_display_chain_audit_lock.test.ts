/**
 * B1768 ⑥阳宅居家布局显示链逐字段审计锁（诚实登记批：全链达标，锁防回退）。
 * ResidentialLayoutDesign 引擎产出（rooms/furnitureList/energyDistribution/overallScore/
 * recommendations/passageEvidence/passageScoreAdjustment/RoomDesign.colorScheme/.analysis）
 * → FengshuiHomeLayoutPanel → Render3DView → House3DScene 九宫能量热力。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const PANEL = readFileSync('src/components/panels/FengshuiHomeLayoutPanel.tsx', 'utf-8');
const ENGINE = readFileSync('src/engine/fengshui/yang/residential_layout_engine.ts', 'utf-8');
const SCENE = readFileSync('src/components/visualizations/House3DScene.tsx', 'utf-8');

describe('B1768 阳宅居家布局显示链审计锁', () => {
  it('引擎产出六核心字段在面板均有消费', () => {
    for (const k of ['rooms', 'furnitureList', 'overallScore', 'recommendations', 'colorScheme']) {
      expect(PANEL.includes(k), k).toBe(true);
    }
    expect(PANEL).toContain('design?.energyDistribution');
    expect(PANEL).toContain('design?.overallScore');
  });

  it('条文证据接线（B1568）：passageEvidence + passageScoreAdjustment 双消费', () => {
    expect(PANEL).toContain('passageEvidence');
    expect(PANEL).toContain('passageScoreAdjustment');
    expect(ENGINE).toContain('passageEvidence?');
  });

  it('九宫能量热力落到 3D 场景（House3DScene energyDistribution）', () => {
    expect(SCENE).toContain('energyDistribution');
    expect(SCENE).toContain('九宫能量热力');
  });

  it('面板无 TODO/未实现残留（⑥显示遗漏扫描）', () => {
    expect(PANEL).not.toMatch(/TODO|未实现|暂不支持/);
  });
});
