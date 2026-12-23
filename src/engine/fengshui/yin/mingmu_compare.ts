/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B1220 名墓真值对比工具（解析层）
 *
 * 配套 mingmu_cases.ts（34 条《人子须知》名墓案例）。本批交付：
 * ①坐向解析：X山Y向 → 坐/向角度（24 山单源常量 constants.TWENTY_FOUR_MOUNTAINS）；
 * ②来龙方位解析：离龙/艮龙 → 来龙方位角（八卦→四正维 45° 映射，24 山单字直接查表）；
 * ③案例统计摘要（数据完整度诚实呈现：有龙/有地名/有应验计数）；
 * ④对比函数（B1221 管线入口）：引擎输出坐向/来龙 vs 案例记载，轴差/龙向差量化。
 *
 * 红线：
 * - 解析仅做角度换算（教科书级换算，无门派争议）；不在此判定吉凶/不进评分
 *   （B1223 映射表人工校勘前 canScore 概念不适用）。
 * - 古籍坐向为单字记载（X山Y向），不含兼线分金信息；对比时若引擎输出含
 *   分金，以山中线对齐后再量化偏差，并诚实标注「单字记载忽略兼线」。
 * - 无记载字段（longGuan/placeName null）诚实跳过对应维度对比。
 */

import { MOUNTAIN_DEGREES, TWENTY_FOUR_MOUNTAINS } from '../constants';
import { MINGMU_CASES } from './mingmu_cases';
import type { MingmuCase } from './mingmu_cases';
import type { XuePoint } from '../types';

/** 八卦 → 方位角（四正四维，与 24 山维盘中线一致：坎=子 0°、艮 45°、震=卯 90°、巽 135°、离=午 180°、坤 225°、兑=酉 270°、乾 315°） */
export const TRIGRAM_BEARING: Record<string, number> = {
  坎: 0, 艮: 45, 震: 90, 巽: 135, 离: 180, 坤: 225, 兑: 270, 乾: 315,
};

/** 坐向解析结果 */
export interface ZuoxiangParsed {
  /** 坐山角度（山中线） */
  sittingDeg: number;
  /** 向山角度（山中线） */
  facingDeg: number;
  /** 是否正向（向=坐+180°；古籍单字记载默认正向，非正向=记载本身互异，诚实标注） */
  isDirectFacing: boolean;
}

/** 解析 X山Y向（输入须为 24 山单字；非法字返回 null 诚实跳过） */
export function parseZuoxiang(zuoShan: string, xiangShan: string): ZuoxiangParsed | null {
  if (!(TWENTY_FOUR_MOUNTAINS as readonly string[]).includes(zuoShan)) return null;
  if (!(TWENTY_FOUR_MOUNTAINS as readonly string[]).includes(xiangShan)) return null;
  const sittingDeg = MOUNTAIN_DEGREES[zuoShan];
  const facingDeg = MOUNTAIN_DEGREES[xiangShan];
  return {
    sittingDeg,
    facingDeg,
    isDirectFacing: facingDeg === (sittingDeg + 180) % 360,
  };
}

/** 来龙记载解析：「离龙」→ 180°；「癸龙」→ 15°（24 山单字直接查表）；无法解析返回 null */
export function parseLongGuanBearing(longGuan: string | null): number | null {
  if (!longGuan) return null;
  const ch = longGuan[0];
  if (ch in TRIGRAM_BEARING) return TRIGRAM_BEARING[ch];
  if ((TWENTY_FOUR_MOUNTAINS as readonly string[]).includes(ch)) return MOUNTAIN_DEGREES[ch];
  return null;
}

