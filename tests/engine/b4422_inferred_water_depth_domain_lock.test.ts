/**
 * B4422 —— 「DEM 推演水系应走谷底」在**平原**上没有鉴别力（n=25 实测）
 *
 * B4407 给了 `crossSectionDepth()`（>0 谷底 / ≈0 坡面 / <0 脊），当时只有 1 条 `dem_inferred`
 * 样本（秦始皇陵 −0.53m），**不足以给结论**。本批把审计工具加了证据落点开关（`ACCURACY_OUT`），
 * 连跑 3 座平原/塬上陵，攒到 **n=25**：
 *
 * ```
 * 唐乾陵            water 14 ｜ osm 6 ｜ inferred 8 ｜ depthMed −0.005m ｜ 正占比 5.5%
 * 宋陵（巩义皇陵群）  water 10 ｜ osm 2 ｜ inferred 8 ｜ depthMed −0.007m ｜ 正占比 7.4%
 * 汉茂陵            water 15 ｜ osm 7 ｜ inferred 8 ｜ depthMed −0.007m ｜ 正占比 7.4%
 * 秦始皇陵（山地）   water 82 ｜ osm 81｜ inferred 1 ｜ depthMed −0.53m   ｜ 正占比 28.6%
 * ```
 * ⇒ 平原上 `dem_inferred` 的谷深**恒≈0**（毫米级），**不能**用它判"推演水系不对"
 *   —— 与 B4164（平原的水系是汇流累积，不必落在深切谷底）同族。
 *   山地那条 −0.53m 仍是**单样本**，继续挂账。
 *
 * 判据：
 *  ① 审计工具支持 `ACCURACY_OUT`（多地块连跑不互相覆盖，B3839b）；
 *  ② 三份平原证据若存在：`dem_inferred.n >= 8` 且 `|depthMedian| < 0.05`、正占比 <20%
 *     （这条把"平原≈0"钉住；若哪天推演水系真的变了，锁会红）；
 *  ③ 数据同时保留 osm 对照（同一地块的实测河道），避免"只有一类来源"看不出差别。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TOOL = fs.readFileSync('scripts/audit_yin3d_element_accuracy.mjs', 'utf8');

describe('B4422 推演水系谷深的适用域', () => {
  it('① 审计工具支持证据落点开关（多地块连跑各自一份）', () => {
    expect(TOOL).toContain('ACCURACY_OUT');
    expect(TOOL).toContain('const OUT = process.env.ACCURACY_OUT');
  });

  it('② 平原证据：dem_inferred n≥8 且谷深≈0（|中位| < 0.05m，正占比 <20%）', () => {
    const files = ['汉茂陵', '唐乾陵', '宋陵（巩义皇陵群）'].map((t) => `docs/evidence/_tmp_b4422_acc_${t}.json`);
    const present = files.filter((f) => fs.existsSync(f));
    if (present.length === 0) return;   // 证据未随仓库提供时不判
    for (const f of present) {
      const j = JSON.parse(fs.readFileSync(f, 'utf8'));
      const by = j.water?.bySource ?? {};
      const inf = by.dem_inferred ?? {};
      expect(inf.n, `${f} inferred 样本数`).toBeGreaterThanOrEqual(8);
      expect(Math.abs(Number(inf.depthMedian)), `${f} 谷深中位应≈0`).toBeLessThan(0.05);
      expect(Number(inf.depthPosPct), `${f} 正占比`).toBeLessThan(0.2);
      // 对照：同地块有 osm 实测水
      expect(by.osm?.n, `${f} 应有 osm 对照`).toBeGreaterThanOrEqual(2);
    }
  });
});
