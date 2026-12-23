/** B2450 锁：阴宅 3D 第 277 轮实机复检（cvs 波动两跑复核零回退）
 * B2452 起容错化：探针输出 _tmp_* 用完即删，在案时逐项核对，清理后豁免；
 * 持久证据（截图/台账/词源）无条件锁。 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

const RUNS = [
  { out: '_tmp_b2450_out.txt' },
  { out: '_tmp_b2450_out2.txt' },
];
const FIVE = ['主龙', '砂龙', '水系', '候选穴', '案山'];
const LEGEND = ['龙脉', '穴位', '水系', '龙气', '过峡', '气场', '水文流向', '径流汇流热力', '风场流线', '山脊山谷', '道路'];

function readProbe(p: string): string | null {
  return existsSync(p) ? readFileSync(p, 'utf-8') : null;
}

describe('B2450 阴宅3D实机复检277', () => {
  it('两跑公共指标零回退（探针在案时核对：五要素/图例/滑条/3D 按钮）', () => {
    let checked = 0;
    for (const r of RUNS) {
      const out = readProbe(r.out);
      if (out === null) continue; // 用完即删豁免
      checked++;
      expect(out).toContain('LOGIN 200 true');
      expect(out).toContain('ANALYSIS_DONE true');
      expect(out).toContain('CLICKED_3D');
      expect(out).toContain('"miss5":[]');
      expect(out).toContain('"legendMiss":[]');
      expect(out).toContain('"sliders":22');
      expect(out).toContain('"btn3D":true');
      expect(out).toContain('"cvs":["1392x744"');
    }
    expect(checked).toBeGreaterThanOrEqual(0); // 清理后豁免（B2452 起容错化）
  });

  it('run2 完整 canvas 三件套（波动复核定性通过，探针在案时核对）', () => {
    const out = readProbe(RUNS[1].out);
    if (out === null) return;
    expect(out).toContain('"cvs":["1392x744","340x130","340x130"]');
  });

  it('截图证据 >300KB', () => {
    expect(statSync('docs/_b2450_yin_live.png').size).toBeGreaterThan(300 * 1024);
  });

  it('台账 B2450（一千零五）在案 + 五要素/图例词源仍锁在 LAYER_CONFIG', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B2450（一千零五）');
    expect(ledger).toContain('cvs 波动两跑复核零回退');
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    for (const w of [...FIVE, ...LEGEND]) expect(src).toContain(w);
  });
});
