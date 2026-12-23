/**
 * B4338 —— **让卫星贴图真正可见**（用户："完全看不到卫星贴图的材质了"）
 *
 * B4337 关掉静态风场/箭头后，截图里地形仍被大片着色覆盖。默认开着的"大面积着色层"是：
 * `xueHeatmap`（穴场热力）、`runoffHeatmap`（径流汇流热力）—— 它们**整屏铺色**，与卫星贴图互斥。
 *
 * 本批：① 这两层默认关（面板里仍可手动开）；② 尾迹**按速度着色**（慢=深蓝 → 快=近白），
 * 这是 nullschool 的关键观感（此前单色）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SCENE = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');
const ENGINE = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B4338 卫星可见性', () => {
  it('① 大面积着色层默认关（仍可手动开）', () => {
    expect(SCENE).toContain('xueHeatmap: false,');
    expect(SCENE).toContain('runoffHeatmap: false,');
    // 反证：不许把"线状"层也一起关掉（水文/脊谷是判读主线）
    expect(SCENE).toContain('hydrology: true,');
    expect(SCENE).toContain('ridgeValley: true,');
  });

  it('② 尾迹按速度着色（慢→快 有明确色阶端点）', () => {
    expect(ENGINE).toContain('const cSlow = {');
    expect(ENGINE).toContain('const cFast = {');
    expect(ENGINE).toContain('t.col[i * 6 + 0] = cr;');
    expect(ENGINE).toContain("(geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;");
  });

  it('③ 反证：颜色必须随速度变化（f 由 speedAt 归一化而来，不是常量）', () => {
    expect(ENGINE).toContain('const mul = t.speedAt ? t.speedAt(Math.round(st.xs[i]), Math.round(st.ys[i])) : 1;');
    expect(ENGINE).toContain('Math.max(0, Math.min(1, (Number.isFinite(mul) ? mul : 1) / 2))');
  });
});

describe('B4339 远场水系缎带收窄', () => {
  it('④ 近场保持原宽、远场收窄到 35%（让卫星贴图透出来）', () => {
    const E = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(E).toContain('WATER_BAND_NEAR_M ?? 3000');
    expect(E).toContain('const distFactor = (wf.distance || 0) <= nearLimit ? 1 : 0.35;');
    // B4339b：整体再 ×0.55（用户"缎带过宽、遮住影像"）⇒ 锁**能力**：远场系数参与宽度计算即可
    // B4340：宽度表达式后面又加了推演水系数 ⇒ 只锁"两个系数都参与"
    expect(E).toMatch(/\* distFactor \* 0\.55[\s\S]{0,120}\(isInferredBand \? 0\.45 : 1\)/);
  });
});

describe('B4340 推演水与实测水视觉区分', () => {
  it('⑤ 推演水（dem_inferred）再收窄 45%，并有自证计数', () => {
    const E = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    // B4340b：判来源用显式 `source` 字段（首版用 name 猜 ⇒ 82 条全判成推演）
    expect(E).toContain("const isInferredBand = (wf as { source?: string }).source !== 'osm';");
    expect(E).toContain('waterInferredBands');
    expect(E).toContain('waterMeasuredBands');
    expect(E).toMatch(/\(isInferredBand \? 0\.45 : 1\)/);
  });
});
