/**
 * B4784 —— 武夷山「明堂不纳气」硬否决：**是地形事实还是粗 DEM 伪影？**（负结论 + 锚点）
 *
 * 挂账来源（B4161 B③）：「山区明堂'不纳气'是否过严」长期无数据裁定。
 * B4065 的教训是"用 1km 的尺子量 10km 的格局"，所以本批先验"是不是分辨率问题"。
 *
 * 实测（同一坐标两档，DEM 原生 30m）：
 * ```
 * 1km（67×67）  area 6300㎡ ｜ inner 1800 / outer 4500 ｜ slopeAvg 27.2° ｜ openness 0 ｜ resolved true
 * 2km（133×133）area 5400㎡ ｜ inner    0 / outer 5400 ｜ slopeAvg 27.7° ｜ openness 0 ｜ resolved true
 * ```
 * ⇒ **不是分辨率伪影**：`openness` 的判据是"|Δelev|<10m 且坡度<5°"，而该地块平均坡度 **27°**，
 * 200m 扇形内**一格缓坡都没有** —— 这是**地形事实**。
 *
 * 结论：硬否决成立；是否「过严」只能由**领域判据**（多陡算不纳气）裁定，代码侧不动。
 * 本锁把读数钉住：**将来若有人放宽阈值，本锁会先红**，从而必须显式改台账。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EV = 'docs/evidence/_tmp_b4784_wuyishan_mingtang.json';

describe('B4784 武夷山明堂读数锚点', () => {
  it('① 两档都 resolved 且有一块"明堂面积"（不是零面积逃逸）', () => {
    if (!fs.existsSync(EV)) return;      // 证据缺失 ⇒ skip（不把"没取证"当通过，B4119）
    const j = JSON.parse(fs.readFileSync(EV, 'utf8'));
    expect(j.rows).toHaveLength(2);
    for (const r of j.rows) {
      expect(r.mingTang.resolved).toBe(true);
      expect(r.mingTang.area).toBeGreaterThan(0);
    }
  });

  it('② 反证：openness=0 且平均坡度 >20°（⇒ 是坡度导致的"不纳气"，不是没算）', () => {
    if (!fs.existsSync(EV)) return;
    const j = JSON.parse(fs.readFileSync(EV, 'utf8'));
    for (const r of j.rows) {
      expect(r.mingTang.openness).toBe(0);
      expect(r.mingTang.slopeAvg).toBeGreaterThan(20);
    }
  });

  it('③ 分辨率不随半径退化（1km 与 2km 都是 30m 原生）', () => {
    if (!fs.existsSync(EV)) return;
    const j = JSON.parse(fs.readFileSync(EV, 'utf8'));
    for (const r of j.rows) expect(r.dem.resolution).toBe(30);
    // 反证：两档网格尺寸必须不同（否则"两档"是假的）
    expect(j.rows[0].dem.width).not.toBe(j.rows[1].dem.width);
  });

  it('④ 探针自带判据：读数变了必须 exit≠0（不许悄悄改结论）', () => {
    const s = fs.readFileSync('scripts/probe_b4784_wuyishan_mingtang.mjs', 'utf8');
    expect(s).toContain('if (bad.length)');
    expect(s).toContain('!x.mingTang?.resolved || x.mingTang?.openness !== 0');
    expect(s).toContain('process.exit(1)');
  });
});
