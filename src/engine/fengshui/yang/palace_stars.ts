/**
 * 玄空九宫星提取（**单一真源**）
 *
 * B4862 —— **两处实现都读错了字段名，导致门店/居家的"九宫飞星"永远走伪默认盘**：
 *
 * | 位置 | 错在哪 |
 * |---|---|
 * | `shop_layout_engine.extractPalaceStars` | 读 `report.schoolResults`（**实际字段是 `report.results`**）+ 读 `details.flyingStars.palaces`（**实际是 `details.chart.palaces`**）+ 无 `direction→宫号` 映射 |
 * | `residential_layout_engine.extractPalaceStars` | 已按 `direction` 映射（B1394），但**仍读 `report.schoolResults`** ⇒ 同样永远走兜底 |
 *
 * 后果（本次实测）：子山午向 2020 / 卯山酉向 2010 / 酉山卯向 2023 三家门店
 * 的 `cashRegister` 位置**完全相同**（`x 8.33 / y 0.8 / z 1.33`），
 * `recommendations` 前三条也完全相同（"收银台置于坤位""中宫二黑""艮位五黄"）——
 * 因为都在用同一个伪默认盘。
 *
 * 本模块收敛两份实现，并**暴露 `fallback` 标记**供调用方留痕（B3858：兜底可以有，静默不行）。
 */

/** 洛书九宫：方位名 → 宫号（1 坎北 … 9 离南；**中宫 5 不在表内**，因为它不是方位） */
export const DIR_TO_PALACE_ID: Record<string, number> = {
  '北': 1, '西南': 2, '东': 3, '东南': 4, '西北': 6, '西': 7, '东北': 8, '南': 9,
};

/** 宫名（`乾宫` 等）→ 宫号，供只有 `position` 没有 `direction` 的盘使用 */
export const PALACE_NAME_TO_ID: Record<string, number> = {
  '坎宫': 1, '坤宫': 2, '震宫': 3, '巽宫': 4, '中宫': 5, '乾宫': 6, '兑宫': 7, '艮宫': 8, '离宫': 9,
};

export interface PalaceStars {
  mountain: number;
  facing: number;
  period: number;
}

export interface PalaceStarsResult {
  stars: Record<number, PalaceStars>;
  /**
   * `true` = 没拿到真飞星盘，用的是**伪默认盘**（`mountain=((i+2)%9)+1` 等）。
   * 调用方**必须**把它写进返回值并在 UI/建议里提示 —— 否则"所有门店建议一样"会被当成正常。
   */
  fallback: boolean;
  /** 真盘的来源（`chart` / `flyingStars`），兜底时为 null */
  source: 'chart' | 'flyingStars' | null;
}

/**
 * 从阳宅报告里取玄空九宫星。
 *
 * 字段名按**当前类型契约**：`report.results[].school` + `details.chart.palaces`。
 * 同时保留 `details.flyingStars.palaces` 与 `report.schoolResults` 两条兼容路径
 * （历史 mock / 旧测试用这两种形状），但**真实报告永远走第一条**。
 */
