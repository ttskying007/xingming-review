/**
 * B1030 永久测试：3D 水/路**走向标签上屏** + 水系来源区分渲染
 *
 * 承接 B1029（走向几何 + 面板来源统计），本批落到 **3D 场景**：
 *   · `makeTextSprite` —— canvas → CanvasTexture → Sprite（短文本标注，billboard 天然朝相机）；
 *   · `buildWater()` 每个水道在中点上方输出「来水/去水 + 走向（推测）」标签；
 *   · **来源区分**：`buildWater()` 渲的是**地形推算**来去水（OSM 实测水体由
 *     `buildOSMWater()` 单独渲染）⇒ 默认按「推测」弱化渲染（更透明 + 冷色 + 降 emissive），
 *     并以「（推测）」标注——诚实化（红线 5：谷线 ≠ 必然有水）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { polylineBearingLabel } from '../../src/engine/fengshui/geo_bearing_label.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ENGINE = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');

describe('B1030 走向标签上屏 + 来源区分渲染', () => {
  it('文本 sprite 助手：canvas 纹理 + Sprite，且 SSR 安全（无 document 返回 null）', () => {
    expect(ENGINE).toContain('private makeTextSprite(');
    expect(ENGINE).toContain("if (typeof document === 'undefined') return null;");
    expect(ENGINE).toContain('new THREE.CanvasTexture(canvas)');
    expect(ENGINE).toContain('new THREE.Sprite(mat)');
    expect(ENGINE).toContain('sp.center.set(0.5, 0);'); // 底部锚点，便于立于要素上方
    expect(ENGINE).toContain('new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })');
  });

  it('buildWater：走向标签挂在水道中点上方，含 flowType 与「（推测）」', () => {
    expect(ENGINE).toContain("import { polylineBearingLabel } from '../geo_bearing_label';");
    expect(ENGINE).toContain('const bearingLabel = polylineBearingLabel(wf.path as Array<[number, number]>);');
    expect(ENGINE).toContain('const mid = points[Math.floor(points.length / 2)];');
    expect(ENGINE).toContain('${wf.flowType || \'水道\'} ${bearingLabel}${isInferred ? \'（推测）\' : \'\'}');
    expect(ENGINE).toContain("type: 'water_bearing_label'");
    expect(ENGINE).toContain('sp.position.set(mid.x, mid.y + 0.6, mid.z);');
  });

  it('来源区分：地形推算水系仍弱于实测水系（B1208 二轮放宽：推测水不再是"几乎不可见"）', () => {
    // B1208 用户二轮反馈：真实大河在影像上清晰可见但推测水系几乎读不出 → 推测/实测差距从
    //   0.32/0.6 收窄到 0.5/0.72（区分仍保留，来源区分原则不变，仅缩小视觉落差）
    expect(ENGINE).toContain('const isInferred = !/OSM|实测/.test(String((wf as { name?: string }).name ?? \'\'));');
    expect(ENGINE).toContain('color: isInferred ? 0x38bdf8 : waterColor,');
    expect(ENGINE).toContain('opacity: isInferred ? 0.5 : 0.72,');
    // B3785：材质表达式随「按类合并」改为 key === 'inferred'（推测水仍弱于实测水）
    expect(ENGINE).toContain("emissiveIntensity: key === 'inferred' ? 0.22 : 0.35,");
  });

  it('来源分离不变量：OSM 实测水体走独立渲染路径（不与之混淆）', () => {
    // buildOSMWater 独立存在且被调用
    expect(ENGINE).toContain('private buildOSMWater(): void {');
    expect(ENGINE.split('this.buildOSMWater();').length - 1).toBeGreaterThanOrEqual(1);
    // buildWater 的注释明确两者分工（防未来误合并）
    expect(ENGINE).toContain('OSM 实测水体由');
    expect(ENGINE).toContain('buildOSMWater()');
  });

  it('走向标签内容与几何模块一致（同一条线在面板与 3D 表达一致）', () => {
    const path: Array<[number, number]> = [[29.0, 114.0], [30.0, 115.0]];
    const label = polylineBearingLabel(path);
    expect(label).toBe('东北—西南走向');
    // 3D 标签即由该函数产出（拼接而非另算），保证两处口径一致
    expect(ENGINE).not.toContain('polylineAxisDeg'); // 引擎不重复实现轴向逻辑
  });
});
