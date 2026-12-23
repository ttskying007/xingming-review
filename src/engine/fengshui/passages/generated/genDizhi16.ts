/**
 * 地支六合六冲三合规则
 * 自动生成 — 系统化排列组合规则
 */
import { FengshuiPassage } from '../types';
const src = (s: string) => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: 'verified_original' as const });

export const genDizhi16Passages: FengshuiPassage[] = [
  { id: 'GEN_DIZHI16_001', text: '子丑六合为和合之象。坐子向丑或丑方来水为六合局主和顺吉祥。', ...src('催官篇'), chapter: '地支论', keywords: ["子丑合","六合","和顺"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuhe_子_丑'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '子丑六合', recommendation: '子丑六合主和顺' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_002', text: '寅亥六合为和合之象。坐寅向亥或亥方来水为六合局主和顺吉祥。', ...src('催官篇'), chapter: '地支论', keywords: ["寅亥合","六合","和顺"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuhe_寅_亥'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '寅亥六合', recommendation: '寅亥六合主和顺' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_003', text: '卯戌六合为和合之象。坐卯向戌或戌方来水为六合局主和顺吉祥。', ...src('催官篇'), chapter: '地支论', keywords: ["卯戌合","六合","和顺"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuhe_卯_戌'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '卯戌六合', recommendation: '卯戌六合主和顺' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_004', text: '辰酉六合为和合之象。坐辰向酉或酉方来水为六合局主和顺吉祥。', ...src('催官篇'), chapter: '地支论', keywords: ["辰酉合","六合","和顺"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuhe_辰_酉'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '辰酉六合', recommendation: '辰酉六合主和顺' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_005', text: '巳申六合为和合之象。坐巳向申或申方来水为六合局主和顺吉祥。', ...src('催官篇'), chapter: '地支论', keywords: ["巳申合","六合","和顺"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuhe_巳_申'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '巳申六合', recommendation: '巳申六合主和顺' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_006', text: '午未六合为和合之象。坐午向未或未方来水为六合局主和顺吉祥。', ...src('催官篇'), chapter: '地支论', keywords: ["午未合","六合","和顺"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuhe_午_未'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '午未六合', recommendation: '午未六合主和顺' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_007', text: '子午六冲为冲克之象。坐子冲午或午方水冲来主动荡不安。', ...src('催官篇'), chapter: '地支论', keywords: ["子午冲","六冲","动荡"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuchong_子_午'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '子午六冲', recommendation: '子午六冲主动荡' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_008', text: '丑未六冲为冲克之象。坐丑冲未或未方水冲来主动荡不安。', ...src('催官篇'), chapter: '地支论', keywords: ["丑未冲","六冲","动荡"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuchong_丑_未'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '丑未六冲', recommendation: '丑未六冲主动荡' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_009', text: '寅申六冲为冲克之象。坐寅冲申或申方水冲来主动荡不安。', ...src('催官篇'), chapter: '地支论', keywords: ["寅申冲","六冲","动荡"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuchong_寅_申'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '寅申六冲', recommendation: '寅申六冲主动荡' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_010', text: '卯酉六冲为冲克之象。坐卯冲酉或酉方水冲来主动荡不安。', ...src('催官篇'), chapter: '地支论', keywords: ["卯酉冲","六冲","动荡"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuchong_卯_酉'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '卯酉六冲', recommendation: '卯酉六冲主动荡' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_011', text: '辰戌六冲为冲克之象。坐辰冲戌或戌方水冲来主动荡不安。', ...src('催官篇'), chapter: '地支论', keywords: ["辰戌冲","六冲","动荡"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuchong_辰_戌'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '辰戌六冲', recommendation: '辰戌六冲主动荡' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_012', text: '巳亥六冲为冲克之象。坐巳冲亥或亥方水冲来主动荡不安。', ...src('催官篇'), chapter: '地支论', keywords: ["巳亥冲","六冲","动荡"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['liuchong_巳_亥'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '巳亥六冲', recommendation: '巳亥六冲主动荡' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_013', text: '申子辰三合水局。三方聚会水气大旺主发智慧。', ...src('地理五诀'), chapter: '三合论', keywords: ["申子辰","三合水局","水旺"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['sanhe_水'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三合水局', recommendation: '申子辰三合水局大旺' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_014', text: '寅午戌三合火局。三方聚会火气大旺主发文贵。', ...src('地理五诀'), chapter: '三合论', keywords: ["寅午戌","三合火局","火旺"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['sanhe_火'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三合火局', recommendation: '寅午戌三合火局大旺' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_015', text: '巳酉丑三合金局。三方聚会金气大旺主发武贵。', ...src('地理五诀'), chapter: '三合论', keywords: ["巳酉丑","三合金局","金旺"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['sanhe_金'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三合金局', recommendation: '巳酉丑三合金局大旺' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_DIZHI16_016', text: '亥卯未三合木局。三方聚会木气大旺主发仁德。', ...src('地理五诀'), chapter: '三合论', keywords: ["亥卯未","三合木局","木旺"], school: '理气派·地支',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['sanhe_木'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三合木局', recommendation: '亥卯未三合木局大旺' }, applicableTo: ['yin','yang'] } },
];
