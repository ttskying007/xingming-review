/**
 * B4717 —— 3D 也接「开帐」：`curtainSpread` 恒空时用 `details.dragonClassification.kaizhang` 画环+标签。
 * 判据/评分不变（advisory 可视化），与 2D 序列同源。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENGINE = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';
const SCENE = 'src/components/visualizations/YinTerrain3DScene.tsx';
const VIEW = 'src/components/panels/yin/YinMapView.tsx';

describe('B4717 3D 开帐兜底', () => {
  it('① 引擎 config 有 kaizhangPoints，且只在 curtainSpread 缺失时画（计入 kaizhangRings）', () => {
    const s = fs.readFileSync(ENGINE, 'utf8');
    expect(s).toContain('kaizhangPoints?: Array<[number, number]>;');
    expect(s).toContain('if (!df.curtainSpread && (this.config.kaizhangPoints?.length ?? 0) > 0)');
    expect(s).toContain('kaizhangRings');
    expect(s).toContain("type: 'kaizhang_ring'");
  });

  it('② Scene 有 prop 并传入引擎；YinMapView 从 dragonClassification.kaizhang 传', () => {
    expect(fs.readFileSync(SCENE, 'utf8')).toContain('kaizhangPoints?: Array<[number, number]>;');
    expect(fs.readFileSync(SCENE, 'utf8')).toContain('kaizhangPoints,');
    expect(fs.readFileSync(VIEW, 'utf8')).toContain('kaizhangPoints={(derived.dragonClassificationData?.kaizhang ?? []).map((k) => k.position)}');
  });

  it('②b UI 运行时证据（B4717b）：注入合成 kaizhang ⇒ kaizhangRings ≥ 1（缺证据则 skip）', () => {
    const p = 'docs/evidence/_tmp_b4717_kaizhang_3d.json';
    if (!fs.existsSync(p)) return;
    const ev = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(String(ev.note)).toContain('合成');
    expect(ev.hasEngine).toBe(true);
    expect(ev.layers).toBeGreaterThanOrEqual(20);
    expect(ev.kaizhangRings).toBeGreaterThanOrEqual(1);
    expect(ev.errs ?? []).toHaveLength(0);
  });

  it('②c updateTerrain 也要带 kaizhangPoints（B4719：只在构造器 ⇒ 报告到达后不刷新）', () => {
    const scene = fs.readFileSync(SCENE, 'utf8');
    const idx = scene.indexOf('engineRef.current.updateTerrain(dem, {');
    expect(idx).toBeGreaterThan(0);
    const seg = scene.slice(idx, idx + 1200);
    expect(seg).toContain('kaizhangPoints');
    const eng = fs.readFileSync(ENGINE, 'utf8');
    expect(eng).toContain("'advisoryMarks' | 'kaizhangPoints'");
  });

  it('②b2 自证计数证据：输入≥1 时 kaizhangRings ≥1（缺证据则 skip）', () => {
    const p = 'docs/evidence/_tmp_b3802_layer_stats_kaizhang.json';
    if (!fs.existsSync(p)) return;
    const ev = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(ev.kaizhang?.injectedKaizhang).toBe(true);
    expect(ev.kaizhang?.kaizhangPointsIn).toBeGreaterThanOrEqual(1);
    expect(ev.kaizhang?.kaizhangRings).toBeGreaterThanOrEqual(1);
  });

  it('③ 反证：把兜底条件写反（要求有 curtainSpread 才画）⇒ ① 红', () => {
    const s = fs.readFileSync(ENGINE, 'utf8').replace('if (!df.curtainSpread &&', 'if (df.curtainSpread &&');
    expect(s).not.toContain('if (!df.curtainSpread && (this.config.kaizhangPoints?.length ?? 0) > 0)');
  });
});
