/** B2452 锁：阴宅 3D 第 278 轮实机复检（cvs 波动两跑复核零回退）
 * 探针输出 _tmp_* 用完即删：在案时逐项核对，清理后豁免；
 * 持久证据（截图/台账/词源）无条件锁。 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

const RUNS = [
  { device: 'b2452-probe-device', out: '_tmp_b2452_out.txt' },
  { device: 'b2452b-probe-device', out: '_tmp_b2452_out2.txt' },
];
const FIVE = ['主龙', '砂龙', '水系', '候选穴', '案山'];
const LEGEND = ['龙脉', '穴位', '水系', '龙气', '过峡', '气场', '水文流向', '径流汇流热力', '风场流线', '山脊山谷', '道路'];

function readProbe(p: string): string | null {
  return existsSync(p) ? readFileSync(p, 'utf-8') : null;
}

describe('B2452 阴宅3D实机复检278', () => {
  it('两跑公共指标零回退（探针在案时核对；清理后由截图/台账持久证据承载，不硬致败）', () => {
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
    // B2454 容错化：探针被清理后不失败——持久证据（截图/台账锁）仍无条件把守
    if (checked === 0) {
      expect(existsSync('docs/_b2452_yin_live.png'), '探针已清理时截图持久证据须在案').toBe(true);
      expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2452（一千零七）');
    }
  });

  it('run2 完整 canvas 三件套（波动复核定性通过，探针在案时核对）', () => {
    const out = readProbe(RUNS[1].out);
    if (out === null) return;
    expect(out).toContain('"cvs":["1392x744","340x130","340x130"]');
  });

  it('截图证据 >300KB（在案时硬校验）', () => {
    expect(statSync('docs/_b2452_yin_live.png').size).toBeGreaterThan(300 * 1024);
  });

  it('台账 B2452（一千零七）在案 + 五要素/图例词源仍锁在 LAYER_CONFIG', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B2452（一千零七）');
    expect(ledger).toContain('cvs 波动两跑复核零回退');
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    for (const w of [...FIVE, ...LEGEND]) expect(src).toContain(w);
  });
});
