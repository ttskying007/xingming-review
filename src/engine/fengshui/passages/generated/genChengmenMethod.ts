/**
 * 城门诀方法论(含推算法)
 * 基于古籍方法论生成 — 含识别法/计算法/断法
 */
import { FengshuiPassage } from '../types';
const src = (s: string, v: 'verified_original'|'paraphrased'|'inferred' = 'paraphrased') => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: v });

export const genChengmenMethodPassages: FengshuiPassage[] = [
  { id: 'GEN_CHENGMENMETHOD_001', text: '【城门诀推算法】城门为向方左右两宫的水口或通气之处。推算法：面向朝向，左手边一宫为正城门，右手边一宫为副城门。如坐子向午，面朝南（午），左手边（东南巽方）为正城门，右手边（西南坤方）为副城门。城门方若有水来（河流、道路、开阔处）主催旺财运。判断标准：城门方向星必须为当运旺星或生气星方为得用。据《沈氏玄空学》「城门一诀最为良，造宅安坟大吉昌」。识别法：排完飞星后检查城门方的向星是否为旺星。', ...src('沈氏玄空学','paraphrased'), chapter: '城门诀', keywords: ["城门诀","正城门副城门","向方左右","催旺财运"], school: '玄空派·城门',
    rule: { dimension: 'facing', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '城门诀推算', recommendation: '城门为向方左右宫，有水且向星为旺星则为得用' }, applicableTo: ['yin','yang'] } },
];
