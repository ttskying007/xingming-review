/**
 * B2643 宿度浅深/岐界注记引擎 —《张果星宗·观星要诀》「度有浅深」条落地
 *
 * 语证锚（docs/gj/txt/zhangguo_xingzong.txt L1094，观星要诀段）：
 *   「历行守垣各乘时旺，兴废升沉宜识度化度擘浅深，须明岐界太阳所泊为准。
 *    度有浅深，如尾三入寅度浅，尾十七入寅度深，又如胃三在戌，胃四入酉，
 *    则为岐界，皆是浅度。细观度宿，究察命源。……同宫千里，宜辨岐界损益也。」
 *
 * 同族语证（《果老》贫格，qizheng_bage_fu.ts 贫格 raw 原文）：
 *   「命居隔界，终当迁转流离。如胃三在戌，胃四过酉，乃是岐界之地，
 *    必出祖入赘之人，否则住居不定也。」
 *
 * 操作化口径（developer_note，只作注记不改评分）：
 *   ①度浅：宿内度数 < 宿跨 1/3（近宿初，如「尾三」之于尾宿 18 度跨）；
 *   ②度深：宿内度数 > 宿跨 2/3（如「尾十七」之于尾宿 18 度跨）；
 *   ③岐界：该宿黄经跨度内含 30° 宫界交割点（如胃宿弧跨戌/酉宫界，
 *     「胃三在戌胃四入酉」）且宿内度数距交割点 ≤1.5 度——浅深/岐界互斥时
 *     岐界优先（原文「皆是浅度」，岐界为浅度之特例，注记更具体）；
 *   ④中：浅深之间非岐界段（原文未给判例，不产生独立注记，返回 level 中）。
 *
 * 框架换算与 B396/B954 同源：宿度表 startArc 为「角宿距星=0°」距星累计弧，
 * 宫界为绝对黄经框架 30° 分格（PALACE_BRANCH_ORDER），两框架差岁差移位
 * K(t)（getMansionFrameOffset）。宿黄经范围 = [startArc + K, startArc + span + K]
 * （mod 360），与 30° 网格求交得宫界交割宿内度数。
 */

import { resolveMansionSystem, getMansionFrameOffset, type MansionDetail } from '../mansion_config.ts';

export type DuQianShenLevel = '浅' | '中' | '深' | '岐界';

export interface DuQianShenResult {
  /** 宿名 */
  mansion: string;
  /** 宿内度数（B954 口径：lookupArc - startArc） */
  degreeIn宿: number;
  /** 浅/中/深/岐界 */
  level: DuQianShenLevel;
  /** 宫界交割信息（岐界时必填）：交割宫支 + 距交割度数 */
  qijie?: { branches: [string, string]; distance: number };
  /** 注记文案（含古籍引文） */
  note: string;
  /** 古籍原文引文 */
  quote: string;
}

const QIANGSHEN_QUOTE =
  '度有浅深，如尾三入寅度浅，尾十七入寅度深，又如胃三在戌，胃四入酉，则为岐界，皆是浅度';
const QIJIE_QUOTE =
  '命居隔界，终当迁转流离。如胃三在戌，胃四过酉，乃是岐界之地，必出祖入赘之人，否则住居不定也';

/** 宫界 30° 网格的地支（绝对黄经框架，与 processor_natal.PALACE_BRANCH_ORDER 同源） */
const BRANCH_GRID: readonly string[] = ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥'];

/** 宿内度数 → 距星累计弧 → 黄经（正变换，B954 逆操作） */
function arcToLongitude(arc: number, jd?: number): number {
  return ((arc + getMansionFrameOffset(jd)) % 360 + 360) % 360;
}

/** 黄经 → 地支宫名（30° 网格） */
function branchOfLongitude(lon: number): string {
  const norm = ((lon % 360) + 360) % 360;
  return BRANCH_GRID[Math.floor(norm / 30)];
}

