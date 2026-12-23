/**
 * 流日流时飞星引擎（E2.2）
 *
 * 在流年（liunian_feixing.ts）、流月（yuefeixing.ts）飞星基础上，
 * 补全流日、流时飞星排盘，构成"四流飞星"（年/月/日/时）叠加体系。
 *
 * 规则：
 * - 流日飞星（B561 升级为三元日白真法）：《玉匣记·三元日白歌》
 *   「冬至雨水及谷雨，阳顺一七四中游；夏至处暑霜降后，九三六星逆行求」——
 *   各节气后第一个甲子日分别起一/七/四（阳遁顺行）、九/三/六（阴遁逆行）。
 *   节气界沿用本引擎近似口径（见 getDayBaiSegment 注释）；
 *   旧二元近似（甲子恒一白/九紫）已废弃。
 * - 流时飞星：阳遁日——子午卯酉日子时起一白、辰戌丑未日起四绿、
 *   寅申巳亥日起七赤，逐时辰顺行；阴遁日——起九紫/六白/三碧，逐时辰逆行。
 * - 五虎遁（五虎杀方位）：年干起月干（甲己之年丙作首、乙庚之岁戊为头、
 *   丙辛必定寻庚起、丁壬壬位顺行流、戊癸甲寅之上好追求），
 *   戊/己所临月支即戊己都天杀方，两支所夹之山为夹都天。
 *
 * 输出与 yuefeixing.ts 同构：9 元素宫位数组
 * （索引 0=巽 1=离 2=坤 3=震 4=中 5=兑 6=艮 7=坎 8=乾）。
 */

import { getYearGroup } from './yuefeixing';
import type { MapAnnotation } from '../annotation_schema';

// ===== 内部常量 =====

/** 天干列表 */
const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
/** 地支列表 */
const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 飞星轨迹（宫位索引）：中(4)→乾(8)→兑(5)→艮(6)→离(1)→坎(7)→坤(2)→震(3)→巽(0)，与 yuefeixing.flyMonthStars 一致 */
const FLIGHT_PATH = [4, 8, 5, 6, 1, 7, 2, 3, 0];

/** 宫位索引→宫名（0=巽 1=离 2=坤 3=震 4=中 5=兑 6=艮 7=坎 8=乾） */
export const PALACE_NAMES = ['巽', '离', '坤', '震', '中', '兑', '艮', '坎', '乾'] as const;

/** 宫位索引→方位角（度，0=北顺时针；中宫无方位） */
const PALACE_BEARINGS: (number | null)[] = [135, 180, 225, 90, null, 270, 45, 0, 315];

/** 阳遁时飞星起星（按日支组：0=子午卯酉起1白，1=辰戌丑未起4绿，2=寅申巳亥起7赤） */
const HOUR_BASE_YANG = [1, 4, 7];
/** 阴遁时飞星起星（起9紫/6白/3碧） */
const HOUR_BASE_YIN = [9, 6, 3];

/** 相邻两地支之间所夹的24山（用于夹都天方位） */
const BETWEEN_BRANCHES: Record<string, string> = {
  '子丑': '癸', '丑寅': '艮', '寅卯': '甲', '卯辰': '乙',
  '辰巳': '巽', '巳午': '丙', '午未': '丁', '未申': '坤',
  '申酉': '庚', '酉戌': '辛', '戌亥': '乾', '亥子': '壬',
};

// ===== 类型定义 =====

/** 流日流时飞星结果 */
export interface DayHourFeixingResult {
  /** 公历日期（YYYY-MM-DD） */
  date: string;
  /** 日干支 */
  dayGanzhi: string;
  /** 遁局：阳遁（冬至后）/ 阴遁（夏至后） */
  dunType: 'yang' | 'yin';
  /** 日飞星入中宫（1-9） */
  dayCenterStar: number;
  /** 日飞星九宫（0=巽 1=离 2=坤 3=震 4=中 5=兑 6=艮 7=坎 8=乾） */
  dayStars: number[];
  /** 时支 */
  hourBranch: string;
  /** 时飞星入中宫（1-9） */
  hourCenterStar: number;
  /** 时飞星九宫（同上索引） */
  hourStars: number[];
  /** 日五黄所在宫位索引（4=中宫） */
  dayWuhuangPalace: number;
  /** 时五黄所在宫位索引（4=中宫） */
  hourWuhuangPalace: number;
  notes: string[];
}

