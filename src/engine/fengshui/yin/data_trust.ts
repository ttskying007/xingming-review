/**
 * B4444 —— **数据可信度总览**（把"四路证据各自的可信度"合成一句话 + 一个百分数）。
 *
 * 由来（用户重点）：OSM / DEM / 卫星影像的数据精度都不完美，交叉校验的真正产出不是分数，
 * 而是**"这次分析里，哪些结论可以当真、哪些需要实地核"**。此前这些信息散在
 * `dem.metadata` / `osmDegraded` / `waterCrossValidation` / `satelliteWaterCross` /
 * `satelliteVegetationCross` 五处，用户要自己去拼。
 *
 * 纯函数、**不改任何评分**；只做三件事：逐项定级 → 汇总 → 给出一句可执行的话。
 */

export type TrustLevel = 'high' | 'medium' | 'low';

export interface TrustItem {
  key: string;
  label: string;
  level: TrustLevel;
  /** 实测依据（含数字，便于核对） */
  detail: string;
}

export interface DataTrust {
  /** 综合等级：取所有分项里**最弱**的一档（木桶原则） */
  level: TrustLevel;
  /** 0–100 的可比分数（high=100/medium=60/low=25 的加权平均，权重按"对结论影响"） */
  score: number;
  items: TrustItem[];
  /** 一句话结论（直接可展示） */
  note: string;
}

const W: Record<string, number> = {
  dem: 30,
  osm: 25,
  waterCross: 20,
  satellite: 15,
  vegetation: 10,
};

const LV_SCORE: Record<TrustLevel, number> = { high: 100, medium: 60, low: 25 };