/** 最小角差（0-180） */
export function angleDelta(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** 引擎输出侧（对比输入；B1221 由寻龙结果装配） */
export interface EngineOutputSide {
  /** 引擎推荐坐山角度 */
  sittingDeg: number;
  /** 引擎推荐向山角度 */
  facingDeg: number;
  /** 引擎判来龙方位角（可缺） */
  dragonBearing?: number;
}

/** 对比结果（量化，不含吉凶判定） */
export interface MingmuComparison {
  /** 向轴差（0-180°，向山中线口径） */
  axisDeltaDeg: number;
  /** 来龙方位差（案例无龙记载/引擎无龙输出时 null，诚实跳过） */
  longDeltaDeg: number | null;
  /** 标注（诚实化：兼线忽略/记载缺失等） */
  notes: string[];
}

/** 案例记载 vs 引擎输出对比（纯量化，不评分） */
export function compareWithCase(rec: MingmuCase, engine: EngineOutputSide): MingmuComparison | null {
  const parsed = parseZuoxiang(rec.zuoShan, rec.xiangShan);
  if (!parsed) return null;
  const notes: string[] = [];
  if (!parsed.isDirectFacing) notes.push('古籍坐向记载非正向（X山Y向互异），按记载原文量化');
  notes.push('单字记载忽略兼线分金');
  const longRec = parseLongGuanBearing(rec.longGuan);
  const longDelta = rec.longGuan && engine.dragonBearing != null && longRec != null
    ? angleDelta(longRec, engine.dragonBearing)
    : null;
  if (longDelta == null && (rec.longGuan == null || engine.dragonBearing == null)) {
    notes.push('来龙记载或引擎输出缺失，龙向差跳过');
  }
  return {
    axisDeltaDeg: angleDelta(parsed.facingDeg, engine.facingDeg),
    longDeltaDeg: longDelta,
    notes,
  };
}

/**
 * B1221：从寻龙结果穴位装配引擎侧对比输入。
 * - 主源：穴位 luopan.mainFenjin.mountain（主用分金坐山，含兼线已并入罗盘层——对比时
 *   按山中线对齐，与古籍单字记载口径一致）；
 * - 降级源：wuxingValidation.sittingMountain（五行校验层，仍为 24 山单字）；
 * - 再降级：外部传入 facingDeg（用户手输坐向等）；
 * - 全缺返回 null（诚实跳过立向对比，不臆造）。
 * @param dragonBearing 引擎判来龙方位角（调用方由主脉 path 首点 bearing 装配，可缺）
 */
export function extractEngineOutputSide(
  point: XuePoint,
  dragonBearing?: number,
): EngineOutputSide | null {
  let sittingDeg: number | null = null;
  const notes: string[] = [];
  const luopanMountain = point.luopan?.mainFenjin?.mountain;
  const wuxingMountain = point.wuxingValidation?.sittingMountain;
  const mountain = luopanMountain ?? wuxingMountain;
  if (mountain && (TWENTY_FOUR_MOUNTAINS as readonly string[]).includes(mountain)) {
    sittingDeg = MOUNTAIN_DEGREES[mountain];
    if (luopanMountain == null && wuxingMountain != null) notes.push('罗盘缺，降级五行校验层坐山');
  } else {
    notes.push('穴位无坐向产出，立向对比跳过');
  }
  if (sittingDeg == null) return null;
  return {
    sittingDeg,
    facingDeg: (sittingDeg + 180) % 360,
    dragonBearing: dragonBearing ?? undefined,
  };
}

/**
 * B1221：来龙方位角装配——主脉起点（祖山侧）相对穴点的方位角 → 24 山名
 * （与 index.ts 龙来向 token 同口径：calculateFacing(穴, 脉首) 语义）。
 */
export function dragonBearingFromVein(
  xueCoord: [number, number],
  veinStart: { lat: number; lng: number } | [number, number],
): number {
  const [lat1, lng1] = xueCoord;
  const [lat2, lng2] = Array.isArray(veinStart) ? veinStart : [veinStart.lat, veinStart.lng];
  return calculateFacingBearing(lat1, lng1, lat2, lng2);
}

/** 穴→点的地理方位角（正北 0° 顺时针） */
function calculateFacingBearing(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const φ1 = toRad(lat1);
  const φ2 = toRad(lat2);
  const Δλ = toRad(lng2 - lng1);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

/** 数据完整度摘要（审计用） */
export function mingmuCaseSummary() {
  const n = MINGMU_CASES.length;
  const by = (pred: (c: MingmuCase) => boolean) => MINGMU_CASES.filter(pred).length;
  return {
    total: n,
    withLong: by(c => c.longGuan != null),
    withPlace: by(c => c.placeName != null),
    withVerify: by(c => c.verifyRecord != null),
    directFacing: by(c => {
      const p = parseZuoxiang(c.zuoShan, c.xiangShan);
      return p != null && p.isDirectFacing;
    }),
  };
}
