/**
 * 收山出煞法则(玄空实操)
 * 基于古籍方法论生成 — 含识别法/计算法/断法
 */
import { FengshuiPassage } from '../types';
const src = (s: string, v: 'verified_original'|'paraphrased'|'inferred' = 'paraphrased') => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: v });

export const genShoushanMethodPassages: FengshuiPassage[] = [
  { id: 'GEN_SHOUSHANMETHOD_001', text: '【收山出煞法则】原理：当运旺星及生气星所到之宫位为"旺方"，宜收（在该方位设门窗开口或布置高大物品纳入旺气）。退运衰死之星所到宫位为"煞方"，宜出（在该方位设排水口、下楼梯或保持低矮开阔以排出衰气）。具体操作法：排完飞星盘后标注各宫旺衰。旺方（当运星及生气星所在宫）→开门开窗设阳台以纳旺气。煞方（五黄二黑等凶星所在宫）→设厕所排水管楼梯向下以排煞气。据《沈氏玄空学》「当令者收之衰死者弃之此为趋吉避凶之要法」。', ...src('沈氏玄空学','paraphrased'), chapter: '收山出煞', keywords: ["收山出煞","旺方收","煞方出","开门纳旺"], school: '玄空派·收煞',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '收山出煞', recommendation: '旺星方开门窗纳气（收），凶星方设排水厕所泄气（出）' }, applicableTo: ['yin','yang'] } },
];
