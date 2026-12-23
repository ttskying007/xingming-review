/**
 * B4457 —— **道路：OSM × 影像 交叉校验**（水系/植被之外的最后一路）。
 *
 * 现状：`details.osmRoads`（OSM 矢量）与影像分析里的 `roads.totalSegments`（RGB 灰度线提取）
 * 各自独立存在，**从未互相校验**。而道路是形煞判据（路冲/反弓）的输入 —— 少了或多了都直接影响结论。
 *
 * 实测（2026-11-13，`/api/imagery/analyze` @z17/grid3，`roads.totalSegments`）：
 * ```
 * 西安市区 27（candidateRatio 0.247）｜ 汉阳陵 5（0.030）｜ 秦岭林区 0 ｜ 太湖水面 0
 * ```
 * 分离度很好（城市 ≫ 乡村 ≫ 无路），因此可用"影像路段数"给 OSM 道路做**存在性校验**。
 *
 * 判据（阈值来自上述实测，宁可粗也不误判）：
 *   · OSM 有路 & 影像 ≥3 段  ⇒ `confirm`（两源都有路）
 *   · OSM 有路 & 影像 1–2 段 ⇒ `partial`（影像检出偏少：树荫/窄路/影像时相，**不判成缺失**）
 *   · OSM 有路 & 影像 0 段   ⇒ `osm_only`（影像未见线状地物）
 *   · OSM 无路 & 影像 ≥10 段 ⇒ `imagery_only`（OSM 覆盖缺口 —— 城区最需警惕）
 *   · 其余                   ⇒ `both_sparse`（两源都少）
 * 影像不可用 ⇒ null（没有证据不下结论）。
 * **OSM 道路取数失败 ⇒ `osm_unavailable`**：`osmRoads.length === 0` 有两种含义
 * （"这一带确实没标路" / "我们没抓到"），把它们混成一个 `imagery_only` 会把
 * "通道降级"说成"地图覆盖缺口"（B4197 三态教训）。
 *
 * 为什么把 1–2 段单独分出 `partial`（第一版把它并进 `both_sparse`）：
 *   `both_sparse` 的文案是「两源道路都很少」，而实测 OSM 120 条 + 影像 2 段时那句话是**错的**
 *   —— 主语（谁少）与事实不符，正是 B4211 那类文案错位。
 */
export interface RoadCross {
  status: 'confirm' | 'partial' | 'osm_only' | 'imagery_only' | 'both_sparse' | 'osm_unavailable';
  osmRoads: number;
  imagerySegments: number;
  note: string;
}

export function crosscheckRoadsWithImagery(
  imagery: unknown,
  osmRoadCount: number,
  opts?: { osmRoadsUnavailable?: boolean; osmFailDetail?: string | null },
): RoadCross | null {
  const img = imagery as { roads?: { totalSegments?: number; candidateRatio?: number } } | null | undefined;
  const seg = typeof img?.roads?.totalSegments === 'number' && Number.isFinite(img.roads.totalSegments)
    ? img.roads.totalSegments : null;
  if (seg === null) return null;

  const osm = Math.max(0, Math.round(osmRoadCount));
  /**
   * 关键：**"OSM 没有路" 与 "OSM 没抓到路"** 必须先分开。
   * 实测（2026-11-13 17:0x 真机）：同一西安钟楼点位第一次 `osmRoads 0`（通道抽风），
   * 几分钟后同样请求 `osmRoads 727 / osmDegraded false` ⇒ 若不区分，报告会写
   * 「地图可能存在覆盖缺口，路冲/反弓判据可能漏判」—— 而真实原因是**我们没抓到**。
   */
  if (opts?.osmRoadsUnavailable) {
    return {
      status: 'osm_unavailable', osmRoads: osm, imagerySegments: seg,
      note: `本次 OSM 道路取数失败${opts.osmFailDetail ? `（${opts.osmFailDetail}）` : ''}：影像检出 ${seg} 段，但无法判断是地图漏标还是我们没抓到，建议稍后重试`,
    };
  }
  if (osm > 0 && seg >= 3) {
    return {
      status: 'confirm', osmRoads: osm, imagerySegments: seg,
      note: `两源一致：OSM ${osm} 条道路，影像检出 ${seg} 段线状地物`,
    };
  }
  if (osm > 0 && seg > 0 && seg < 3) {
    return {
      status: 'partial', osmRoads: osm, imagerySegments: seg,
      note: `OSM 有 ${osm} 条道路，影像仅检出 ${seg} 段——偏少但非零（树荫遮挡/道路窄于 12m/影像时相），不据此判缺失`,
    };
  }
  if (osm > 0 && seg === 0) {
    return {
      status: 'osm_only', osmRoads: osm, imagerySegments: seg,
      note: `OSM 有 ${osm} 条道路，但影像未检出线状地物——可能树荫遮挡/道路过窄（<12m）/影像时相，建议实地核验`,
    };
  }
  if (osm === 0 && seg >= 10) {
    return {
      status: 'imagery_only', osmRoads: osm, imagerySegments: seg,
      note: `影像检出 ${seg} 段道路，而 OSM 无道路标注——地图可能存在覆盖缺口（城区最需警惕），路冲/反弓判据可能漏判`,
    };
  }
  return {
    status: 'both_sparse', osmRoads: osm, imagerySegments: seg,
    note: `两源道路都很少（OSM ${osm} 条 / 影像 ${seg} 段），一致判定为路网稀疏`,
  };
}
