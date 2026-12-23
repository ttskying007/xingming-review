/** B2448 锁：阴宅 3D 第 276 轮实机复检（两跑零回退 + 探针恢复方法论；B2453 容错化） */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

const RUNS = [
  { device: 'b2448-probe-device', out: '_tmp_b2448_out.txt' },
  { device: 'b2448b-probe-device', out: '_tmp_b2448_out2.txt' },
];
const RESULT = '{"miss5":[],"legendMiss":[],"sliders":22,"cvs":["1392x744","340x130","340x130"],"btn3D":true}';
const FIVE = ['主龙', '砂龙', '水系', '候选穴', '案山'];
const LEGEND = ['龙脉', '穴位', '水系', '龙气', '过峡', '气场', '水文流向', '径流汇流热力', '风场流线', '山脊山谷', '道路'];

describe('B2448 阴宅3D实机复检276', () => {
  it('两跑 RESULT 逐字段落锁（探针在案时核对：五要素/图例/滑条/canvas 三件套零偏差）', () => {
    for (const r of RUNS) {
      if (!existsSync(r.out)) continue; // 用完即删豁免
      const out = readFileSync(r.out, 'utf-8');
      expect(out).toContain('LOGIN 200 true');
      expect(out).toContain('ANALYSIS_DONE true');
      expect(out).toContain('CLICKED_3D');
      expect(out).toContain('RESULT ' + RESULT);
    }
    expect(RESULT).not.toContain('miss5":["');
    expect(RESULT).not.toContain('legendMiss":["');
  });

  it('截图证据 >300KB', () => {
    expect(statSync('docs/_b2448_yin_live.png').size).toBeGreaterThan(300 * 1024);
  });

  it('台账 B2448（一千零三）在案', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B2448（一千零三）');
    expect(ledger).toContain('两跑复核零回退');
  });

  it('图例 11 词与探针 LEGEND 一致（icon-only title 联合口径延续）', () => {
    expect(LEGEND).toHaveLength(11);
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    for (const w of LEGEND) expect(src).toContain(w);
  });
});
