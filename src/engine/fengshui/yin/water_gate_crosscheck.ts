/**
 * 水口**双口径互参**（B1032）
 *
 * 背景：本系统对「水口」有两个独立来源：
 *   ① **既有形法/要素口径**（`details.waterGate`，来自地形几何与 OSM 水体等，含「罗城水口关锁」形法判定）；
 *   ② **DEM 汇流口径**（B1031 `estimateWaterGateFromRunoff`，由 D8 汇水面积与边界出流推出）。
 * 两者若**方位相近**，可互为印证、提高可信度；若**分岐**，则应如实提示实地核验，
 * 不得只取其一而默认为真（诚实化原则）。
 *
 * 本模块只做**纯判定与措辞**，不改变任何既有评分（避免与既有形法评分链路耦合）。
 */

export interface WaterGateCrossCheckInput {
  /** DEM 汇流口径水口（B1031） */
  demGate?: { coord: [number, number]; bearingDeg?: number; areaKm2?: number } | null;
  /** 既有形法/要素口径水口 */
  osmGate?: { position: [number, number]; isLocked?: boolean } | null;
  /** 参照点（穴场），用于计算两水口相对方位差 */
  refPos?: [number, number] | null;
}

export type WaterGateStatus = 'mutual' | 'diverge' | 'dem_only' | 'osm_only' | 'none';

export interface WaterGateCrossCheck {
  status: WaterGateStatus;
  /** 两口径自参照点的方位差（度，0-180） */
  angleDiffDeg?: number;
  /** 两水口之间的距离（米，等距圆柱近似） */
  distanceM?: number;
  /** 形法口径是否判定为「关锁」（罗城水口关锁） */
  locked?: boolean;
  /** 面向用户的诚实判读文案 */
  note: string;
}

