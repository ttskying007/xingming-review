/**
 * 坐向 ↔ 水口方位 一致性核验（B1037）
 *
 * 形法通说（古籍常见判读，非本系统独创）：
 *   · 水口以在**下手方**（去水一侧、向首之左右）为常，且宜**关锁**；
 *   · 水口若正对**向首**（当面直去），古法多以为**去水无情**、气不聚；
 *   · 水口若在**坐山**之后（背水），须别察来龙与后托。
 *
 * ⚠️ 诚实标注（红线 4/5）：本模块只给**方位关系与提示**，不判定吉凶结论；
 *   且「下手/上手」以**向首为基准**做左右判定，实际须结合来龙入首与实地水势。
 */

export interface OrientationWaterInput {
  /** 坐山度数（0=北，顺时针；与罗盘 `sitting` 同口径） */
  sittingDeg: number;
  /** 向首度数（0=北，顺时针；通常 = 坐山 + 180） */
  facingDeg?: number;
  /** 水口方位（0=北，顺时针；来自 B1031/B1032 水口估值或形法口径） */
  waterGateBearingDeg: number;
  /** 同为「向首方向」的角度容差（度），默认 30 */
  frontToleranceDeg?: number;
}

export type OrientationWaterRelation =
  | 'at-facing'      // 水口在向首方（当面）
  | 'at-sitting'     // 水口在坐山方（背后）
  | 'descending'     // 下手方（向首之右/左，视顺逆而定；此处按顺时针右手侧）
  | 'ascending'      // 上手方
  | 'unknown';

export interface OrientationWaterResult {
  sittingDeg: number;
  facingDeg: number;
  waterGateBearingDeg: number;
  /** 水口相对向首的有向角差（-180..180，正为向首右旋/下手侧） */
  relativeToFacingDeg: number;
  relation: OrientationWaterRelation;
  /** 提示文案（advisory-only） */
  note: string;
}

/** 归一化到 [0,360) */
function norm360(d: number): number {
  return ((d % 360) + 360) % 360;
}

/** 有向角差 b−a，归一到 (-180, 180] */
function signedDelta(b: number, a: number): number {
  let d = norm360(b - a);
  if (d > 180) d -= 360;
  return d;
}

/**
 * 坐向与水口方位关系核验。
 *
 * 判定：以**向首**为基准，取水口相对向首的有向角差 δ：
 *   · |δ| ≤ tol            → `at-facing`（水口当面）
 *   · |δ| ≥ 180−tol        → `at-sitting`（水口在坐山方）
 *   · 0 < δ < 180          → `descending`（向首之右／下手侧；右手侧为去水常见方）
 *   · −180 < δ < 0         → `ascending`（向首之左／上手侧）
 */
export function analyzeOrientationWaterRelation(input: OrientationWaterInput): OrientationWaterResult {
  const sitting = norm360(input.sittingDeg);
  const facing = norm360(input.facingDeg ?? sitting + 180);
  const wg = norm360(input.waterGateBearingDeg);
  const tol = input.frontToleranceDeg ?? 30;

  const delta = signedDelta(wg, facing);
  const abs = Math.abs(delta);

  let relation: OrientationWaterRelation;
  if (abs <= tol) relation = 'at-facing';
  else if (abs >= 180 - tol) relation = 'at-sitting';
  else if (delta > 0) relation = 'descending';
  else relation = 'ascending';

  const notes: Record<OrientationWaterRelation, string> = {
    'at-facing':
      `水口在**向首方**（相对向首 ${delta.toFixed(0)}°）——古法多以为**去水当面**、气易直泻，宜察是否有砂关拦与转抱；本条仅为提示，须实地踏勘。`,
    'at-sitting':
      `水口在**坐山方**（相对向首 ${delta.toFixed(0)}°）——背水之局，须别察来龙与后托是否有力，宜实地踏勘。`,
    descending:
      `水口在**下手方**（向首之右，相对 ${delta.toFixed(0)}°）——合「水口在下手」之常；宜再**察看**关锁是否成局（与罗城/水口砂互参，并须实地踏勘）。`,
    ascending:
      `水口在**上手方**（向首之左，相对 ${delta.toFixed(0)}°）——入手来水一侧，宜察来水是否环抱有情、去水是否另有出口。`,
    unknown: '方位资料不足。',
  };

  return {
    sittingDeg: Number(sitting.toFixed(1)),
    facingDeg: Number(facing.toFixed(1)),
    waterGateBearingDeg: Number(wg.toFixed(1)),
    relativeToFacingDeg: Number(delta.toFixed(1)),
    relation,
    note: notes[relation],
  };
}
