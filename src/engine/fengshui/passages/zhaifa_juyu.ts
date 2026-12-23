/**
 * 《宅法举隅》— 清·锡山朱耀（旭轮）手辑
 *
 * 阳宅三元派（蒋大鸿一脉）实操经典：相气/相局/相形/方位/层数/间数/门路/
 * 内六事（门户/灶/书室）/外六事/衙署/寺观，道光壬辰自序。
 * 原文来源：殆知阁中华古籍库（docs/gj/txt/zhai_fa_juyu.txt，逐字摘录）
 * sourceVerification: 'verified_original'（逐字摘自在仓语料，B1418 校勘）
 */
import { FengshuiPassage } from './types';

const source = '宅法举隅';
const sourceUrl = 'local:docs/gj/txt/zhai_fa_juyu.txt';

export const zhaifaJuyuPassages: FengshuiPassage[] = [
  {
    id: 'ZFJY_001',
    text: '阳宅地基，亦如阴宅之必得龙脉砂水界气，但须来势粗雄阔大，到作宅之地，宽平端正，前面有关拦，左右有拥卫，阳气氤氲',
    source, chapter: '上册·相气', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阳宅', '龙脉', '砂水', '界气', '关拦', '阳气'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_002',
    text: '阳宅凭水立局，水在南为坎局，水在北为离局，水在东为兑局，水在西为震局',
    source, chapter: '上册·相局', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['凭水立局', '坎局', '离局', '兑局', '震局'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_003',
    text: '宅与水路，相去在二十步内，则重局而轻宅，倘在二十步外，则重宅而轻局',
    source, chapter: '上册·相局', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水路', '二十步', '重局轻宅', '重宅轻局'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_004',
    text: '宅址，宜取高厚，最忌低湿，周围体势，宜方正圆满，最忌斜缺破碎',
    source, chapter: '上册·相形', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['宅址', '高厚', '低湿', '方正圆满', '斜缺破碎'],
    school: 'xuankong',
    // B1450：零规则 source 治理——宅址宜高厚忌低湿（相形要诀）；
    // yang xue 无消费点，按 B1371/B1372 C 组先例归 overall
    rule: { dimension: 'overall', condition: { type: 'keyword_present', keywords: ['低湿', '低洼', '潮湿'] }, effect: { scoreDelta: -4, confidence: 0.8, aspect: '宅址低湿', recommendation: '宅址宜取高厚，最忌低湿；周围体势宜方正圆满，忌斜缺破碎（宅法举隅·相形）' }, applicableTo: ['yang'] },
  },
  {
    id: 'ZFJY_005',
    text: '宅内，宜前低后高，忌前高后低',
    source, chapter: '上册·相形', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['前低后高', '前高后低', '宅形'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_006',
    text: '凡立宅用洛书九宫以本山主星入中，轮布八方，辨飞星所到之位，生死比旺克泄',
    source, chapter: '上册·方位', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['洛书九宫', '主星入中', '飞星', '生旺克泄'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_007',
    text: '一层属水，二层属火，三层属木，四层属金，五层属土……其层之五行，宜与坐山五行，相生比和，不宜克泄衰死',
    source, chapter: '上册·层数', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['层数', '河图五行', '坐山', '相生比和'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_008',
    text: '以局宅受生者为生气，局宅所生者为退气，局宅受克者煞气，局宅所克者为死气，比和者为旺气',
    source, chapter: '上册·年运', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['生气', '退气', '煞气', '死气', '旺气', '元运'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_009',
    text: '盖大门为宅之气口，如人之有口，以便呼吸吐纳',
    source, chapter: '下册·内六事·门', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['大门', '气口', '呼吸吐纳'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_010',
    text: '开门对柱，二门夹柱，三门相对，式如品字，两胁开门，栋下开门，屋大门小，屋小门大，并门前有直屋、直路、直水……当门冲对，不论宅之前后，皆忌',
    source, chapter: '下册·内六事·门', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['开门对柱', '三门相对', '屋大门小', '当门冲对', '门忌'],
    school: 'xuankong',
    // B1457 覆盖深化：门前直路直水当门冲对皆忌——路冲 token（xingjia_environs.ts 实产 road_rush/sha_road_rush）为冲对之验（yang 通道，负向）
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['sha_road_rush'] }, effect: { scoreDelta: -3, confidence: 0.7, aspect: '当门冲对', recommendation: '门前有直屋、直路、直水当门冲对，不论宅之前后皆忌；路冲直射则气冲门损（宅法举隅·门）' }, applicableTo: ['yang'] },
  },
  {
    id: 'ZFJY_011',
    text: '年运五黄方，宜平静而无招动，宅上五黄方，宜流通而无阻塞',
    source, chapter: '下册·内六事·门', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['五黄', '年运', '平静', '流通', '阻塞'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_012',
    text: '灶座，宜压主命四凶方，灶门，宜向主命四吉方，谓之压煞向生',
    source, chapter: '下册·内六事·灶', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['灶座', '灶门', '压煞向生', '东四命', '西四命'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_013',
    text: '凡作书室，宜取宅之一白四绿方，一白四绿间，又开一白四绿门路，流年月建，得一白四绿到方到间到门，或四一同宫，或还宫复位，必主名场大利',
    source, chapter: '下册·内六事·书室', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['书室', '一白', '四绿', '四一同宫', '名场'],
    school: 'xuankong',
  },
  {
    id: 'ZFJY_014',
    text: '以形论，木长，金圆，土方，火尖，水曲，以色论，木青，水黑，金白，土黄，火赤',
    source, chapter: '下册·外六事总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['外六事', '五行', '木长金圆', '土方火尖水曲'],
    school: 'xuankong',
  },
];
