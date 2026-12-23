/**
 * B5437 —— 水口按当前候选穴：bestPoints[i].waterGateInfo 位置各不相同
 *
 * 真报告 5 个候选水口坐标分别为 …4440 / …5365 / …5597 / …4469 / …4237；
 * 顶层 details.waterGateInfo 只是 bestPoints[0] 投影，面板却只读顶层。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { readFileSync } from 'node:fs';

describe('B5437 水口按当前穴', () => {
  it('① 派生层 activePoint.waterGateInfo 优先', () => {
    const src = readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('const activeWaterGate');
    expect(src).toContain('activePoint ? activeWaterGate : mainResult?.details?.waterGateInfo');
  });

  it('② 真报告候选水口坐标存在差异（现场留证）', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const d = JSON.parse(fs.readFileSync(ev, 'utf8')).report.results[0].details;
    const pos = d.bestPoints.map((p: any) => p.waterGateInfo?.position?.[1]);
    expect(new Set(pos).size).toBeGreaterThan(1);
  });
});