export function buildDataTrust(input: {
  /**
   * B4458 — 道路 OSM × 影像交叉（B4457 产出的 `details.roadCrossValidation`）。
   *
   * 为什么它要进总览：`osm.degraded` 只回答"抓没抓到"，不回答"抓到的是不是全"。
   * 实测（2026-11-13）：`imagery_only` 状态下 OSM 项仍报「high｜抓取正常」，
   * 而互校区正在说「影像见 33 段道路、OSM 无标注 ⇒ 路冲/反弓可能漏判」
   * —— 总览与互校**互相矛盾**，用户只会看总览。
   * 不新增权重项（道路属"地图要素"这一路），只在 OSM 项的定级与说明里体现。
   */
  roadCross?: { status?: string | null; osmRoads?: number | null; imagerySegments?: number | null } | null;
  dem?: {
    source?: string | null;
    /** 请求分辨率 */
    resolutionM?: number | null;
    /** B4445：有效分辨率（bbox 跨度/列数）——优先级高于请求值 */
    effectiveResolutionM?: number | null;
    degraded?: boolean;
    partialCoverage?: boolean;
  } | null;
  osm?: { degraded?: boolean | null; detail?: string | null } | null;
  waterCross?: { status?: string | null; medianNearestM?: number | null } | null;
  satelliteWater?: { status?: string | null; source?: string | null } | null;
  satelliteVegetation?: { status?: string | null; source?: string | null } | null;
} | null | undefined): DataTrust | null {
  if (!input) return null;
  const items: TrustItem[] = [];

  // ① DEM：源 / 分辨率 / 降级 / 缺块
  {
    const d = input.dem ?? {};
    const src = d.source ?? '未知源';
    /**
     * B4445：**按有效分辨率判级**（请求值可能因 gridCap/合成兜底而失真数倍）。
     * 实测：R=10km 合成兜底 30×30 ⇒ `resolution` 报 30m、实际 666m/格。
     */
    const eff = typeof d.effectiveResolutionM === 'number' && d.effectiveResolutionM > 0
      ? d.effectiveResolutionM
      : (typeof d.resolutionM === 'number' ? d.resolutionM : null);
    const req = typeof d.resolutionM === 'number' ? d.resolutionM : null;
    const res = eff === null ? '分辨率未知' : `${Math.round(eff)}m${req !== null && eff > req * 1.5 ? `（请求 ${Math.round(req)}m）` : ''}`;
    const synthetic = /synthetic|合成/i.test(src);
    let level: TrustLevel = 'high';
    if (synthetic) level = 'low';
    else if (d.degraded || d.partialCoverage) level = 'medium';
    else if (eff !== null && eff > 60) level = 'medium';
    items.push({
      key: 'dem',
      label: '高程（DEM）',
      level,
      detail: `${src}｜${res}${synthetic ? '｜**合成地形（非实测）**' : ''}${d.partialCoverage ? '｜上游瓦片缺块' : ''}`,
    });
  }

  // ② OSM：是否降级（降级 ⇒ 形煞类判据没有输入）+ B4458 道路互校（"抓到" ≠ "抓全"）
  {
    const o = input.osm ?? {};
    const degraded = o.degraded === true;
    let level: TrustLevel = degraded ? 'low' : o.degraded === false ? 'high' : 'medium';
    let detail = degraded
      ? `抓取降级${o.detail ? `（${o.detail}）` : ''} ⇒ 路/水/桥塔类形煞判据**缺少输入**，本次综合分可能偏高`
      : o.degraded === false
        ? '抓取正常'
        : '未记录抓取状态（旧报告）';

    const rc = input.roadCross ?? {};
    const rs = rc.status ?? null;
    const seg = typeof rc.imagerySegments === 'number' ? rc.imagerySegments : null;
    const roads = typeof rc.osmRoads === 'number' ? rc.osmRoads : null;
    if (rs === 'imagery_only') {
      // 影像见路而 OSM 无标注：覆盖缺口 ⇒ **不降级到 low**（数据源没问题，是"可能没标全"）
      if (level === 'high') level = 'medium';
      detail += `｜影像检出 ${seg ?? '?'} 段道路但 OSM 无标注 ⇒ 道路覆盖可能有缺口，路冲/反弓可能漏判`;
    } else if (rs === 'osm_unavailable') {
      // 道路没抓到 ⇒ 与"抓取降级"同性质：扣分类判据缺输入
      level = 'low';
      detail += `｜道路取数失败 ⇒ 路冲/反弓类判据缺少输入，本次综合分可能偏高`;
    } else if (rs === 'partial') {
      if (level === 'high') level = 'medium';
      detail += `｜影像仅检出 ${seg ?? '?'} 段道路（OSM ${roads ?? '?'} 条），两源偏弱一致`;
    } else if (rs === 'osm_only') {
      detail += `｜影像未检出线状地物（OSM ${roads ?? '?'} 条，可能树荫/窄路）`;
    } else if (rs === 'confirm') {
      detail += `｜影像两源印证（${seg ?? '?'} 段）`;
    } else if (rs === 'both_sparse') {
      detail += `｜两源道路均稀疏`;
    }

    items.push({ key: 'osm', label: '地图要素（OSM）', level, detail });
  }

  // ③ 水系 OSM×DEM 交叉
  {
    const w = input.waterCross ?? {};
    const st = w.status ?? null;
    const level: TrustLevel = st === 'aligned' ? 'high'
      : st === 'divergent' ? 'low'
        : st === 'partial' ? 'medium'
          : st === 'complementary' || st === 'single-source' ? 'medium'
            : 'medium';
    const med = typeof w.medianNearestM === 'number' ? `中位 ${w.medianNearestM}m` : '';
    items.push({
      key: 'waterCross',
      label: '水系交叉校验',
      level,
      detail: st === 'aligned' ? `两源印证（${med}）`
        : st === 'divergent' ? `两源不一致（${med}）⇒ 水上判据不可单独采信`
          : st === 'complementary' ? 'DEM 推演补盲（单源）'
            : st === 'single-source' ? '单源结论（另一源样本不足）'
              : st === 'insufficient' ? '样本不足，未校验'
                : '未校验',
    });
  }

  // ④ 卫星水体证据（NDWI → 影像 RGB）
  {
    const s = input.satelliteWater ?? {};
    const st = s.status ?? null;
    const src = s.source === 'imagery_rgb' ? '影像RGB' : s.source === 'ndwi' ? 'NDWI' : '卫星';
    /**
     * 判级口径：卫星是**可选增强**（B4203 分通道同一精神）——
     * "这次没拿到卫星证据"不等于"整体结论不可信"，故 `unavailable` 记 **medium**（缺一项旁证），
     * 而 `imagery_rgb` 是 RGB 启发式（非 NDWI 物理指数）⇒ 也记 medium。
     */
    const level: TrustLevel = st === 'confirm' ? (s.source === 'imagery_rgb' ? 'medium' : 'high')
      : st === 'unavailable' ? 'medium'
        : 'medium';
    items.push({
      key: 'satellite',
      label: '卫星水体证据',
      level,
      /**
       * B4449 —— 影像路径必须自曝残差：RGB 分类对**城区阴影/林冠**仍可能误判为水
       * （实测西安市区 water 38.4%、秦岭林区 15.5%），所以占比只能当**弱证据**。
       */
      detail: `${st === 'unavailable' ? '卫星源不可用（未参与校验）'
        : `${src}｜${st === 'confirm' ? '与 OSM 一致' : st === 'satellite_only' ? '卫星见水/OSM 缺失' : st === 'mismatch_osm_only' ? 'OSM 有水/卫星未见' : st === 'both_silent' ? '两源均未见水' : String(st)}`}${s.source === 'imagery_rgb' ? '；RGB 分类残差：城区阴影/林冠可能误判为水（占比仅作弱证据）' : ''}`,
    });
  }

  // ⑤ 卫星植被证据
  {
    const v = input.satelliteVegetation ?? {};
    const st = v.status ?? null;
    // 同上：植被证据缺失同样只降为 medium（可选增强）
    const level: TrustLevel = st === 'unavailable' ? 'medium' : st?.startsWith('confirm') ? (v.source === 'imagery_rgb' ? 'medium' : 'high') : 'medium';
    items.push({
      key: 'vegetation',
      label: '卫星植被证据',
      level,
      detail: st === 'unavailable' ? '植被源不可用（童山校验跳过）' : String(st),
    });
  }

  const totalW = items.reduce((a, it) => a + (W[it.key] ?? 10), 0);
  const score = Math.round(items.reduce((a, it) => a + LV_SCORE[it.level] * (W[it.key] ?? 10), 0) / Math.max(1, totalW));

  // 木桶：取最弱一档（"有一路不可信"就不该说整体可信）
  const order: TrustLevel[] = ['low', 'medium', 'high'];
  const level = order.find((lv) => items.some((it) => it.level === lv)) ?? 'high';

  const lows = items.filter((it) => it.level === 'low').map((it) => it.label);
  const meds = items.filter((it) => it.level === 'medium').map((it) => it.label);
  const note = level === 'high'
    ? `数据可信度 **${score}/100（高）**：${items.length} 路证据均未报降级，结论可直接采用`
    : level === 'low'
      ? `数据可信度 **${score}/100（低）**：${lows.join('、')}不可信 ⇒ 相关判据需实地或高清影像复核${meds.length ? `；另有 ${meds.length} 项为中等（${meds.join('、')}）` : ''}`
      : `数据可信度 **${score}/100（中）**：${meds.join('、')}为中等可信（单源/降级/近似），关键结论建议复核`;

  return { level, score, items, note };
}