/** 五虎遁/都天杀结果 */
export interface DutianShaResult {
  yearGan: string;
  /** 十二月干（寅月起，五虎遁顺推） */
  monthGans: string[];
  /** 戊己都天杀所临地支（甲丙丁戊己辛壬癸年一段两支；乙/庚年戊己各临两月，共两段四支） */
  shaBranches: string[];
  /** 夹都天方位（每段相邻两杀支之间所夹之山，多段时顿号拼接） */
  jiaDutian: string;
  description: string;
}

// ===== 基础函数 =====

/** 星数规范化到 1-9（支持逆飞产生的负数） */
function normalizeStar(n: number): number {
  return ((((n - 1) % 9) + 9) % 9) + 1;
}

/**
 * 日干支推算：基于基准日 1949-10-01 = 甲子日（B555 修复：旧锚「1900-01-31=甲子」
 *  差 20 天，三点互洽权威：开国大典甲子日 +《命理探原》1864-07-18 甲申 + 2000-01-01 戊午）
 * （与 ziwei_transit.ts getDayGanzhi 同算法）
 *
 * @param date 公历日期
 * @param lateZiNextDay 晚子时（23:00 后）是否按次日起日干支，默认 true
 */
export function getDayGanzhiIndex(date: Date, lateZiNextDay = true): { gan: string; zhi: string; index: number } {
  const baseDate = Date.UTC(1949, 9, 1);
  let target = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  if (lateZiNextDay && date.getHours() >= 23) {
    target += 24 * 60 * 60 * 1000;
  }
  const diffDays = Math.round((target - baseDate) / (1000 * 60 * 60 * 24));
  const index = ((diffDays % 60) + 60) % 60;
  return { gan: TIAN_GAN[index % 10], zhi: DI_ZHI[index % 12], index };
}

/**
 * 判定阴阳遁（二元近似）：
 * 冬至（约12-21）后至夏至（约6-21）前为阳遁，其余为阴遁。
 */
export function getDayDunType(date: Date): 'yang' | 'yin' {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  // 夏至(6-21)起 至 冬至(12-21)前 → 阴遁
  const afterXiazhi = m > 6 || (m === 6 && d >= 21);
  const beforeDongzhi = m < 12 || (m === 12 && d < 21);
  return afterXiazhi && beforeDongzhi ? 'yin' : 'yang';
}

/**
 * 日飞星入中宫（B561 升级：二元近似 → 三元日白真法）。
 *
 * 权威（《玉匣记·三元日白歌》/多源歌诀一致）：
 * 「冬至雨水及谷雨，阳顺一七四中游；夏至处暑霜降后，九三六星逆行求」
 * ——各节气（冬至/雨水/谷雨／夏至/处暑/霜降）后第一个甲子日分别起
 * 一白/七赤/四绿（阳遁顺行）/九紫/三碧/六白（阴遁逆行）。
 * 旧实现甲子日恒一白/九紫（把所有段当上元），2/3 时段偏差 ±3/±6 星。
 * 节气界沿用本引擎近似口径（冬至≈12-21、雨水≈02-19、谷雨≈04-20、
 * 夏至≈06-21、处暑≈08-23、霜降≈10-23），起例取节气后第一个甲子日
 * （另存「冬至前后最近甲子日」异文，此处理明标注择前者）。
 */
export function getDayFlyingStar(date: Date): number {
  const seg = getDayBaiSegment(date);
  const anchorMs = firstJiaziOnOrAfter(seg.boundary, date);
  const targetMs = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((targetMs - anchorMs) / 86400000);
  return normalizeStar(seg.base + (seg.dun === 'yang' ? diff : -diff));
}

