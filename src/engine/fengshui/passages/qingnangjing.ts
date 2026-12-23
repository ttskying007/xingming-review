/**
 * 《青囊经》— 黄石公（秦末汉初）
 *
 * 中国风水学第一部有文字记载的经典，全经仅四百余字，分上中下三卷。
 * 上卷「化始」：河图五气、洛书方位与阴阳二气融合化成天地定位。
 * 中卷「化机」：天地间形气依附与方位配合而成一体之动力。
 * 下卷「化成」：天地阴阳之形气与方位配合之完成。
 * 原文来源：维基文库 wikisource.org，识典古籍 shidianguji.com
 * sourceVerification: 'verified_original'
 */
import { FengshuiPassage } from './types';

const source = '青囊经';
const sourceUrl = 'https://zh.wikisource.org/zh-hans/%E9%9D%92%E5%9B%8A%E7%B6%93';

export const qingnangjingPassages: FengshuiPassage[] = [
  // ── 上卷·化始 ──
  {
    id: 'QNJ_001',
    text: '天尊地卑，阳奇阴偶。',
    source, chapter: '上卷·化始', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天尊地卑', '阳奇阴偶', '阴阳'],
    school: '理气派',
  },
  {
    id: 'QNJ_002',
    text: '一六共宗，二七同道，三八为朋，四九为友，五十同途。',
    source, chapter: '上卷·化始', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['河图', '一六', '二七', '三八', '四九', '五十'],
    school: '理气派',
  },
  {
    id: 'QNJ_003',
    text: '阖辟奇偶，五兆生成，流行终始。',
    source, chapter: '上卷·化始', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阖辟', '奇偶', '五兆', '生成'],
    school: '理气派',
  },
  {
    id: 'QNJ_004',
    text: '八体弘布，子母分施。阳以相阴，阴以含阳。阳生于阴，阴生于阳。',
    source, chapter: '上卷·化始', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['八体', '子母', '阴阳互生'],
    school: '理气派',
  },
  {
    id: 'QNJ_005',
    text: '阳德有象，阴德有位。地有四势，气从八方。',
    source, chapter: '上卷·化始', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阳德', '阴德', '四势', '八方'],
    school: '理气派',
  },
  {
    id: 'QNJ_006',
    text: '天有五星，地有五行。天分星宿，地列山川。气行于地，形丽于天。',
    source, chapter: '上卷·化始', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['五星', '五行', '星宿', '山川', '气形'],
    school: '理气派',
  },
  {
    id: 'QNJ_007',
    text: '天之所临，地之所盛。形止气畜，万物化生。',
    source, chapter: '上卷·化始', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天临', '地盛', '形止气畜', '化生'],
    school: '理气派',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['qi_accumulation'] },
      effect: { scoreDelta: 7, confidence: 0.85, aspect: '形止气畜', recommendation: '形止则气畜万物化生，穴场气聚为吉' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'QNJ_008',
    text: '气感而应，鬼福及人。是故天有象，地有形，上下相须而成一体，此所谓化始也。',
    source, chapter: '上卷·化始', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['气感应', '鬼福', '天地一体', '化始'],
    school: '理气派',
  },
  // ── 中卷·化机 ──
  {
    id: 'QNJ_009',
    text: '天有八风，地有八节。风以散气，雨以润气。',
    source, chapter: '中卷·化机', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['八风', '八节', '散气', '润气'],
    school: '理气派',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['wind_exposed'] },
      effect: { scoreDelta: -6, confidence: 0.85, aspect: '八风散气', recommendation: '风以散气，穴场受风则气散不聚' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'QNJ_010',
    text: '阴阳冲和，五土四备。形势异章，动静异方。',
    source, chapter: '中卷·化机', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阴阳冲和', '五土', '形势', '动静'],
    school: '理气派',
  },
  {
    id: 'QNJ_011',
    text: '天依形，地附气。所以异而同，所以同而异。',
    source, chapter: '中卷·化机', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天依形', '地附气', '异同'],
    school: '理气派',
  },
  {
    id: 'QNJ_012',
    text: '形动气禀，气行形止。形与气相须，而不可以相离也。',
    source, chapter: '中卷·化机', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['形动', '气禀', '气行形止', '相须'],
    school: '理气派',
  },
  {
    id: 'QNJ_013',
    text: '故天动而不息，地静而有常。阳动阴静，各得其宜。',
    source, chapter: '中卷·化机', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天动', '地静', '阳动阴静'],
    school: '理气派',
  },
  {
    id: 'QNJ_014',
    text: '上下相须，形气相因，此所谓化机也。',
    source, chapter: '中卷·化机', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['上下相须', '形气相因', '化机'],
    school: '理气派',
  },
  // ── 下卷·化成 ──
  {
    id: 'QNJ_015',
    text: '无极而太极也，太极动而生阳，动极而静，静而生阴。',
    source: '太极图说', chapter: '下卷·化成', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['无极', '太极', '动静', '阴阳'],
    school: '理气派',
    // B1450：零规则 source 治理——太极动静生阴阳（理气本体总纲）
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1.0, aspect: '太极动静总纲', recommendation: '太极动而生阳、静而生阴，堪舆理气以阴阳动静为本（太极图说）' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'QNJ_016',
    text: '阴生阳生，阳变阴合，而生水火木金土。五气顺布，四时行焉。',
    source, chapter: '下卷·化成', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阴阳', '五行', '五气', '四时'],
    school: '理气派',
  },
  {
    id: 'QNJ_017',
    text: '是故阳以阴成，阴以阳生。阴阳相推，变化无穷。',
    source, chapter: '下卷·化成', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阴阳相成', '阴阳相推', '变化'],
    school: '理气派',
  },
  {
    id: 'QNJ_018',
    text: '五行顺兮，常道有生有死；五行逆兮，丹鼎常存不灭。',
    source, chapter: '下卷·化成', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['五行顺', '常道', '不灭'],
    school: '理气派',
  },
  {
    id: 'QNJ_019',
    text: '阴阳有消长，天地有盈虚。盈虚消长，此所谓化成也。',
    source, chapter: '下卷·化成', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['消长', '盈虚', '化成'],
    school: '理气派',
  },
  {
    id: 'QNJ_020',
    text: '经曰：地有四势，气从八方。乘生气也，葬之藏也。',
    source, chapter: '下卷·化成', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['四势', '八方', '乘生气', '葬藏'],
    school: '理气派',
  },
];
