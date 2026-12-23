/**
 * 择日古籍条文接线模块（Phase C 遗留补建）
 *
 * 从综合择日候选日的吉凶因素（宜事/吉神/凶煞）提取特征标签，
 * 交由 classic_rule_engine 匹配 zeri_passages（《協紀辨方書》义例/宜忌等），
 * 输出证据链。净调整以 classicAdjustment 附加于综合结果（不改排序键 avgScore，
 * 排序回归安全）；面板/报告消费 adjustedScore。
 */

import type { DateCandidate } from './types';
import { zeriPassages } from '../classics/zeri_passages.ts';
import {
  evaluateClassicRules,
  sumClassicAdjustment,
  type ClassicEvidence,
} from '../common/classic_rule_engine.ts';

/** 宜事主题（与 ZERI_TOPICS 口径一致，简体面板侧） */
const ZERI_TOPICS = [
  '祭祀', '祈福', '求嗣', '出行', '嫁娶', '安葬', '开市', '立券', '交易',
  '入宅', '修造', '动土', '上梁', '安床', '裁衣', '捕捉', '栽种', '牧养',
  '破土', '启攒', '谢土', '斋醮', '沐浴', '求医', '疗病', '词讼', '穿井', '开渠',
];
/** 吉神（黄道/大吉神）；B447 补天赦（zhengwuxing 产出「天赦日」）、天乙贵人（congchen 产出「天乙贵人到日」） */
const LUCKY_STARS = ['天德', '月德', '天德合', '月德合', '天赦', '天乙贵人', '玉堂', '司命', '青龙', '明堂', '金匮', '宝光', '三合', '六合', '驿马', '阴阳不将日']; // B3098 补「阴阳不将日」：zhengwuxing.isBuJiang 产出（zr_xj_017 嫁娶吉日条文触达）
/** 凶煞 */
// 受死：协纪辨方书裁定「龍虎罪至受死三辰並仍舊歴從刪」（@67338），名目非正统历家，
// B450 起从 FATAL_STARS 移除（玉匣记俗例条文 zr_yx_004/007 仅存目）；杨公忌同存目不算（zr_yx_001 辨讹）
// B3096 补「上朔」（zhengwuxing.isShangShuo 产出「上朔日」，zr_xj_016 触达）；「复日」（isFuRi 产出，
// zr_xj_018/zr_xj_024 触达——协纪按存名不扣分，纯引文零分调整）
const FATAL_STARS = ['月破', '四废', '五墓', '往亡', '归忌', '血支', '天贼', '四离', '四绝', '上朔', '复日']; // 四离四绝：B3094 zhengwuxing 产出「四离日/四绝日」（zr_xj_015《协纪辨方书·义例》）

/** 从候选日聚合因素提取特征标签 */
export function extractZeriFeatures(candidate: DateCandidate): string[] {
  const feats: string[] = [];
  const bag = [
    ...candidate.auspiciousFactors,
    ...candidate.inauspiciousFactors,
    candidate.overallAnalysis,
  ].join(' ');
  for (const topic of ZERI_TOPICS) if (bag.includes(topic)) feats.push(topic);
  for (const star of LUCKY_STARS) {
    // B447：天德与天德合互斥（德日与德合日不同干），bag 含「天德合」时不再推「天德」——
    // 否则天德合日同时命中天德/天德合两条特征，经文与评分双重污染（月德/月德合同理）
    if ((star === '天德' || star === '月德') && bag.includes(star + '合')) continue;
    if (bag.includes(star)) feats.push(star);
  }
  for (const star of FATAL_STARS) if (bag.includes(star)) feats.push(star);
  // 建除十二神 + 黄黑道（对齐 ZERI_RULES triggers：'建日'~'闭日'/'黄道日'/'黑道日'，
  // 评审 Round1 FIX-3：原特征集与触发词无交集致经典层永不生效）
  for (const m of bag.matchAll(/([建除满平定执破危成收开闭])日/g)) feats.push(`${m[1]}日`);
  const hd = bag.match(/(黄道|黑道)日/); // 不带 ? ：裸“黄道/黑道”散文描述（如吉神属黄道）不构成特征，避免伪造触发
  if (hd) feats.push(`${hd[1]}日`);
  // 日辰地支（协纪辨方书月破/冲煞类条文按地支触发）
  if (candidate.dayPillar?.branch) feats.push(candidate.dayPillar.branch);
  return Array.from(new Set(feats));
}

export interface ZeriClassicResult {
  evidences: ClassicEvidence[];
  netAdjustment: number;
  features: string[];
}

/** 一步式：候选日 → 古籍证据链 */
export function evaluateZeriClassics(candidate: DateCandidate): ZeriClassicResult {
  const features = extractZeriFeatures(candidate);
  const evidences = evaluateClassicRules(zeriPassages as never, features);
  return { evidences, netAdjustment: sumClassicAdjustment(evidences), features };
}
