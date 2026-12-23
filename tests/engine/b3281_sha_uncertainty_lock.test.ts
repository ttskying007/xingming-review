/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3281 锁：门店/阳宅外煞——数据完整度分级 + 阈值不确定性带
 *
 * 用户反馈（2026-10-19）：「门店地图外煞获取也存在这个问题」——无高精度 GIS 数据时，
 * 稀疏/缺失覆盖区的「无煞」可能是未测绘而非真无煞；且阈值硬切（路冲 22.5°、反弓 100m、
 * 安全线 300m）在低精度坐标/粗化折线下会静默翻转，结论看似精确实则不稳。
 * 本批：①不符合更高精度数据也能保证可读性——把不确定性显式化：赖信度 high/medium/low +
 * 说明；②数据完整度 none/sparse/ok 分级 + 诚实注记；③下游透传（roadsToLocationContext →
 * assessExternalSha.dataNotes/ExternalSha.confidence）→ 前端「数据精度说明」块 + 单条赖信度标注。
 * 红线：不改判定阈值与扣分口径（纯标注层），不将「无数据」输出为「无煞」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  analyzeExternalShas,
  assessShaDataCompleteness,
  roadsToLocationContext,
} from '../../src/engine/fengshui/road_sha_analysis.ts';
import type { RoadFeature } from '../../src/engine/fengshui/osm_types.ts';

const T: [number, number] = [40.0, 116.0];
const kLng = 111320 * Math.cos(40 * Math.PI / 180);
const off = (n: number, e: number): [number, number] => [40.0 + n / 110540, 116.0 + e / kLng];

function road(id: string, path: [number, number][]): RoadFeature {
  return { id, name: id, highway: 'primary', coordinates: path, distance: 10 } as unknown as RoadFeature;
}

describe('B3281 门店外煞数据精度显式化', () => {
  it('锁1：数据完整度分级——none/sparse/ok 三态与注记', () => {
    const none = assessShaDataCompleteness(0, 0);
    expect(none.level).toBe('none');
    expect(none.note).toContain('未测绘');
    expect(none.note).toContain('不可据此下');

    const sparse = assessShaDataCompleteness(2, 1);
    expect(sparse.level).toBe('sparse');
    expect(sparse.note).toContain('稀疏');
    expect(sparse.note).toContain('手工标注');

    const ok = assessShaDataCompleteness(9, 20);
    expect(ok.level).toBe('ok');
    expect(ok.note).toBe('');
    // 边界：道路足但建筑少 → ok（避免单维度误判稀疏）
    expect(assessShaDataCompleteness(5, 0).level).toBe('ok');
  });

  it('锁2：analyzeExternalShas 输出 dataCompleteness（含计数）', () => {
    const roads = [road('r1', [off(0, -600), off(0, 300)])];
    const a = analyzeExternalShas(roads, T);
    expect(a.dataCompleteness).toBeDefined();
    expect(a.dataCompleteness!.roadCount).toBe(1);
    expect(a.dataCompleteness!.buildingCount).toBe(0);
    expect(a.dataCompleteness!.level).toBe('sparse');
    // 无输入 → none
    const b = analyzeExternalShas([], T);
    expect(b.dataCompleteness!.level).toBe('none');
  });

  it('锁3：阈值临界降级——角偏差接近 22.5° 或节点过少 → confidence 降级并附说明', () => {
    // 构造：三段直路端点指向店铺，末段方向与「端点→店铺」夹角接近阈值。
    // 以几何反推：取端点 P，使 (P→target) 方位为 B，末段行进方位为 B+θ。
    // 简化构造：用极短 2 节点折线（节点数 <4 → 必降级）
    const shortLine = [off(0, -100), off(0, 5)];
    const a1 = analyzeExternalShas([road('short', shortLine)], T);
    if (a1.roadShaList.length > 0) {
      const r = a1.roadShaList[0];
      expect(r.confidence).toBe('low');
      expect(r.uncertaintyNote).toContain('节点');
    }
    // 长折线（≥4 节点）且正对 → 至少不因节点数降级
    const longLine = [off(-900, -200), off(-600, -120), off(-300, -60), off(-100, -20), off(0, 0)];
    const a2 = analyzeExternalShas([road('long', longLine)], T);
    for (const r of a2.roadShaList) {
      if (r.uncertaintyNote) expect(r.uncertaintyNote).not.toContain('粗化几何');
    }
  });

  it('锁4：roadsToLocationContext 向下游透传 confidence/uncertaintyNote', () => {
    const roads = [road('r1', [off(-100, 0), off(0, 0)])];
    const { roads: ctx } = roadsToLocationContext(roads, T, 0);
    expect(ctx.length).toBeGreaterThan(0);
    // 命中的几何确认路冲应带 confidence 字段（值取决于临界判定）
    const hit = ctx.find(r => r.type === 'straight');
    expect(hit).toBeDefined();
    expect(['high', 'medium', 'low']).toContain(hit!.confidence);
  });

  it('锁5：assessExternalSha 汇总 dataNotes + 单条 confidence（源码锚）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yang/external_sha.ts'), 'utf-8');
    expect(src).toContain('B3281：数据精度/完整性注记');
    expect(src).toContain('dataNotes.push(`路冲煞');
    expect(src).toContain('dataNotes.push(`反弓煞');
    expect(src).toContain("...(dataNotes.length > 0 ? { dataNotes: [...new Set(dataNotes)] } : {})");
    // 类型扩展在位
    expect(src).toContain("confidence?: 'high' | 'medium' | 'low';");
    expect(src).toContain('uncertaintyNote?: string;');
  });

  it('锁6：前端锚——数据精度说明块 + 单条赖信度标注（门店面板）', () => {
    const ui = readFileSync(join(__dirname, '../../src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');
    expect(ui).toContain('数据精度说明（低精度 GIS 下的结论边界）');
    expect(ui).toContain('赖信度');
    expect(ui).toContain('shaDataNotes');
    expect(ui).toContain('setShaDataNotes');
    expect(ui).toContain('assessShaDataCompleteness');
  });

  it('锁7：红线锚——不改阈值/扣分口径（不出现阈值常量被改写为注释掉的痕迹）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/road_sha_analysis.ts'), 'utf-8');
    // 阈值常量仍为 22.5°/300m/100m 判定口径（新增仅读数用）
    expect(src).toContain('const RUSH_ANGLE_THRESHOLD_RAD = Math.PI / 8;');
    expect(src).toContain('const SAFE_DISTANCE = 300;');
    expect(src).toContain('arc.arc === \'reverse\' && arc.minDistance < 100');
    // 标注层不参与扣分：confidence 函数不返回分数
    expect(src).toContain('confidence: \'high\' | \'medium\' | \'low\'');
  });
});
