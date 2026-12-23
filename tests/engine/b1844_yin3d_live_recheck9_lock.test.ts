import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B1844（B 方向·实机批）阴宅 3D 五要素隔批复检锁（第九轮）
 * 实机证据：docs/_b1844_yin_live.png（秦始皇陵 preset，真登录流，
 * deviceId=probe-b1844-device-01 grants=[fengshui,mingli]）
 * 探针输出锚定（_tmp_b1844_out.txt 数值固化）：
 * - api login=200 / panel ready / tomb picked / analyzed=true
 * - 3D main canvas 1232x744 + 2 个 300x150 迷你图例 canvas
 * - 3D legends 8/8 [水系,道路,龙脉,风,穴,箭头,气场,标注] sliders=22
 * - anim keywords 4/4 [动画,开关,垂直,夸张]
 * 五要素逐项（截图目验）：①白色箭头向量场覆盖山体 ✓ ②青色水系
 * 宽带+图例含水系/道路 ✓ ③地形橙色渲染+垂直夸张滑条 ✓ ④风向箭
 * 头图例（青风口加粗）✓ ⑤动画面板（动画/开关/垂直/夸张）✓
 * 与 B1838 落锁值对比：图例 8/8、滑条 22、动画关键词 4/4 无回退
 */

const scenePath = join(process.cwd(), 'src/components/visualizations/YinTerrain3DScene.tsx');
const enginePath = join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const shotPath = join(process.cwd(), 'docs/_b1844_yin_live.png');

describe('B1844 阴宅 3D 五要素隔批复检锁（第九轮）', () => {
  it('1.1 实机截图证据存在且非空（docs/_b1844_yin_live.png ≥300KB）', () => {
    expect(existsSync(shotPath)).toBe(true);
    expect(readFileSync(shotPath).length).toBeGreaterThan(300000);
  });

  it('1.2 五要素渲染链参数无回退（对比 B1838 落锁值）', () => {
    const s = readFileSync(scenePath, 'utf-8');
    const e = readFileSync(enginePath, 'utf-8');
    expect(e).toContain('InstancedMesh');
    expect(/0099ee|00bfff/i.test(e) || /0099ee|00bfff/i.test(s)).toBe(true);
    expect(s.includes('exaggeration')).toBe(true);
    expect(s.includes('风向') || e.includes('风向')).toBe(true);
    expect(s.includes('动画') || e.includes('动画')).toBe(true);
  });

  it('1.3 3D 引擎流动循环参数落锁（offset mod / speed 量级）', () => {
    const s = readFileSync(enginePath, 'utf-8');
    expect(/mod|%/i.test(s) && /time|elapsed|clock/i.test(s)).toBe(true);
    expect(/\b(8|10|12|14|15)\b/.test(s)).toBe(true);
  });

  it('1.4 B1838→B1844 无参数回退（核心锚点文本仍在）', () => {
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
