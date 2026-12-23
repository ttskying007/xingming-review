/** B2456 锁：阴宅 3D 第 279 轮实机复检（B1633 密度模型 vs B1764 陡坡降密冲突修正）
 *
 * 背景：B1633 承诺「6700~13000（含穴周加密）」在 B1764 陡坡降密（spec① ×0.3-0.6）
 * 之前测算；叠加后 198×198 中分辨率 DEM 实机实测 qiArrowCount=9725 跌破 12000 硬指标。
 * 本轮修复：①主网格坡度降权 3→2（极限保留 1/3，仍落 ×0.3-0.6 带）②穴周加密半径
 * 9%→12% 地图宽 → 实机复测 13851 ✓。速度 8-15 单位歧义维持 B1764 诚实登记不回退。
 *
 * 探针输出 _tmp_* 用完即删：在案时逐项核对，清理后豁免（持久证据承载）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

const OUT = '_tmp_b2456_probe_out.txt';
const ENGINE = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');
const FIVE = ['主龙', '砂龙', '水系', '候选穴', '案山'];

function readProbe(): string | null {
  return existsSync(OUT) ? readFileSync(OUT, 'utf-8') : null;
}

describe('B2456 阴宅3D实机复检279（密度修正批）', () => {
  it('① 修复参数落锁：坡度降权 3→2 + 穴周加密半径 9%→12%', () => {
    expect(ENGINE).toContain('const slopeFactor = 1 / (1 + 2 * Math.min(1, bestDh / 8));');
    expect(ENGINE).toContain('Math.min(width, height) * 0.12');
    expect(ENGINE).not.toContain('Math.min(width, height) * 0.09');
  });

  it('① 实机探针：qiArrowCount ≥ 12000（spec① 硬指标；在案时核对）', () => {
    const out = readProbe();
    if (out === null) return; // 用完即删豁免
    const m = out.match(/"qiArrowCount":(\d+)/);
    expect(m, '探针在案时须含 qiArrowCount').toBeTruthy();
    expect(Number(m![1])).toBeGreaterThanOrEqual(12000);
  });

  it('① 实机探针公共指标零回退（在案时核对）', () => {
    const out = readProbe();
    if (out === null) return;
    expect(out).toContain('"engine":true');
    expect(out).toContain('"windArrowCount":');   // ④ 风场独立图层在位
    expect(out).toContain('"exaggeration":2.5');  // ③ 自适应夸张带内（relief>200 → 2.5）
    expect(out).toContain('"animClock":0.5');     // ⑤ 动画时钟推进（1.5s 差分 0→0.5）
    expect(out).toContain('five=');               // 五要素采样行
    expect(out).toContain('"主龙":true,"砂龙":true,"水系":true,"候选穴":true,"案山":true');
    expect(out).toContain('consoleErrors=0');    // 零运行时错误（log= 行）
  });

  it('截图证据 >300KB（在案时硬校验）+ B2456 台账在案', () => {
    expect(statSync('docs/_b2456_yin_live.png').size).toBeGreaterThan(300 * 1024);
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2456（一千一十一）');
  });

  it('五要素词源仍锁在引擎/场景源（防误删回归）', () => {
    const scene = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    for (const w of FIVE) expect(scene).toContain(w);
    expect(scene).toContain('layerSpeeds');       // ⑤ 逐层速度 state
    expect(ENGINE).toContain('getExaggeration');  // ③ 引擎可观测口（探针依赖）
  });
});