export function extractPalaceStarsDetailed(report: unknown): PalaceStarsResult {
  const r = report as {
    results?: Array<{ school?: string; details?: Record<string, unknown> }>;
    schoolResults?: Array<{ school?: string; details?: Record<string, unknown> }>;
  } | null | undefined;

  /**
   * B4870 —— **空数组不能当作"有值"**：`r.results ?? r.schoolResults` 在
   * `results: []`（旧 mock 的形态）时会取到空数组、直接跳过 `schoolResults`
   * ⇒ 兼容路径失效（B1388 的两条几何锁就是这样红的）。
   */
  const list = (r?.results && r.results.length > 0 ? r.results : r?.schoolResults) ?? [];
  const xuankong = list.find((x) => x?.school === 'xuankong');
  const details = (xuankong?.details ?? {}) as {
    chart?: { palaces?: Array<Record<string, unknown>> };
    flyingStars?: { palaces?: Array<Record<string, unknown>> };
  };

  const palaces = (details.chart?.palaces && details.chart.palaces.length > 0 ? details.chart.palaces : details.flyingStars?.palaces);
  const source: PalaceStarsResult['source'] = details.chart?.palaces ? 'chart'
    : details.flyingStars?.palaces ? 'flyingStars'
      : null;

  const stars: Record<number, PalaceStars> = {};
  if (Array.isArray(palaces)) {
    for (const p of palaces) {
      const legacy = typeof p.id === 'number' ? p.id : typeof p.palaceId === 'number' ? p.palaceId : undefined;
      const pid = (legacy && legacy >= 1 && legacy <= 9)
        ? legacy
        : DIR_TO_PALACE_ID[String(p.direction ?? '')] ?? PALACE_NAME_TO_ID[String(p.position ?? '')];
      if (!pid) continue;
      stars[pid] = {
        mountain: Number(p.mountainStar) || 5,
        facing: Number(p.facingStar) || 5,
        period: Number(p.periodStar) || 8,
      };
    }
  }

  if (Object.keys(stars).length > 0) return { stars, fallback: false, source };

  // 伪默认八运盘（保留原公式，行为与历史一致；但**必须**被标记为 fallback）
  for (let i = 1; i <= 9; i++) {
    stars[i] = { mountain: ((i + 2) % 9) + 1, facing: ((i + 5) % 9) + 1, period: i };
  }
  return { stars, fallback: true, source: null };
}

/**
 * B4862 —— **取原始 palaces 数组**（供"到门星"这类需要 `direction` 的消费方）。
 *
 * `extractPalaceStarsDetailed` 把 palaces 折叠成 `Record<宫号, 三星>`，丢掉了方位名；
 * 而 `computeFlyingDoorTokens` 需要按大门所在墙的方位去查宫号。
 * 这里返回**原始数组 + fallback 标记**，避免消费方再各写一遍"找 xuankong、找 palaces"。
 */
export function getXuankongPalaces(report: unknown): { palaces: Array<Record<string, unknown>>; fallback: boolean } {
  const r = report as {
    results?: Array<{ school?: string; details?: Record<string, unknown> }>;
    schoolResults?: Array<{ school?: string; details?: Record<string, unknown> }>;
  } | null | undefined;
  /**
   * B4870 —— **空数组不能当作"有值"**：`r.results ?? r.schoolResults` 在
   * `results: []`（旧 mock 的形态）时会取到空数组、直接跳过 `schoolResults`
   * ⇒ 兼容路径失效（B1388 的两条几何锁就是这样红的）。
   */
  const list = (r?.results && r.results.length > 0 ? r.results : r?.schoolResults) ?? [];
  const xuankong = list.find((x) => x?.school === 'xuankong');
  const details = (xuankong?.details ?? {}) as {
    chart?: { palaces?: Array<Record<string, unknown>> };
    flyingStars?: { palaces?: Array<Record<string, unknown>> };
  };
  const palaces = (details.chart?.palaces && details.chart.palaces.length > 0 ? details.chart.palaces : details.flyingStars?.palaces);
  if (Array.isArray(palaces) && palaces.length > 0) return { palaces, fallback: false };
  return { palaces: [], fallback: true };
}

/** 同理：取 `bazhai` 插件产出的 `details.chart.stars`（方向→星名） */
export function getBazhaiChartStars(report: unknown): Record<string, string> | null {
  const r = report as {
    results?: Array<{ school?: string; details?: Record<string, unknown> }>;
    schoolResults?: Array<{ school?: string; details?: Record<string, unknown> }>;
  } | null | undefined;
  /**
   * B4870 —— **空数组不能当作"有值"**：`r.results ?? r.schoolResults` 在
   * `results: []`（旧 mock 的形态）时会取到空数组、直接跳过 `schoolResults`
   * ⇒ 兼容路径失效（B1388 的两条几何锁就是这样红的）。
   */
  const list = (r?.results && r.results.length > 0 ? r.results : r?.schoolResults) ?? [];
  const bazhai = list.find((x) => x?.school === 'bazhai');
  const stars = (bazhai?.details as { chart?: { stars?: Record<string, unknown> } } | undefined)?.chart?.stars;
  return stars && typeof stars === 'object' ? (stars as Record<string, string>) : null;
}