interface DayBaiSegment {
  dun: 'yang' | 'yin';
  base: number;
  boundary: { m: number; d: number }; // 段首节气近似界
}

/** 三元日白分段：段内恒定 dun/base，段首为起例节气 */
function getDayBaiSegment(date: Date): DayBaiSegment {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  if (md >= 1221 || md < 219) return { dun: 'yang', base: 1, boundary: { m: 12, d: 21 } };
  if (md < 420) return { dun: 'yang', base: 7, boundary: { m: 2, d: 19 } };
  if (md < 621) return { dun: 'yang', base: 4, boundary: { m: 4, d: 20 } };
  if (md < 823) return { dun: 'yin', base: 9, boundary: { m: 6, d: 21 } };
  if (md < 1023) return { dun: 'yin', base: 3, boundary: { m: 8, d: 23 } };
  return { dun: 'yin', base: 6, boundary: { m: 10, d: 23 } };
}

/**
 * 段首节气起（近似界当日，含）后第一个甲子日的 UTC 毫秒。
 * 甲子日按 getDayGanzhiIndex 同源算法识别（B555 锚）。扫描窗 ≤60 日必含甲子。
 */
function firstJiaziOnOrAfter(boundary: { m: number; d: number }, date: Date): number {
  // 冬至段跨年：日期在 1-2 月（md<219）时段首为上一年冬至界
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  const y = boundary.m === 12 && md < 219 ? date.getFullYear() - 1 : date.getFullYear();
  const start = Date.UTC(y, boundary.m - 1, boundary.d);
  for (let i = 0; i < 60; i++) {
    const t = new Date(start + i * 86400000);
    if (getDayGanzhiIndex(t).index === 0) return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
  }
  return start; // 60 日内必有甲子（不变量），防御性返回
}

/**
 * 从小时数取时支（子=23:00-00:59，丑=01:00-02:59，…）
 */
export function getHourBranch(hour: number): string {
  const idx = Math.floor(((hour + 1) % 24) / 2);
  return DI_ZHI[idx];
}

/**
 * 时飞星入中宫：
 * 阳遁日按日支组起 1/4/7 白绿赤逐时辰顺行；
 * 阴遁日起 9/6/3 紫白碧逐时辰逆行。
 *
 * @param dayBranch 日支
 * @param hourBranch 时支
 * @param dunType 阴阳遁
 */
export function getHourFlyingStar(dayBranch: string, hourBranch: string, dunType: 'yang' | 'yin'): number {
  const group = getYearGroup(dayBranch); // 分组规则与年支相同（子午卯酉/辰戌丑未/寅申巳亥）
  const hourIdx = DI_ZHI.indexOf(hourBranch);
  if (hourIdx < 0) throw new Error(`未知时支: ${hourBranch}`);
  if (dunType === 'yang') {
    return normalizeStar(HOUR_BASE_YANG[group] + hourIdx);
  }
  return normalizeStar(HOUR_BASE_YIN[group] - hourIdx);
}

/**
 * 飞布九宫：入中后恒按洛书轨迹顺飞（逐宫+1）。
 * B562 正锚：《协纪辨方书》「修造之法以入中宫之星为主而顺布於八宫」+ 多源
 * 「无论阳三元还是阴三元，入中飞星皆顺飞九宫」——「逆」仅指入中星序列
 * 递减（日顺星逆），非布宫方向；与年/月盘（B503 顺飞）及 bussha.flyStars 一致。
 * dunType 参数保留为 API 兼容（不再影响布宫方向）。
 *
 * @returns 9 元素宫位数组（0=巽 1=离 2=坤 3=震 4=中 5=兑 6=艮 7=坎 8=乾）
 */
