/**
 * B3484 — 响应瘦身：`astrometricData.bazi.ancientReadings` 与 `baziChart` 是同一份断语库
 * （实测 887 条 / 10.5MB），整盘响应因此 41.1MB —— 前端唯一消费点是 `report.baziChart`。
 *
 * 实测：/api/analyze 响应 total 41,107,057 B，其中
 *   astrometricData 10,537,980（`astrometricData.bazi.ancientReadings` 10,491,646 = 25.5%）
 *   baziChart       10,501,980（`baziChart.ancientReadings` 同一份内容）
 * 即同一份 10.5MB 断语在响应里出现两次。
 *
 * 处置：**仅在响应序列化时**把 `astrometricData.bazi.ancientReadings` 摘掉（服务端缓存仍保留全量），
 * 前端需要断语时一律读 `report.baziChart.ancientReadings`（grep 全仓组件层：无一处从
 * `astrometricData.bazi` 读 ancientReadings）。
 *
 * 安全边界：只摘这一个字段；`baziChart`、`periodReading`、`lifecycleReport` 等一律不动。
 */

type AnyRecord = Record<string, unknown>;

/** 摘掉 `astrometricData.bazi.ancientReadings`，其余原样（不可变，不改入参） */
export function slimReportForResponse<T>(report: T): T {
  const r = report as unknown as AnyRecord | null | undefined;
  if (!r || typeof r !== 'object') return report;
  const astro = r.astrometricData as AnyRecord | undefined;
  const bazi = astro?.bazi as AnyRecord | undefined;
  if (!astro || !bazi || !('ancientReadings' in bazi)) return report;

  const { ancientReadings: _dropped, ...slimBazi } = bazi;
  return {
    ...r,
    astrometricData: { ...astro, bazi: slimBazi },
  } as unknown as T;
}

/** 供测试：被摘掉的字节数（估算，用于断言瘦身幅度） */
export function droppedAncientReadingsBytes(report: unknown): number {
  const r = report as AnyRecord | null | undefined;
  const bazi = r?.astrometricData ? ((r.astrometricData as AnyRecord).bazi as AnyRecord | undefined) : undefined;
  const arr = bazi?.ancientReadings;
  return arr === undefined ? 0 : JSON.stringify(arr).length;
}

/** B3582：`baziChart.ancientReadings` 也摘（默认摘，可用 `?include=readings` 要回全量） */
export interface SlimOptions {
  /** true = 保留 baziChart.ancientReadings（老客户端/调试/导出需要全量断语时） */
  keepBaziReadings?: boolean;
}

/**
 * B3582 — 再瘦 8.2MB：`baziChart.ancientReadings` 在**客户端其实没有任何读取方**。
 *
 * 实测（1984-12-02 命例，本地 dist）：
 *   响应 total 19.46MB；`baziChart` 8.24MB，其中 `ancientReadings` **8,232,133 B / 915 条**
 *   （`sourcePassages` 占 6.93MB、`enrichedText` 1.03MB、`reading` 0.23MB）。
 * 而全仓 `grep ancientReadings` 只有两处：引擎内部生成 + `CaseComparisonView`——
 * **后者用的是自己 `calculateBazi()` 现算的 chart**（`runSystemAnalysis` 内），并非响应里的这份。
 * 即：这 8.2MB 是**纯载荷**。
 *
 * 处置：默认摘掉；显式 `keepBaziReadings` 时才保留（导出/AI 侧不受影响——服务端缓存里始终是全量）。
 * 动机与安全边界同 B3484：**只在序列化时摘**，不改引擎、不改缓存。
 */
export function slimReportForResponseWith<T>(report: T, opts: SlimOptions = {}): T {
  // B3593 修：`keepBaziReadings` 的语义是"要回全量"，所以必须**先**直接返回原报告——
  // 原先先跑 `slimReportForResponse()`（固定摘 astrometricData.bazi.ancientReadings）再早退，
  // 结果 `?include=readings` 只保留 `baziChart.ancientReadings`，另一处断语仍被摘掉：
  // 名为"全量"、实则半量（历史取全文 / 导出对齐时会被误读成"这批数据本来就缺"）。
  if (opts.keepBaziReadings) return report;
  const base = slimReportForResponse(report) as unknown as AnyRecord | null | undefined;
  if (!base || typeof base !== 'object') return report;
  const chart = base.baziChart as AnyRecord | undefined;
  if (!chart || !('ancientReadings' in chart)) return base as unknown as T;
  const { ancientReadings: _dropped, ...slimChart } = chart;
  return { ...base, baziChart: slimChart } as unknown as T;
}

/** 供测试：`baziChart.ancientReadings` 的字节数（估算瘦身幅度） */
export function droppedBaziReadingsBytes(report: unknown): number {
  const r = report as AnyRecord | null | undefined;
  const arr = (r?.baziChart as AnyRecord | undefined)?.ancientReadings;
  return arr === undefined ? 0 : JSON.stringify(arr).length;
}
