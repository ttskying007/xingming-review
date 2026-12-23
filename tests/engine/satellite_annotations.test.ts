/**
 * 卫星图标识扩容测试（D18）
 *
 * 验证 buildSatelliteAnnotations 输出的 R6 统一标识：
 * 四象扇区方位、坐向轴线、明堂/水口、流年煞方（太岁/岁破/三煞/五黄）角度。
 */
import { describe, it, expect } from 'vitest';
import { buildSatelliteAnnotations } from '../../src/engine/fengshui/yin/satellite_annotations';
import type { FourSymbols } from '../../src/engine/fengshui/types';

const XUE: [number, number] = [30.0, 110.0];

const FOUR_SYMBOLS: FourSymbols = {
  qinglong: { height: 120, distance: 400, shape: '蜿蜒', score: 80, notes: '' },
  baihu: { height: 90, distance: 350, shape: '驯伏', score: 70, notes: '' },
  zhuque: { height: 60, distance: 800, shape: '翔舞', score: 75, notes: '' },
  xuanwu: { height: 200, distance: 300, shape: '垂头', score: 85, notes: '' },
};

describe('卫星图标识扩容（D18）', () => {
  it('坐北向南（facing=180）时四象扇区方位正确', () => {
    const annos = buildSatelliteAnnotations({
      xuePosition: XUE, facingDegree: 180, fourSymbols: FOUR_SYMBOLS, year: 2026,
    });
    const sectors = annos.filter(a => a.category === 'four-symbols');
    expect(sectors).toHaveLength(4);
    const byId = Object.fromEntries(sectors.map(a => [a.id, a.geometry as any]));
    // 朱雀在前（向方180°±45）
    expect(byId['sat-foursym-zhuque'].startAngle).toBe(135);
    expect(byId['sat-foursym-zhuque'].endAngle).toBe(225);
    // 青龙在左（面南时左手为东90°）
    expect(byId['sat-foursym-qinglong'].startAngle).toBe(45);
    expect(byId['sat-foursym-qinglong'].endAngle).toBe(135);
    // 白虎在右（西270°）
    expect(byId['sat-foursym-baihu'].startAngle).toBe(225);
    // 玄武在后（北，跨0°：315→45）
    expect(byId['sat-foursym-xuanwu'].startAngle).toBe(315);
    expect(byId['sat-foursym-xuanwu'].endAngle).toBe(45);
  });

  it('坐向轴线为带箭头虚线且穿过穴位', () => {
    const annos = buildSatelliteAnnotations({
      xuePosition: XUE, facingDegree: 180, sittingMountainName: '子', year: 2026,
    });
    const axis = annos.find(a => a.id === 'sat-axis');
    expect(axis).toBeDefined();
    const g = axis!.geometry as any;
    expect(g.kind).toBe('arrow');
    expect(g.dashed).toBe(true);
    expect(g.path).toHaveLength(3);
    expect(g.path[1]).toEqual(XUE);
    // 前端点在穴位正南（lat 更小，lng 几乎不变）
    expect(g.path[2][0]).toBeLessThan(XUE[0]);
    expect(Math.abs(g.path[2][1] - XUE[1])).toBeLessThan(1e-6);
    expect(axis!.label).toContain('坐子');
  });

  it('流年煞方（太岁/岁破/三煞/五黄）已移除——属阳宅，阴宅不显示（用户需求）', () => {
    const annos = buildSatelliteAnnotations({ xuePosition: XUE, year: 2026 });
    expect(annos.find(a => a.id === 'sat-annual-taisui')).toBeUndefined();
    expect(annos.find(a => a.id === 'sat-annual-suipo')).toBeUndefined();
    expect(annos.find(a => a.id === 'sat-annual-sansha')).toBeUndefined();
    expect(annos.find(a => a.id === 'sat-annual-wuhuang')).toBeUndefined();
  });

  it('2022 壬寅年同样无流年煞方（全部移除）', () => {
    const annos = buildSatelliteAnnotations({ xuePosition: XUE, year: 2022 });
    expect(annos.some(a => a.id?.startsWith('sat-annual-'))).toBe(false);
  });

  it('明堂/水口/朝案山标识齐备', () => {
    const annos = buildSatelliteAnnotations({
      xuePosition: XUE, facingDegree: 180, year: 2026,
      mingTang: { area: 8000, shape: '圆整', openness: 0.7 },
      waterGate: { position: [29.99, 110.01], isLocked: true },
      facingMountain: { position: [29.97, 110.0], direction: '午', height: 300, distance: 3000, shape: '秀丽' },
      tableMountain: { position: [29.99, 110.0], direction: '午', height: 80, distance: 900, shape: '横案' },
    });
    const mingtang = annos.find(a => a.id === 'sat-mingtang')!;
    expect(mingtang.tone).toBe('auspicious');
    const mg = mingtang.geometry as any;
    expect(mg.kind).toBe('circle');
    expect(mg.center[0]).toBeLessThan(XUE[0]); // 明堂在穴前（南）
    const wg = annos.find(a => a.id === 'sat-watergate')!;
    expect(wg.tone).toBe('auspicious');
    expect(wg.category).toBe('water');
    // 朝山/案山各含连线+山点
    expect(annos.find(a => a.id === 'sat-facing-mtn-line')).toBeDefined();
    expect(annos.find(a => a.id === 'sat-facing-mtn')).toBeDefined();
    expect(annos.find(a => a.id === 'sat-table-mtn-line')).toBeDefined();
    expect(annos.find(a => a.id === 'sat-table-mtn')).toBeDefined();
  });
});