export function flyStarsWithDun(centerStar: number, _dunType: 'yang' | 'yin' = 'yang'): number[] {
  const stars: number[] = new Array(9);
  for (let i = 0; i < 9; i++) {
    stars[FLIGHT_PATH[i]] = normalizeStar(centerStar + i);
  }
  return stars;
}

// ===== 主函数：流日流时飞星 =====

/**
 * 流日流时飞星排盘
 *
 * @param date 公历日期时间（含小时，用于时飞星与晚子时换日）
 * @returns 与年月飞星同构的九宫数组结果，供"四流飞星"叠加视图切换
 */
export function analyzeDayHourFeixing(date: Date): DayHourFeixingResult {
  const { gan, zhi } = getDayGanzhiIndex(date);
  const dunType = getDayDunType(date);
  const dayCenterStar = getDayFlyingStar(date);
  const dayStars = flyStarsWithDun(dayCenterStar, dunType);

  const hourBranch = getHourBranch(date.getHours());
  const hourCenterStar = getHourFlyingStar(zhi, hourBranch, dunType);
  const hourStars = flyStarsWithDun(hourCenterStar, dunType);

  const dayWuhuangPalace = dayStars.indexOf(5);
  const hourWuhuangPalace = hourStars.indexOf(5);

  const notes: string[] = [];
  notes.push(`${gan}${zhi}日${dunType === 'yang' ? '阳遁' : '阴遁'}，日飞星${dayCenterStar}入中`);
  notes.push(`${hourBranch}时，时飞星${hourCenterStar}入中`);
  if (dayWuhuangPalace >= 0 && dayWuhuangPalace !== 4) {
    notes.push(`日五黄飞临宫位${dayWuhuangPalace}，当日该方忌动土动工`);
  }
  if (hourWuhuangPalace >= 0 && hourWuhuangPalace !== 4 && hourWuhuangPalace === dayWuhuangPalace) {
    notes.push('日时五黄叠临同宫，该方当时大凶，切忌动作');
  }

  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const da = String(date.getDate()).padStart(2, '0');

  return {
    date: `${y}-${mo}-${da}`,
    dayGanzhi: `${gan}${zhi}`,
    dunType,
    dayCenterStar,
    dayStars,
    hourBranch,
    hourCenterStar,
    hourStars,
    dayWuhuangPalace,
    hourWuhuangPalace,
    notes,
  };
}

// ===== 五虎遁与戊己都天杀 =====

/**
 * 五虎遁：年干起十二月干（寅月起）
 * 口诀：甲己丙作首、乙庚戊为头、丙辛庚起、丁壬壬位、戊癸甲寅。
 * 公式：月干索引 = (年干索引*2 + 2 + 月支序) mod 10
 * （验证：甲0→丙、乙1→戊、丙2→庚、丁3→壬、戊4→甲，与口诀一致）
 *
 * @returns 12 个月干（索引 0=寅月 … 11=丑月）
 */
export function getWuHuDun(yearGan: string): string[] {
  const gIdx = TIAN_GAN.indexOf(yearGan);
  if (gIdx < 0) throw new Error(`未知年干: ${yearGan}`);
  const gans: string[] = [];
  for (let i = 0; i < 12; i++) {
    gans.push(TIAN_GAN[(gIdx * 2 + 2 + i) % 10]);
  }
  return gans;
}

/**
 * 戊己都天杀（五虎杀方位）：
 * 五虎遁中戊/己所临的月支即都天杀方，相邻两杀支之间所夹之山为夹都天。
 * 例：甲年丙寅头 → 戊临辰、己临巳，辰巳夹巽 → 都天杀在辰巳、夹都天在巽。
 * 注：乙/庚年戊寅起头，戊己各临两月（戊临寅、子，己临卯、丑），
 * 按月序相邻性分为两段（寅卯夹甲、子丑夹癸），其余八干年均为一段两支。
 */
