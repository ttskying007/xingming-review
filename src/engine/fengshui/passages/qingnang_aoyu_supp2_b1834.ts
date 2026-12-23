/**
 * B1834 — 《青囊奥语》补录条（QNA_031~038，第二块）
 * 语料源同 qingnang_aoyu_supp_b1834.ts（殆知阁版原文直录）。
 */
import { FengshuiPassage } from './types';

const source = '青囊奥语';
const sourceUrl = 'docs/gj/txt/qingnang_aoyu.txt（殆知阁·易藏·术数）';

export const qingnangAoyuSupplement2: FengshuiPassage[] = [
  // ── 倒杖·化气·五星（语料 L40-44）──
  {
    id: 'QNA_031',
    text: '明倒杖，卦坐阴阳何必想；识掌模，太极分明必有图。',
    source, chapter: '倒杖', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['明倒杖', '卦坐阴阳', '掌模', '太极'],
    school: 'xuankong',
  },
  {
    id: 'QNA_032',
    text: '知化气，生克制化须熟记；说五星，方圆尖秀要分明。',
    source, chapter: '化气五星', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['化气', '生克制化', '五星', '方圆尖秀'],
    school: 'xuankong',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['star_peaks_visible'] }, // B2454 语义桥：星峰可见（五星方圆尖秀）
      effect: { scoreDelta: 4, confidence: 0.65, aspect: '五星形辨', recommendation: '五星峰形方圆尖秀要分明，形正者穴真' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'QNA_033',
    text: '晓高低，星峰须辨得玄微；鬼与曜，生死来去真要妙；向放水，生旺有吉休囚否。',
    source, chapter: '化气五星', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['晓高低', '星峰', '鬼与曜', '向放水', '生旺休囚'],
    school: 'xuankong',
    rule: {
      dimension: 'facing',
      condition: { type: 'feature_match', features: ['facing_prosperous_direction'] }, // B2454 语义桥：向旺（向分≥70=向放水生旺）
      effect: { scoreDelta: 5, confidence: 0.7, aspect: '向放水生旺', recommendation: '向放水须合生旺休囚，生旺有吉休囚否' },
      applicableTo: ['yin'],
    },
  },
  // ── 二十四山五行·天心放水（语料 L45-52）──
  {
    id: 'QNA_034',
    text: '二十四山分五行，知得荣枯死与生；翻天倒地对不同，其中秘密在玄空。',
    source, chapter: '天心放水', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['二十四山分五行', '荣枯死生', '翻天倒地', '玄空'],
    school: 'xuankong',
  },
  {
    id: 'QNA_035',
    text: '认龙立穴要分明，在人仔细辨天心；天心既辨穴何难，但把向中放水看。',
    source, chapter: '天心放水', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['认龙立穴', '辨天心', '向中放水'],
    school: 'xuankong',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['four_symbols_complete'] }, // B2454 语义桥：四象完备=天心十道四应齐
      effect: { scoreDelta: 6, confidence: 0.7, aspect: '天心既辨', recommendation: '天心既辨穴何难，但把向中放水看' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'QNA_036',
    text: '从外出入名为进，家内财宝积如山；从内生出名为退，家内钱财皆尽费；出入克入名为旺，子孙高官尽富贵。',
    source, chapter: '天心放水', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['从外出入', '名为进', '从内生出', '名为退', '出入克入'],
    school: 'xuankong',
    rule: {
      dimension: 'water',
      condition: { type: 'feature_match', features: ['water_embrace'] }, // B2454 语义桥：水抱（来水朝进主财丁）
      effect: { scoreDelta: 7, confidence: 0.75, aspect: '进水退水', recommendation: '从外出入名为进，来水朝进主财丁；从内生出为退耗' },
      applicableTo: ['yin'],
    },
  },
  // ── 脉息生旺·结语（语料 L53-56）──
  {
    id: 'QNA_037',
    text: '脉息生旺要知因，龙歇脉寒灾祸侵；纵有他山来救助，空劳禄马护龙行。',
    source, chapter: '脉息', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['脉息生旺', '龙歇脉寒', '灾祸侵', '护龙'],
    school: 'xuankong',
    rule: {
      dimension: 'dragon',
      condition: { type: 'feature_match', features: ['dragon_dead_straight'] }, // B2454 语义桥：龙死直（龙歇脉寒灾祸侵）
      effect: { scoreDelta: -8, confidence: 0.75, aspect: '龙歇脉寒', recommendation: '龙歇脉寒灾祸侵，纵有他山救助亦虚' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'QNA_038',
    text: '识得此篇真微妙，又见郭璞再出现。',
    source, chapter: '结语', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['真微妙', '郭璞'],
    school: 'xuankong',
  },
];