/** 方位角（0=北，顺时针） */
function bearingOf(from: [number, number], to: [number, number]): number {
  const cosLat = Math.cos((((from[0] + to[0]) / 2) * Math.PI) / 180);
  const dx = (to[1] - from[1]) * cosLat;
  const dy = to[0] - from[0];
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

/** 角度差归一到 [0, 180] */
function angleDiff(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return d > 180 ? 360 - d : d;
}

/** 两点距离（米，等距圆柱近似） */
function distanceM(a: [number, number], b: [number, number]): number {
  const cosLat = Math.cos((((a[0] + b[0]) / 2) * Math.PI) / 180);
  const dx = (b[1] - a[1]) * 111320 * cosLat;
  const dy = (b[0] - a[0]) * 111320;
  return Math.hypot(dx, dy);
}

/** 判定阈值（经纬度口径的工程取值，可在调用侧覆盖） */
export interface CrossCheckThresholds {
  /** 方位差 ≤ 该值视为「相近」（默认 30°） */
  angleDeg?: number;
  /** 或两点距离 ≤ 该值亦视为「相近」（默认 250m） */
  distanceM?: number;
}

/**
 * 水口双口径互参判定。
 *
 * 判定规则（并集：满足其一即视为相近）：
 *   · 两口径**方位差 ≤ angleDeg**（默认 30°）；
 *   · 或两水口**间距 ≤ distanceM**（默认 250m，覆盖「同址但取名点不同」的情形）。
 */
export function crossCheckWaterGate(
  input: WaterGateCrossCheckInput,
  thresholds: CrossCheckThresholds = {},
): WaterGateCrossCheck {
  const angleLimit = thresholds.angleDeg ?? 30;
  const distLimit = thresholds.distanceM ?? 250;

  const dem = input.demGate ?? null;
  const osm = input.osmGate ?? null;
  const ref = input.refPos ?? null;
  const locked = osm?.isLocked;

  if (!dem && !osm) {
    return { status: 'none', locked, note: '未取得水口数据（既无形法口径，也无 DEM 汇流出口）。' };
  }

  if (dem && !osm) {
    const extra = locked === undefined ? '' : locked ? '；形法标记为关锁' : '；形法未标记关锁';
    return {
      status: 'dem_only',
      locked,
      note: `仅 DEM 汇流口径给出水口${dem.areaKm2 ? `（汇水 ${dem.areaKm2.toFixed(2)}km²）` : ''}${extra}；建议实地核验水口砂与关拦。`,
    };
  }

  if (!dem && osm) {
    return {
      status: 'osm_only',
      locked,
      note: `仅形法/要素口径给出水口${locked ? '（判定为罗城水口关锁）' : ''}；未取得 DEM 汇流出口，方位宜以实地为准。`,
    };
  }

  // 两者皆有
  const dDem = ref ? bearingOf(ref, dem!.coord) : dem!.bearingDeg;
  const dOsm = ref ? bearingOf(ref, osm!.position) : undefined;
  const dist = distanceM(dem!.coord, osm!.position);
  const diff = dDem !== undefined && dOsm !== undefined ? angleDiff(dDem, dOsm) : undefined;

  const close = (diff !== undefined && diff <= angleLimit) || dist <= distLimit;
  const lockNote = locked ? '，且形法判定为关锁（收水有力）' : locked === false ? '，但形法未判关锁（宜察关拦）' : '';

  if (close) {
    return {
      status: 'mutual',
      angleDiffDeg: diff !== undefined ? Number(diff.toFixed(1)) : undefined,
      distanceM: Math.round(dist),
      locked,
      note:
        `水口双口径**互为印证**（方位差 ${diff !== undefined ? diff.toFixed(0) + '°' : '—'}／间距 ${Math.round(dist)}m）${lockNote}。`,
    };
  }
  return {
    status: 'diverge',
    angleDiffDeg: diff !== undefined ? Number(diff.toFixed(1)) : undefined,
    distanceM: Math.round(dist),
    locked,
    note:
      `水口两口径**分岐**（方位差 ${diff !== undefined ? diff.toFixed(0) + '°' : '—'}／间距 ${Math.round(dist)}m），` +
      `不可只取其一；宜结合水口砂、罗城与实地踏勘核定${locked ? '（形法判为关锁，可优先参酌）' : ''}。`,
  };
}

// ═══════════════════════════════════════
// 水口关拦提示（B1033，advisory-only）
// ═══════════════════════════════════════

/** 水口砂类（R15-T1.6 六类：罗星/罗城/华表/北辰/捍门/鱼袋 + 下关砂） */
export type WaterMouthSandKind = 'hanmen' | 'huabiao' | 'beichen' | 'luoxing' | 'xiaguan' | 'yudai' | string;

export interface WaterGateLockAdvisoryInput {
  /** B1032 互参结果（可缺省） */
  crossCheck?: WaterGateCrossCheck | null;
  /** 形法口径是否判定「罗城水口关锁」 */
  isLocked?: boolean;
  /** 水口砂类（kind 列表，来自 `detectWaterMouthSands`） */
  sandKinds?: string[];
}

export type WaterGateLockLevel = 'well-locked' | 'partly-locked' | 'open' | 'unknown';

export interface WaterGateLockAdvisory {
  level: WaterGateLockLevel;
  /** 命中的关拦砂类（去重，按重要性排序） */
  sandKinds: string[];
  /** 是否有砂关拦 */
  hasSand: boolean;
  /** 诚实判读文案（**提示性**，不参与评分） */
  note: string;
}

/** 关拦砂类的重要性序（据形法：捍门/北辰/华表最重，罗星次之，下关砂再次） */
const SAND_ORDER = ['hanmen', 'beichen', 'huabiao', 'luoxing', 'xiaguan', 'yudai'];

/**
 * 水口**关拦**提示：综合「互参状态 + 形法关锁 + 水口砂类」给出一句判读。
 *
 * 说明（诚实标注）：本函数**只产出提示文案**，不修改任何既有评分；
 * 形法判断以古籍所重者为准——水口**宜关锁**（有砂关拦）、忌**空旷直泻**。
 * 但砂之真假与关拦力度仍需**实地踏勘**，故文案一律附此提醒。
 */
export function waterGateLockAdvisory(input: WaterGateLockAdvisoryInput): WaterGateLockAdvisory {
  const kinds = Array.from(new Set(input.sandKinds ?? [])).sort(
    (a, b) => SAND_ORDER.indexOf(a) - SAND_ORDER.indexOf(b),
  );
  const hasSand = kinds.length > 0;
  const locked = input.isLocked;
  const cross = input.crossCheck ?? null;

  if (!hasSand && locked === undefined && !cross) {
    return {
      level: 'unknown',
      sandKinds: [],
      hasSand: false,
      note: '水口关拦资料不足（无砂类、无关锁判定、亦无互参结果）——宜实地踏勘水口形势。',
    };
  }

  const mutual = cross?.status === 'mutual';
  const diverge = cross?.status === 'diverge';

  if (hasSand && (locked === true || mutual)) {
    return {
      level: 'well-locked',
      sandKinds: kinds,
      hasSand: true,
      note: `水口关拦有力：见 ${kinds.length} 类水口砂${locked ? '，且形法判为关锁' : ''}${mutual ? '，与 DEM 汇流口径互为印证' : ''}——主收水有力（仍宜实地核验砂之真假与高度）。`,
    };
  }

  if (hasSand || locked === true || mutual) {
    return {
      level: 'partly-locked',
      sandKinds: kinds,
      hasSand,
      note:
        `水口关拦**部分成立**：${hasSand ? `有 ${kinds.length} 类水口砂` : '未见水口砂'}` +
        `${locked === true ? '；形法关锁成立' : ''}${mutual ? '；两口径互参相合' : ''}` +
        `${diverge ? '；但两口径分岐，宜以实地为准' : ''}——宜**实地补勘核验**关拦完整性。`,
    };
  }

  return {
    level: 'open',
    sandKinds: kinds,
    hasSand,
    note:
      `水口**未见关拦**（无砂、未判关锁${diverge ? '，且两口径分岐' : ''}）——形法以水口空旷为忌，` +
      '宜察下游是否有罗星/捍门等收水之砂；本条仅为提示，须实地踏勘确认。',
  };
}
