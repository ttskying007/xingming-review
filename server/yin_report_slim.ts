/**
 * B5696（复审 §08 弱网/大响应）—— **阴宅响应瘦身**（只在序列化时摘，缓存与引擎保持全量）。
 *
 * 实测（秦始皇陵，`/api/fengshui/yin` 响应 1.79 MB 未压缩）：
 *   `results[0].details.bestPoints[j].luopan.rings`     ≈ **89 KB × 5**
 *   `results[0].details.bestPoints[j].features.dragonVein` ≈ **72 KB × 5**
 * 两者 **全仓零读者**（`grep -rn "\.rings\b" src tests` 命中的都是 CFD 的 `field.rings`；
 *  `features.dragonVein` 无任何组件/导出读取；龙脉数据客户端读的是 `details.dragonVeins`）。
 * 摘掉后响应约 **−800 KB（−45%）**，弱网下行同步受益。
 *
 * 安全边界：只在响应序列化时浅拷贝摘字段（不改入参/不改缓存）；
 * `?include=fullYin=1` 时保留全量（调试/导出对照用）。
 */
type AnyRecord = Record<string, unknown>;

export interface YinSlimStats {
  droppedRings: number;
  droppedDragonVein: number;
  savedBytesApprox: number;
}

export function slimYinReportForResponse<T>(report: T, opts: { keepFull?: boolean } = {}): T {
  if (opts.keepFull) return report;
  const r = report as unknown as AnyRecord | null | undefined;
  if (!r || typeof r !== 'object') return report;
  const results = r.results;
  if (!Array.isArray(results)) return report;
  let changed = false;
  const slimResults = results.map((res) => {
    const rr = res as AnyRecord | undefined;
    const details = rr?.details as AnyRecord | undefined;
    const bp = details?.bestPoints;
    if (!details || !Array.isArray(bp)) return res;
    let bpChanged = false;
    const slimBp = bp.map((p) => {
      const pt = p as AnyRecord | undefined;
      if (!pt || typeof pt !== 'object') return p;
      let out = pt;
      const luopan = pt.luopan as AnyRecord | undefined;
      if (luopan && typeof luopan === 'object' && 'rings' in luopan) {
        const { rings: _rings, ...rest } = luopan;
        out = { ...out, luopan: rest };
        bpChanged = true;
      }
      const feats = (out.features ?? pt.features) as AnyRecord | undefined;
      if (feats && typeof feats === 'object' && 'dragonVein' in feats) {
        const { dragonVein: _dv, ...restF } = feats;
        out = { ...out, features: restF };
        bpChanged = true;
      }
      return out;
    });
    if (!bpChanged) return res;
    changed = true;
    return { ...(rr as AnyRecord), details: { ...details, bestPoints: slimBp } };
  });
  if (!changed) return report;
  return { ...(r as AnyRecord), results: slimResults } as unknown as T;
}

/** 供测试：估算摘掉的字节（只读） */
export function yinSlimSavedBytes(report: unknown): YinSlimStats {
  const r = report as AnyRecord | null | undefined;
  const results = Array.isArray(r?.results) ? (r!.results as AnyRecord[]) : [];
  let ringsBytes = 0, dvBytes = 0, ringsN = 0, dvN = 0;
  for (const res of results) {
    const bp = (res?.details as AnyRecord | undefined)?.bestPoints;
    if (!Array.isArray(bp)) continue;
    for (const p of bp) {
      const pt = p as AnyRecord | undefined;
      const rings = (pt?.luopan as AnyRecord | undefined)?.rings;
      if (rings !== undefined) { ringsBytes += JSON.stringify(rings).length; ringsN += 1; }
      const dv = (pt?.features as AnyRecord | undefined)?.dragonVein;
      if (dv !== undefined) { dvBytes += JSON.stringify(dv).length; dvN += 1; }
    }
  }
  return { droppedRings: ringsN, droppedDragonVein: dvN, savedBytesApprox: ringsBytes + dvBytes };
}
