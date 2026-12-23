/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余·科名星考试判据（B1324）
 *
 * 语证：《星学大成·定科名星》（xingxue_dacheng.txt @7770）：
 *   「科名十干配天元　庙旺之时第一仙　若居陷没及留逆　发荐连连不步蟾」
 *   原注：「科名星若在七强顺段旺庙则名位高也；若在五弱及留逆段虽中科甲名次低也」
 *   十干科名配属（同段歌诀）：甲乙生人木向荣，丙丁火宿实通亨，戊巳土星壬癸水，庚辛金宿定科名。
 *
 * 判据操作化（B1243 红线体例，developer_note 非古籍原文）：
 * ① 科名星 = 生年干五行所配五星（甲乙→木星、丙丁→火星、戊己→土星、庚辛→金星、壬癸→水星）。
 * ② 流年逐日采样：科名星所在地支宫 ∈ 入庙/乘旺歌诀表（qizheng_miao_table.ts 单源）
 *    且顺行（非留逆段）→ 该日「科名得地」。
 * ③ 月级窗：当月「科名得地」采样日占比 ≥ 0.5（多数日）→ 产出 EXAM_CERTIFICATION 月窗。
 * ④ 逆段/陷宫不计（原注「留逆段虽中科甲名次低也」——留逆为降等条件，非触发条件）。
 *
 * 周期性诚实化注记：科名星庙旺宫位随木土等外行星约 1 年一宫、12 年循环，
 * 同年干命例约每 6 年（庙∪旺 2 宫）出现一轮科名得地年——判据为年面通道信号，
 * 不含年龄/学籍门（语证无此门，不无据硬加）；跨系融合层按年域峰值消费。
 */

import type { AstroChart } from '../types.ts';
import { branchPalaceOfLongitude } from '../processor_natal.ts';
import { isInMiaoPalace } from './qizheng_miao_table.ts';

/** 科名星十干配天元（《星学大成·定科名星》歌诀单源） */
export const KEMING_STAR_BY_GAN: Record<string, string> = {
  甲: '木星', 乙: '木星',
  丙: '火星', 丁: '火星',
  戊: '土星', 己: '土星',
  庚: '金星', 辛: '金星',
  壬: '水星', 癸: '水星',
};

/** 科名星庙旺歌诀表键（入庙+乘旺两歌；殿垣/喜宫不并入——原注仅「旺庙」二字，宁缺毋滥） */
const KEMING_MIAO_KEYS = ['rumiao', 'chengwang'] as const;

/** 月采样判读输入：逐日 { 黄经, 是否逆行 }（qizheng_monthly_transit 扫描输出） */
export interface KemingDaySample { lon: number; retro: boolean }

/**
 * 单月科名星判读：返回得地日数/采样日数与触发宫位集合。
 * 纯函数，便于对拍测试。
 */
export function kemingMonthVerdict(
  kemingStar: string,
  samples: KemingDaySample[],
): { goodDays: number; totalDays: number; palaces: string[]; fire: boolean } {
  const palaces = new Set<string>();
  let goodDays = 0;
  for (const s of samples) {
    if (!Number.isFinite(s.lon)) continue;
    const branch = branchPalaceOfLongitude(s.lon);
    const inMiao = KEMING_MIAO_KEYS.some((k) => isInMiaoPalace(kemingStar, branch, k));
    if (inMiao && !s.retro) {
      goodDays++;
      palaces.add(branch);
    }
  }
  const totalDays = samples.length;
  return { goodDays, totalDays, palaces: [...palaces].sort(), fire: totalDays > 0 && goodDays / totalDays >= 0.5 };
}

/** 由本命盘取科名星（生年干；无年干数据返回 null） */
export function getKemingStar(chart: AstroChart): string | null {
  const gan = (chart.bazi as { year?: { gan?: string } } | undefined)?.year?.gan
    ?? (chart as { year?: { gan?: string } }).year?.gan
    ?? null;
  return gan ? (KEMING_STAR_BY_GAN[gan] ?? null) : null;
}

/**
 * 由本命盘取科甲星（命宫对宫之宫主）——B1413 第二通道。
 *
 * 语证：《星学大成·定科甲星》（xingxue_dacheng.txt @定科甲星节，紧跟定科名星之后）：
 *   「科甲文星对命宫　逆留弱恶必难逢　庙旺七强行顺段　状元高第必登龙」
 *   原注：「假令人马宫为命与阴阳宫相对即以水星为科甲星在七强顺段入庙必主高甲」；
 *   《张果星宗》卷二（qizheng_bianyao.ts 同源）：「科甲之星对命宫，对宫官主要强隆」；
 *   《星学大成·贵格》（qizheng_bage_fu.ts）：「科甲即命对宫主是也」。
 * 与科名星并列双通道：科名=十干配天元（年干五行所配），科甲=命宫对宫宫主（盘面结构定），
 * 二者独立（一由干定、一由宫定），判据同型（庙旺+顺行月采样）→ 流月各自判读。
 */
const OPPO_BRANCH: Record<string, string> = {
  "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥",
  "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳",
};

export function getKejiaStar(chart: AstroChart): string | null {
  const palaces = chart.palaces as Record<string, { branchPalace?: string; rulerStar?: string }> | undefined;
  const mingBranch = palaces?.["命宫"]?.branchPalace;
  if (!mingBranch) return null;
  const oppo = OPPO_BRANCH[mingBranch];
  if (!oppo) return null;
  const ruler = Object.values(palaces ?? {}).find((p) => p.branchPalace === oppo)?.rulerStar;
  return ruler ?? null;
}