/**
 * 宿度浅深/岐界判定。
 * @param mansionName 宿名（二十八宿单字名）
 * @param degreeIn宿 宿内度数（locatePalaceAndMansion.mansionDegreeIn宿 同源）
 * @param school 宿度体系（缺省 CLASSICAL_LIMIT，与全引擎缺省一致）
 * @param jd 宿黄经对应的历元（岁差移位用；缺省 J2000 锚）
 */
export function analyzeDuQianShen(
  mansionName: string,
  degreeIn宿: number,
  school: 'CLASSICAL_LIMIT' | 'MODERN_ECLIPTIC' | 'CHINESE_EQUATORIAL' | 'GUOLAO_SONG' | 'SHOUSHI' = 'CLASSICAL_LIMIT',
  jd?: number,
): DuQianShenResult | null {
  const list: readonly MansionDetail[] = resolveMansionSystem(school);
  const m = list.find((x) => x.name === mansionName);
  if (!m || !(degreeIn宿 >= 0 && degreeIn宿 <= m.spanArc)) return null;

  // 宿黄经范围（本历元框架）与宫界交割点（宿内度数计）
  const branchStart = branchOfLongitude(arcToLongitude(m.startArc, jd));

  // 逐度扫描找宫界交割：宿内每 0.1 度采样，宫支变化即交割
  let qijie: DuQianShenResult['qijie'] | undefined;
  {
    const step = 0.1;
    let prevBranch = branchStart;
    for (let d = step; d <= m.spanArc + 1e-9; d += step) {
      const b = branchOfLongitude(arcToLongitude(m.startArc + d, jd));
      if (b !== prevBranch) {
        qijie = { branches: [prevBranch, b], distance: Math.abs(degreeIn宿 - d) };
        break;
      }
      prevBranch = b;
    }
    // 环绕边界（宿黄经跨 0°/360°）时补查：lonStart 与 lonEnd 宫支差异本身即提示
    // （跨度 <30° 的宿最多一个交割点，28 宿最大跨度 32 度（CLASSICAL_LIMIT 斗 22/危 16 内），
    //  采样步进足够；跨 0° 情形由分支变化自然捕获——arcToLongitude 已 mod 360）
  }

  const isQijie = qijie !== undefined && qijie.distance <= 1.5;
  const shallowBound = m.spanArc / 3;
  const deepBound = (m.spanArc * 2) / 3;

  if (isQijie && qijie) {
    return {
      mansion: m.name,
      degreeIn宿: Number(degreeIn宿.toFixed(2)),
      level: '岐界',
      qijie: { branches: qijie.branches, distance: Number(qijie.distance.toFixed(2)) },
      note: `${m.name}宿第${degreeIn宿.toFixed(1)}度近${qijie.branches[0]}${qijie.branches[1]}宫界（距交割 ${qijie.distance.toFixed(1)} 度）——岐界之地，主迁转流离/出祖入赘之应（注记级）`,
      quote: QIJIE_QUOTE,
    };
  }

  if (degreeIn宿 < shallowBound) {
    return {
      mansion: m.name,
      degreeIn宿: Number(degreeIn宿.toFixed(2)),
      level: '浅',
      note: `${m.name}宿第${degreeIn宿.toFixed(1)}度——度浅（近宿初，入${branchOfLongitude(arcToLongitude(m.startArc + Math.max(degreeIn宿, 0), jd))}宫未深），力薄（注记级）`,
      quote: QIANGSHEN_QUOTE,
    };
  }
  if (degreeIn宿 > deepBound) {
    return {
      mansion: m.name,
      degreeIn宿: Number(degreeIn宿.toFixed(2)),
      level: '深',
      note: `${m.name}宿第${degreeIn宿.toFixed(1)}度——度深（近宿末），力专（注记级）`,
      quote: QIANGSHEN_QUOTE,
    };
  }
  return {
    mansion: m.name,
    degreeIn宿: Number(degreeIn宿.toFixed(2)),
    level: '中',
    note: `${m.name}宿第${degreeIn宿.toFixed(1)}度——度居中段（浅深之间，原文未给判例，仅记位）`,
    quote: QIANGSHEN_QUOTE,
  };
}
