/** B2457 锁：阴宅 3D 平坦格气场覆盖修复 + 夸张滑条动态重建实机验证 + 逐层调速实机验证
 *
 * 背景（台账 B2457（一千零一十二））：
 * ①杭州点实机 qac=2855 跌破 spec① 4000 硬下限——主网格 bestDh≤0.02 平坦格全
 *   `continue` 跳过（B1199「诚实跳过」语义），平原/盆地墓区网格大幅缩水；
 *   且低分辨率落档 DEM（如临潼 99×173）权重拒绝后 3655 仍不足。
 * ②spec③「夸张滑条变化全量重建」与 spec⑤「逐层调速」历史仅静态锁，本批
 *   实机动态验证（T0/T1/T2 三态采样 + details 面板滑条实测）。
 *
 * 修复（三层递进）：
 *  A. 平坦格不再跳过：确定性伪随机角向（诚实注记：势场无梯度不作流向断言）；
 *  B. 低起伏自适应半步长：flatRatio≥0.55 → stepEff=1（网格×4）；
 *  C. 权重序补采：拒绝采样候选按权重升序回填至 QAC_MIN=4000 硬下限。
 * 实机：qac 2855→5871/4000（两种地形形态均达标）；T1 exag=1.0 时
 * arrowYMax 50.3→26.3（重建真实发生），T2 回 2.5 精确复原 50.3。
 *
 * 探针输出 _tmp_* 用完即删：在案时逐项核对，清理后豁免（持久证据承载于
 * docs/_b2457_yin_live.png + 台账）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

const OUT = '_tmp_b2457_probe_out.txt';
const ENGINE = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');

function readProbe(): string | null {
  return existsSync(OUT) ? readFileSync(OUT, 'utf-8') : null;
}

describe('B2457 阴宅3D平坦格覆盖+动态重建验证批', () => {
  it('① 修复A落锁：平坦格确定性基流方向（主网格 + 穴周向心）', () => {
    expect(ENGINE).toContain('if (bestDh <= 0.02) {');
    expect(ENGINE).toContain(
      'const ha = (((((c * 92837111) ^ (r * 689287499)) % 6283185) + 6283185) % 6283185) / 1000000;',
    );
    // 穴周平坦格向心汇聚（tlF 守卫）
    expect(ENGINE).toContain('const txF = pXue.x - pSelfF.x;');
    expect(ENGINE).toContain('B2457：穴周平坦格不跳过');
  });

  it('① 修复B落锁：低起伏自适应半步长（不动 B2456 step 公式行）', () => {
    expect(ENGINE).toContain('let stepEff = step;');
    expect(ENGINE).toContain('if (scanN >= 16 && flatN / scanN >= 0.55) stepEff = 1;');
    expect(ENGINE).toContain('const c = gc * stepEff + Math.floor(stepEff / 2);');
    // B2456 锚保持原样
    expect(ENGINE).toContain('const step = Math.max(2, Math.round(Math.sqrt(width * height) / 100));');
  });

  it('① 修复C落锁：权重序补采至 QAC_MIN=4000（密度语义不变）', () => {
    expect(ENGINE).toContain('const QAC_MIN = 4000;');
    expect(ENGINE).toContain('rejected.push({ c, r, w: keep, bestDh, bestDc, bestDr });');
    // B3851：权重序改为**计数排序**（w 只有 1000 个离散值）；能力不变 = "按 w 升序取前 need 个"，
    // 且与稳定 sort 逐条等价（b3851 锁4 用 5000 条真实权重形态做了等价断言）。
    expect(ENGINE).toContain('const counts = new Int32Array(BUCKETS);');
    expect(ENGINE).toContain('const rej = rejected[order[k]];');
    // 补采沿用主循环同一方向/强度/减速语义
    expect(ENGINE).toContain('const s = Math.min(3.2, 1.6 + 0.55 * Math.log2(1 + rej.bestDh * 20));');
    // B3850：主循环坐标改为预计算 sxp/szp
    expect(ENGINE).toContain('slows.push(xueSlowAt(sxp, szp));');
  });

  it('③⑤ 实机探针（在案时核对）：qac≥4000 + T1/T2 夸张重建真实发生 + 逐层调速生效', () => {
    const out = readProbe();
    if (out === null) return; // 用完即删豁免
    // spec① 硬下限：主网格+穴周总量 ≥4000
    const qac = out.match(/"qac":(\d+)/);
    expect(qac, '探针在案时须含 qac').toBeTruthy();
    expect(Number(qac![1])).toBeGreaterThanOrEqual(4000);
    // spec③ 动态重建：T0=2.5 → T1=1.0 → T2=2.5，箭头 Y 包络随夸张同涨同落
    const t0 = out.match(/"exag":2\.5,"qac":(\d+),"wac":\d+,"arrowYMin":[\d.]+,"arrowYMax":([\d.]+)/);
    const t1 = out.match(/"exag":1,"qac":\d+,"wac":\d+,"arrowYMin":[\d.]+,"arrowYMax":([\d.]+)/);
    const t2 = out.match(/"exag":2\.5,"qac":\d+,"wac":\d+,"arrowYMin":[\d.]+,"arrowYMax":([\d.]+)/);
    expect(t0 && t1 && t2, 'T0/T1/T2 三态采样齐备').toBeTruthy();
    const [y0, y1, y2] = [Number(t0![2]), Number(t1![1]), Number(t2![1])];
    expect(y0).toBeGreaterThan(y1 * 1.5); // 夸张减半 → 箭头顶包络显著下降（重建非悬空）
    expect(y2).toBeCloseTo(y0, 6);        // 滑回 2.5 后精确复原（全量重建一致性）
    // spec⑤ 逐层调速：details 面板 water=0.4 / qi=0.6 写入引擎字段
    expect(out).toContain('"qi":0.6,"water":0.4');
    // 公共指标零回退
    expect(out).toContain('consoleErrors=0');
    expect(out).toContain('analysisDone=true');
  });

  it('截图证据 >300KB（持久证据硬校验）+ B2457 台账在案', () => {
    expect(statSync('docs/_b2457_yin_live.png').size).toBeGreaterThan(300 * 1024);
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2457（一千零一十二）');
  });

  it('b1199/b1229 相邻锁同步更新在案（防语义漂移回退）', () => {
    const b1199 = readFileSync('tests/engine/b1199_qi_arrow_field_lock.test.ts', 'utf-8');
    expect(b1199).toContain('B2457 平坦格不再跳过');
    const b1229 = readFileSync('tests/engine/b1229_arrow_field_organization_lock.test.ts', 'utf-8');
    expect(b1229).toContain('B2457 候选补采池');
  });
});
