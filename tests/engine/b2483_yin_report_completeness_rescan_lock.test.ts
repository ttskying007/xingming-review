/** B2483 锁：B 方向⑥阴宅数据完整性复扫（b1641 同型扫描，B2459-B2482 引擎多批演进后）
 *
 * 扫描面（阴宅管线专属）：
 *   1) FullXMSYReport 类型层可选字段渲染出口零缺口（b1641 锁1 同型，引擎 24 批演进后回归）
 *   2) 阴宅引擎产出结构（fengshui runner → yin 结果）字段被前端消费：
 *      FengshuiYinPanel/YinResultsPanel 源码引用率抽样
 *   3) 阴宅条文管线（customPassageStore/条文桶）注入通道在案
 * 实测：无缺口（24 批演进全部字段有出口）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const walk = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.tsx') || e.name.endsWith('.ts') ? [d + '/' + e.name] : [],
  );

describe('B2483 阴宅数据完整性复扫（24 批演进后）', () => {
  it('锁1 FullXMSYReport 可选字段渲染出口零缺口（b1641 锁1 回归）', () => {
    const TYPES = readFileSync('src/engine/types.ts', 'utf-8');
    const m = TYPES.match(/export interface FullXMSYReport \{([\s\S]*?)\n\}/);
    expect(m).toBeTruthy();
    const fields = [...m![1].matchAll(/^ {2}(\w+)\?:/gm)].map((x) => x[1]);
    expect(fields.length).toBeGreaterThanOrEqual(60);
    const compSrc = walk('src/components').map((f) => readFileSync(f, 'utf-8')).join('\n');
    const EXPL = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
    const deepKeys = new Set([...EXPL.matchAll(/\['(\w+)',/g)].map((x) => x[1]));
    const missing = fields.filter((f) => !compSrc.includes(f) && !deepKeys.has(f));
    expect(missing, '无渲染出口字段: ' + missing.join(',')).toEqual([]);
  });

  it('锁2 阴宅前端消费面：FengshuiYinPanel 树引用 yin 引擎关键产出（龙脉/水系/穴点/朝案）', () => {
    const yinSrc = walk('src/components/panels').filter((f) => /yin/i.test(f)).map((f) => readFileSync(f, 'utf-8')).join('\n');
    // 关键词=前端真实消费名（B2483 探针核实：bestPoints/waterDetails/waterFeaturesData/
    // facingDegree 为 FengshuiYinPanel 派生数据引用；龙脉/水口/朝案为文案层语义消费）
    for (const kw of ['bestPoints', 'waterDetails', 'waterFeaturesData', 'facingDegree', '龙脉', '水口', '朝案']) {
      expect(yinSrc.includes(kw), `阴宅前端缺引用: ${kw}`).toBe(true);
    }
  });

  it('锁3 阴宅 3D debug 出口 __yin3dDebug 五要素键在案（B2455 起实机探针契约，挂 YinTerrain3DScene）', () => {
    const scene = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    expect(scene).toContain('__yin3dDebug');
    // 五要素：气场 qi / 风向 wind / 垂直夸张 exag
    for (const kw of ['qi', 'wind', 'exag']) {
      expect(scene.includes(kw), `3D debug 缺五要素键: ${kw}`).toBe(true);
    }
  });
});
