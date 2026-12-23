/**
 * B2610 永久锁：龙真伪 PDF 直注 + 3D 场景角标（B2608 差距①③闭环）
 *
 * 链路：B2607 verdictDragonAuthenticity → details.dragonAuthenticity →
 *   ① fengshui_pdf_export.ts「龙真伪（verdict conf%）」行（缠护行后，真#10b981/假#ef4444/存疑#f59e0b）
 *   ② YinTerrain3DScene dragonAuthenticity prop → fengshuiAnnotations 主脉中点角标（真good/假bad/存疑caution）
 *   ③ YinMapView 透传 mainResult.details.dragonAuthenticity。
 */
import { describe, it, expect } from 'vitest';

const PDF = () => require('fs').readFileSync('src/utils/fengshui_pdf_export.ts', 'utf-8').replace(/\r\n/g, '\n');
const SCENE = () => require('fs').readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8').replace(/\r\n/g, '\n');
const MAP = () => require('fs').readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf-8').replace(/\r\n/g, '\n');

describe('B2610 龙真伪 PDF+3D 消费', () => {
  it('① PDF：龙真伪行（缠护后，三态配色+置信+evidence）', () => {
    const p = PDF();
    expect(p).toContain("B2610：龙真伪联合裁断行");
    expect(p).toContain("?.dragonAuthenticity");
    expect(p).toContain("da.verdict === '真' ? '#10b981' : da.verdict === '假' ? '#ef4444' : '#f59e0b'");
    expect(p).toContain('龙真伪（${da.verdict}');
    expect(p.indexOf('龙真伪（')).toBeGreaterThan(p.indexOf('缠护</b>')); // 位于缠护行后
  });

  it('② 3D 场景：prop 声明+解构+主脉中点角标+依赖数组', () => {
    const s = SCENE();
    expect(s).toContain('dragonAuthenticity?: { verdict: \'真\' | \'存疑\' | \'假\'; confidence: number; evidence: string } | null;');
    expect(s).toContain('B2610：龙真伪角标');
    expect(s).toContain('龙真伪：${da.verdict}（${Math.round(da.confidence * 100)}%）');
    expect(s).toContain("da.verdict === '真' ? 'good' : da.verdict === '假' ? 'bad' : 'caution'");
    expect(s).toContain('waterGateEstimate, dragonAuthenticity]);');
    // 解构在 props 列表
    // 解构在 props 列表（B4717 起中间插入了 kaizhangPoints ⇒ 改为"三者都在解构段且顺序保持"）
    const d0 = s.indexOf('  dragonFeatures,');
    const d1 = s.indexOf('  dragonAuthenticity,');
    const d2 = s.indexOf('  xueHeatmap,');
    expect(d0).toBeGreaterThan(0);
    expect(d1).toBeGreaterThan(d0);
    expect(d2).toBeGreaterThan(d1);
    expect(d1 - d0).toBeLessThan(400);
  });

  it('③ YinMapView：details.dragonAuthenticity 透传 3D 场景', () => {
    expect(MAP()).toContain('dragonAuthenticity={mainResult?.details?.dragonAuthenticity as');
  });
});
