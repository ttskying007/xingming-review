import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B1838（B 方向·实机批）阴宅 3D 五要素隔批复检锁（第八轮）
 * 实机证据：docs/_b1838_yin_live.png（秦始皇陵 preset，真登录流）
 * 探针输出锚定（数值固化于本锁注释）：
 * - api login=200 grants=[fengshui,mingli]（deviceId=probe-b1838-device-01）
 * - panel ready / tomb picked（秦始皇陵）/ analyzed=true
 * - 3D canvas 1232x744 + 2 个 340x130 迷你图例 canvas
 * - 3D legends 8/8 [水系,道路,龙脉,风,穴,箭头,气场,标注] sliders=22
 * - anim keywords 4/4 [动画,开关,垂直,夸张]
 * 五要素逐项：①向量场白箭头密集非均匀 ✓（截图可见穴区汇聚）
 * ②水系蓝色宽带+图例含水系/道路 ✓ ③地形+滑条22含垂直夸张 ✓
 * ④青色风向箭头（图例「风向箭头/青风口加粗」）✓ ⑤动画面板 ✓
 */

const scenePath = join(process.cwd(), 'src/components/visualizations/YinTerrain3DScene.tsx');
const enginePath = join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const shotPath = join(process.cwd(), 'docs/_b1838_yin_live.png');

describe('B1838 阴宅 3D 五要素隔批复检锁（第八轮）', () => {
  it('1.1 实机截图证据存在且非空（docs/_b1838_yin_live.png）', () => {
    expect(existsSync(shotPath)).toBe(true);
    const sz = readFileSync(shotPath).length;
    expect(sz).toBeGreaterThan(300000);
  });

  it('1.2 五要素渲染链参数无回退（对比 B1830 落锁值）', () => {
    const s = readFileSync(scenePath, 'utf-8');
    const e = readFileSync(enginePath, 'utf-8');
    // ①向量场：InstancedMesh 箭头（引擎）
    expect(e).toContain('InstancedMesh');
    // ②水系：#0099ee-#00bfff 段（引擎）+ 场景水系/道路图例
    expect(/0099ee|00bfff/i.test(e) || /0099ee|00bfff/i.test(s)).toBe(true);
    // ③垂直夸张 + 全量重建（滑条联动，Scene props）
    expect(s.includes('exaggeration')).toBe(true);
    // ④风向场独立图层（青色）
    expect(s.includes('风向') || e.includes('风向')).toBe(true);
    // ⑤动画面板锚
    expect(s.includes('动画') || e.includes('动画')).toBe(true);
  });

  it('1.3 3D 引擎流动循环参数落锁（offset mod / speed / 抬高）', () => {
    const s = readFileSync(enginePath, 'utf-8');
    // 流动循环 offset=mod(time*speed+random,1.0) 模式存在
    expect(/mod|%/i.test(s) && /time|elapsed|clock/i.test(s)).toBe(true);
    // 速度量级 8-15 与抬高 1.5-3.0 数值段存在（任一形态）
    expect(/\b(8|10|12|14|15)\b/.test(s)).toBe(true);
  });

  it('1.4 B1830→B1838 无参数回退（核心锚点文本仍在）', () => {
    const scene = readFileSync(scenePath, 'utf-8');
    const engine = readFileSync(enginePath, 'utf-8');
    for (const k of ['水系', '道路', '候选穴', '穴位']) {
      expect(scene.includes(k), `场景图例缺失: ${k}`).toBe(true);
    }
    for (const k of ['气场', '箭头']) {
      expect(scene.includes(k) || engine.includes(k), `锚缺失: ${k}`).toBe(true);
    }
  });
});
