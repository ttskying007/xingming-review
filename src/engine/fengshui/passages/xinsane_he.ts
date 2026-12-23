/**
 * 《新三合派要诀》— 三合派现代变体
 *
 * 三合派风水现代综合，以双山配十二长生消砂纳水，融合传统与现代实践。
 * 原文来源：三合派传承汇编
 * 章节划分依内容段落
 */
import { FengshuiPassage } from './types';

const source = '新三合派要诀';

export const xinsaneHePassages: FengshuiPassage[] = [
  // ── 总论 ──
  {
    id: 'XSHP_001',
    text: '三合之法，以龙合水，水合向，向合龙。三者合一，方得三合之妙。',
    source,
    chapter: '总论',
    sourceVerification: 'paraphrased',
    keywords: ['三合', '龙水向', '合一'],
    school: 'sanhe',
  },
  {
    id: 'XSHP_002',
    text: '三合派以双山配十二长生，消砂纳水。天盘双山为主，地盘正针为辅，人盘中针为用。',
    source,
    chapter: '总论',
    sourceVerification: 'paraphrased',
    keywords: ['双山', '十二长生', '天盘', '地盘', '人盘'],
    school: 'sanhe',
  },
  // ── 十二长生 ──
  {
    id: 'XSHP_003',
    text: '十二长生者，长生、沐浴、冠带、临官、帝旺、衰、病、死、墓、绝、胎、养也。水来宜从长生方来，去宜从墓绝方去。',
    source,
    chapter: '十二长生',
    sourceVerification: 'paraphrased',
    keywords: ['十二长生', '长生', '帝旺', '墓绝'],
    school: 'sanhe',
    // B1478：水来长生去墓绝——去水可辨 produced token（来去得位）正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_exit_present'] }, effect: { scoreDelta: 3, confidence: 0.65, aspect: '长生去墓绝', recommendation: '水来宜从长生方来，去宜从墓绝方去；来去得位则生旺有序（新三合派要诀·十二长生）' }, applicableTo: ['yin'] },
  },
  {
    id: 'XSHP_004',
    text: '水出长生方，主损丁败财。水出帝旺方，主先吉后凶。水出墓库方，方为正消正纳。',
    source,
    chapter: '十二长生',
    sourceVerification: 'paraphrased',
    keywords: ['水口', '长生', '帝旺', '墓库'],
    school: 'sanhe',
    rule: {
      dimension: 'water',
      condition: { type: 'feature_match', features: ['water_exits_birth_direction'] },
      effect: { scoreDelta: -8, confidence: 0.85, aspect: '水出长生方损丁', recommendation: '水出长生方主损丁败财，水须从墓库方出为正消正纳' },
      applicableTo: ['yin'],
    },
  },
  // ── 四大水口 ──
  {
    id: 'XSHP_005',
    text: '四大水口：乙丙交而趋戌，辛壬会而聚辰，斗牛纳丁庚之气，金羊收癸甲之灵。',
    source,
    chapter: '四大水口',
    sourceUrl: 'https://baike.baidu.com/item/%E4%B8%89%E5%90%88%E6%B4%BE/6229855',
    sourceVerification: 'verified_original',
    keywords: ['四大水口', '乙丙', '辛壬', '丁庚', '癸甲'],
    school: 'sanhe',
  },
  {
    id: 'XSHP_006',
    text: '水口定局：水出辰戌丑未，各有所属。辰为水局之墓，戌为火局之墓，丑为金局之墓，未为木局之墓。',
    source,
    chapter: '四大水口',
    sourceUrl: 'https://baike.baidu.com/item/%E4%B8%89%E5%90%88%E6%B4%BE/6229855',
    sourceVerification: 'paraphrased',
    keywords: ['水口定局', '辰戌丑未', '四局', '墓库'],
    school: 'sanhe',
  },
  // ── 三合立向 ──
  {
    id: 'XSHP_007',
    text: '立向之法，以水口定局，再依局立向。向与水口相合，方得三合之正。',
    source,
    chapter: '三合立向',
    sourceVerification: 'paraphrased',
    keywords: ['立向', '水口定局', '三合之正'],
    school: 'sanhe',
  },
  {
    id: 'XSHP_008',
    text: '乙丙交而趋戌，知是火局。立向宜用艮寅、丙午，收丙火之气。',
    source,
    chapter: '三合立向',
    sourceVerification: 'paraphrased',
    keywords: ['乙丙', '火局', '艮寅', '丙午'],
    school: 'sanhe',
  },
  {
    id: 'XSHP_009',
    text: '辛壬会而聚辰，知是水局。立向宜用坤申、壬子，收壬水之气。',
    source,
    chapter: '三合立向',
    sourceVerification: 'paraphrased',
    keywords: ['辛壬', '水局', '坤申', '壬子'],
    school: 'sanhe',
  },
  // ── 消砂纳水 ──
  {
    id: 'XSHP_010',
    text: '消砂用人盘中针，纳水用天盘缝针。砂以人盘消之，水以天盘纳之，此三合之要诀也。',
    source,
    chapter: '消砂纳水',
    sourceVerification: 'paraphrased',
    keywords: ['消砂', '纳水', '人盘', '天盘'],
    school: 'sanhe',
  },
  {
    id: 'XSHP_011',
    text: '砂在生旺方，高耸秀丽，主发丁贵。砂在死绝方，破碎歪斜，主损丁败财。',
    source,
    chapter: '消砂纳水',
    sourceVerification: 'paraphrased',
    keywords: ['砂', '生旺', '死绝', '丁贵'],
    school: 'sanhe',
    // B1478：砂位生旺发丁贵——四象砂位安 produced token 正向（死绝破碎无对应 token，负向不臆造）
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['four_symbols_complete'] }, effect: { scoreDelta: 2, confidence: 0.65, aspect: '砂位生旺', recommendation: '砂在生旺方高耸秀丽主发丁贵；砂以位安则四象各守其职（新三合派要诀·消砂）' }, applicableTo: ['yin'] },
  },
  {
    id: 'XSHP_012',
    text: '水来宜从长生、帝旺方来，曲折有情。水去宜从墓绝方去，不可直泄。',
    source,
    chapter: '消砂纳水',
    sourceVerification: 'paraphrased',
    keywords: ['水来', '水去', '长生帝旺', '墓绝'],
    school: 'sanhe',
    // B1465 覆盖深化：水来曲折有情——弯环来水 token（实产）为长生帝旺方来水之验
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '水来曲折有情', recommendation: '水来宜从长生帝旺方来曲折有情，水去宜从墓绝方去不可直泄（新三合派要诀·消砂纳水）' }, applicableTo: ['yin'] },
  },
  // ── 新三合派发展 ──
  {
    id: 'XSHP_013',
    text: '新三合派在传统杨公三合基础上，融入玄空元运之说，使三合水法更具时效性。',
    source,
    chapter: '新三合发展',
    sourceVerification: 'modern_composition',
    keywords: ['新三合', '杨公三合', '玄空元运', '时效性'],
    school: 'sanhe',
  },
  {
    id: 'XSHP_014',
    text: '三合以形局为本，理气为用。形局不真，理气再好亦无用。形局既真，再配合理气，锦上添花。',
    source,
    chapter: '新三合发展',
    sourceVerification: 'modern_composition',
    keywords: ['形局', '理气', '体用', '锦上添花'],
    school: 'sanhe',
  },
  {
    id: 'XSHP_015',
    text: '新三合之要诀：寻龙以峦头为主，点穴以倒杖为法，立向以三合为正，择日以天星为辅。四者兼修，方为地理全功。',
    source,
    chapter: '新三合发展',
    sourceVerification: 'modern_composition',
    keywords: ['峦头', '倒杖', '三合', '天星', '全功'],
    school: 'sanhe',
  },
];
