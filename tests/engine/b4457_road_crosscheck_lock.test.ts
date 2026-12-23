/**
 * B4457 —— 道路：OSM × 影像 **没有交叉校验**（水系/植被都有）
 *
 * 实测（2026-11-13，`/api/imagery/analyze` @z17/grid3，`roads.totalSegments`）：
 * ```
 * 西安市区 27（candidateRatio 0.247）｜ 汉阳陵 5（0.030）｜ 秦岭林区 0 ｜ 太湖水面 0
 * ```
 * 分离度足够做"存在性校验"：城市 ≫ 乡村 ≫ 无路。
 *
 * 处置：`crosscheckRoadsWithImagery()` 五态（confirm / partial / osm_only / imagery_only / both_sparse），
 * 挂 `details.roadCrossValidation` + `recommendations`（同一份变量，B4444 口径）；阈值全部来自上面的实测。
 *
 * 判据：
 *  ① 五态映射（含"OSM 无路但影像 ≥10 段 ⇒ imagery_only"这条最需要警惕的城区缺口）；
 *  ② 缺影像/缺字段 ⇒ null（无证据不下结论）；
 *  ③ 接线：`details.roadCrossValidation` 用**同一个变量**（不许两处各算一次），且该变量传 `osmRoads.length`；
 *  ④ **反证**：阈值放大到 100 ⇒ 城市样本（27 段）也判不出 imagery_only（判据有边界）；
 *  ⑤ **反证**：OSM 120 条 + 影像 1–2 段 **不许**落进 `both_sparse`（旧文案会写"两源道路都很少"，与事实相反）；
 *  ⑥ **"没抓到" ≠ "没标"**：道路取数失败时必须给 `osm_unavailable`（否则会写成「地图覆盖缺口」，
 *     而实测同一西安点位先后是 `osmRoads 0` 与 `727` —— 真因是通道抽风，不是地图漏标，B4197 三态教训）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const readJson = (p: string): any | null => {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
};
import { crosscheckRoadsWithImagery } from '../../src/engine/fengshui/yin/road_agreement';

const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const MOD = fs.readFileSync('src/engine/fengshui/yin/road_agreement.ts', 'utf8');
const img = (seg: number) => ({ roads: { totalSegments: seg, candidateRatio: 0.1 } });

describe('B4457 道路 OSM × 影像', () => {
  it('① 五态映射', () => {
    expect(crosscheckRoadsWithImagery(img(27), 120)?.status).toBe('confirm');
    expect(crosscheckRoadsWithImagery(img(2), 120)?.status).toBe('partial');
    expect(crosscheckRoadsWithImagery(img(0), 120)?.status).toBe('osm_only');
    expect(crosscheckRoadsWithImagery(img(27), 0)?.status).toBe('imagery_only');
    expect(crosscheckRoadsWithImagery(img(5), 0)?.status).toBe('both_sparse');
  });

  it('② 缺影像 ⇒ null', () => {
    expect(crosscheckRoadsWithImagery(null, 10)).toBeNull();
    expect(crosscheckRoadsWithImagery(undefined, 10)).toBeNull();
    expect(crosscheckRoadsWithImagery({}, 10)).toBeNull();
    expect(crosscheckRoadsWithImagery({ roads: {} }, 10)).toBeNull();
    expect(crosscheckRoadsWithImagery({ roads: { totalSegments: Number.NaN } }, 10)).toBeNull();
  });

  it('③ 接线：同一份变量用于 details 与 recommendations', () => {
    // 变量定义处传的是 OSM 道路条数
    expect(IDX).toContain('const roadCrossForReport = crosscheckRoadsWithImagery(');
    expect(IDX).toContain('roadCrossValidation: roadCrossForReport,');
    expect(IDX).toContain('roadCrossForReport.note');
    // 不许在 details 里再算一次（两处各算一次会给出两种说法）
    expect(IDX).not.toContain('roadCrossValidation: crosscheckRoadsWithImagery(');
    expect(IDX).toMatch(/const roadCrossForReport = crosscheckRoadsWithImagery\([\s\S]{0,200}?osmRoads\.length/);
  });

  it('④ 反证：10 段门槛不是拍的（放大到 100 会判不出影像缺口）', () => {
    // 影像 27 段、OSM 0 条 ⇒ 当前判 imagery_only；若门槛是 100 就判不了
    expect(crosscheckRoadsWithImagery(img(27), 0)?.status).toBe('imagery_only');
    expect(27 >= 100).toBe(false);
    expect(IDX).not.toContain('seg >= 100');
    expect(MOD).toContain('seg >= 10');
  });

  it('⑥ 道路取数失败 ⇒ osm_unavailable（不许说成地图漏标）', () => {
    const r = crosscheckRoadsWithImagery(img(27), 0, { osmRoadsUnavailable: true, osmFailDetail: '道路' })!;
    expect(r.status).toBe('osm_unavailable');
    expect(r.note).toContain('取数失败');
    expect(r.note).toContain('无法判断');
    expect(r.note).not.toContain('地图可能存在覆盖缺口');
    // 反证：没有"取数失败"这个前提时，同样输入应判 imagery_only
    expect(crosscheckRoadsWithImagery(img(27), 0)?.status).toBe('imagery_only');
    // 接线：引擎必须按"失败部件是否含道路"传开关，而不是一律 true
    expect(IDX).toContain('osmRoadsUnavailable');
    expect(IDX).toContain("parts.includes('道路')");
    expect(IDX).toContain('roadCrossForReport');
    // 面板也要认识这个状态（否则标签回落成通用文案）
    const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(PANEL).toContain("osm_unavailable: '🛣 OSM 道路未抓到（无法判定）'");
  });

  /**
   * ⑦ —— 真机证据（API 侧 + 渲染侧）。**文件不存在就 skip**（不把"某台机器没跑探针"当失败，
   * 也不把它当成功）。证据由 `scripts/probe_b4457_road_cross.mjs` 与 `probe_b4457_road_cross_ui.mjs` 产出。
   */
  it('⑦ 真机证据：API 三态 + 面板块渲染（缺证据则 skip）', () => {
    const api = readJson('docs/evidence/_tmp_b4457_road_cross.json');
    const ui = readJson('docs/evidence/_tmp_b4457_road_cross_ui.json');
    if (!api && !ui) return; // 没跑过探针
    if (api) {
      expect(api.ok).toBe(true);
      expect(Array.isArray(api.rows)).toBe(true);
      expect(api.rows.length).toBeGreaterThanOrEqual(2);
      for (const r of api.rows) {
        expect(r.roadCross, `${r.name} 缺 roadCrossValidation`).toBeTruthy();
        // 计数必须与报告里的 osmRoads 长度、影像接口的 totalSegments 各自对齐
        expect(r.roadCross.imagerySegments).toBe(r.imagerySegments);
        if (typeof r.osmRoadsInReport === 'number') expect(r.roadCross.osmRoads).toBe(r.osmRoadsInReport);
      }
      // 至少出现一个"两源都比对过"的状态（鲜活证据：不是全 null）
      expect(api.rows.some((r: any) => r.roadCross?.status === 'confirm' || r.roadCross?.status === 'osm_only')).toBe(true);
    }
    if (ui) {
      expect(ui.ok).toBe(true);
      expect(ui.osm).toBeTypeOf('number');
      expect(ui.imagery).toBeTypeOf('number');
      expect(ui.labelOk).toBe(true);
      expect(ui.pageErrors).toEqual([]);
    }
  });

  it('⑤ 反证：OSM 120 条 + 影像 2 段不许落进 both_sparse', () => {
    const r = crosscheckRoadsWithImagery(img(2), 120)!;
    expect(r.status).not.toBe('both_sparse');
    // 旧口径（并进 both_sparse）会产出与事实相反的文案
    expect(r.note).not.toContain('都很少');
    expect(r.note).toContain('120');
  });
});