export function analyzeDutianSha(yearGan: string): DutianShaResult {
  const monthGans = getWuHuDun(yearGan);
  // 收集戊己所临的 (月序, 地支) 对，按月序相邻性分段（每段恒为相邻两支）
  const segments: string[][] = [];
  let prevMonthIdx = -99;
  for (let i = 0; i < 12; i++) {
    if (monthGans[i] === '戊' || monthGans[i] === '己') {
      const branch = DI_ZHI[(i + 2) % 12]; // 索引0=寅月 → 地支寅=DI_ZHI[2]
      const last = segments[segments.length - 1];
      if (last && i === prevMonthIdx + 1 && last.length < 2) {
        last.push(branch);
      } else {
        segments.push([branch]);
      }
      prevMonthIdx = i;
    }
  }
  const shaBranches = segments.flat();
  // 每段相邻两支查夹山表，多段时顿号拼接
  const jiaShans = segments
    .filter(seg => seg.length === 2)
    .map(seg => BETWEEN_BRANCHES[`${seg[0]}${seg[1]}`] || BETWEEN_BRANCHES[`${seg[1]}${seg[0]}`] || '')
    .filter(Boolean);
  const jiaDutian = jiaShans.join('、');
  const description = shaBranches.length >= 2
    ? `${yearGan}年戊己都天杀在${shaBranches.join('、')}方${jiaDutian ? `，夹都天在${jiaDutian}方` : ''}，诸方忌动土修造`
    : `${yearGan}年五虎遁未定位都天杀`;

  return { yearGan, monthGans, shaBranches, jiaDutian, description };
}

// ===== 地图标注产出（E2.2 接线：激活 day-star 图例） =====

/** 紫白吉星（1白/6白/8白/9紫） */
const DAY_JI_STARS = [1, 6, 8, 9];

/**
 * 流日流时飞星八方宫位标注（category 'day-star'）：
 * 以宅为中心，八宫方位各一条 label 标注显示「日x·时y」，
 * 五黄飞临宫标凶并挂 liunian_wuhuang，其余挂 liunian_siliu（四流飞星）术语。
 *
 * @param result analyzeDayHourFeixing 当次快照
 * @param center 宅坐标 [lat, lng]
 * @param radiusMeters 宫位标注离宅距离（默认 120m）
 */
export function buildDayStarAnnotations(
  result: DayHourFeixingResult,
  center: [number, number],
  radiusMeters = 120,
): MapAnnotation[] {
  const annos: MapAnnotation[] = [];
  const mLat = 110540;
  const mLng = 111320 * Math.cos(center[0] * Math.PI / 180) || 1;
  for (let i = 0; i < 9; i++) {
    const bearing = PALACE_BEARINGS[i];
    if (bearing === null) continue; // 中宫不出标注
    const dayStar = result.dayStars[i];
    const hourStar = result.hourStars[i];
    const isWuhuang = i === result.dayWuhuangPalace || i === result.hourWuhuangPalace;
    const rad = bearing * Math.PI / 180;
    const pos: [number, number] = [
      center[0] + Math.cos(rad) * radiusMeters / mLat,
      center[1] + Math.sin(rad) * radiusMeters / mLng,
    ];
    annos.push({
      id: `day-star-${PALACE_NAMES[i]}`,
      category: 'day-star',
      tone: isWuhuang ? 'inauspicious' : DAY_JI_STARS.includes(dayStar) ? 'auspicious' : 'neutral',
      geometry: { kind: 'label', position: pos },
      label: `日${dayStar}·时${hourStar}`,
      detail: `${result.date} ${result.dayGanzhi}日（${result.dunType === 'yang' ? '阳遁' : '阴遁'}），${PALACE_NAMES[i]}宫日飞星${dayStar}、${result.hourBranch}时飞星${hourStar}${isWuhuang ? '，五黄飞临忌动土动工' : ''}`,
      priority: isWuhuang ? 7 : 3,
      minZoom: 13,
      termId: isWuhuang ? 'liunian_wuhuang' : 'liunian_siliu',
      linkId: `day-star-${PALACE_NAMES[i]}`,
    });
  }
  return annos;
}
