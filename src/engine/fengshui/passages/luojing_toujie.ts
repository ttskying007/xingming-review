/**
 * 《罗经透解》（钦定罗经透解）— 清代
 *
 * 罗盘理气经典，详解罗经三十六层之含义与用法。
 * school: 'xuankong'
 */
import { FengshuiPassage } from './types';

const source = '罗经透解';

export const luojingToujiePassages: FengshuiPassage[] = [
  // ── 罗经总论 ──
  {
    id: 'LJTJ_001',
    text: '罗经者，罗盘也。上应天星，下列地理。风水焉假令罗经无天，子午无定，阴阳莫分，八卦九宫何由而别。',
    source,
    chapter: '罗经总论',
    sourceVerification: 'verified_original',
    keywords: ['罗经', '罗盘', '天星', '子午'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_002',
    text: '罗盘之制，天盘在上以应天星，地盘在下以列方位。天地相参，方得妙用。',
    source,
    chapter: '罗经总论',
    sourceVerification: 'verified_original',
    keywords: ['天盘', '地盘', '天星', '方位'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_003',
    text: '罗经之用，在于格龙定向、消砂纳水。正针定方位，缝针消砂水，中针格龙脉。',
    source,
    chapter: '罗经总论',
    sourceVerification: 'verified_original',
    keywords: ['正针', '缝针', '中针', '格龙定向'],
    school: 'xuankong',
  },
  // ── 第一层 先天八卦 ──
  {
    id: 'LJTJ_004',
    text: '先天八卦，伏羲所画也。乾南坤北，离东坎西，此天地自然之位也。',
    source,
    chapter: '先天八卦',
    sourceVerification: 'verified_original',
    keywords: ['先天八卦', '伏羲', '乾南坤北'],
    school: 'xuankong',
  },
  // ── 第二层 后天八卦 ──
  {
    id: 'LJTJ_005',
    text: '后天八卦，文王所演也。离南坎北，震东兑西，此人事应用之位也。',
    source,
    chapter: '后天八卦',
    sourceVerification: 'verified_original',
    keywords: ['后天八卦', '文王', '离南坎北'],
    school: 'xuankong',
  },
  // ── 第三层 二十四山 ──
  {
    id: 'LJTJ_006',
    text: '二十四山者，八干四维十二支也。每山十五度，共三百六十度，应周天之数。',
    source,
    chapter: '二十四山',
    sourceVerification: 'verified_original',
    keywords: ['二十四山', '八干四维', '三百六十度'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_007',
    text: '二十四山分阴阳，以定龙向。阳山宜正向，阴山宜兼向。阴阳差错，祸福立见。',
    source,
    chapter: '二十四山',
    sourceVerification: 'verified_original',
    keywords: ['阴阳', '龙向', '阳山阴山'],
    school: 'xuankong',
    rule: {
      dimension: 'facing',
      condition: { type: 'feature_match', features: ['yin_yang_mismatch'] },
      effect: { scoreDelta: -8, confidence: 0.85, aspect: '阴阳差错', recommendation: '二十四山分阴阳以定龙向，阴阳差错祸福立见' },
      applicableTo: ['yin', 'yang'],
    },
  },
  // ── 第五层 八煞黄泉 ──
  {
    id: 'LJTJ_008',
    text: '八煞者，八方之煞气也。犯之主凶祸立至。黄泉者，水之凶方也。水出黄泉，损丁破财。',
    source,
    chapter: '八煞黄泉',
    sourceVerification: 'verified_original',
    keywords: ['八煞', '黄泉', '凶方'],
    school: 'xuankong',
    rule: {
      dimension: 'water',
      condition: { type: 'feature_match', features: ['yellow_spring_water'] },
      effect: { scoreDelta: -10, confidence: 0.9, aspect: '水出黄泉', recommendation: '水出黄泉主损丁破财，八煞犯之凶祸立至' },
      applicableTo: ['yin', 'yang'],
    },
  },
  // ── 第六层 九星 ──
  {
    id: 'LJTJ_009',
    text: '九星者，贪狼、巨门、禄存、文曲、廉贞、武曲、破军、左辅、右弼也。吉凶祸福，由此而定。',
    source,
    chapter: '九星',
    sourceVerification: 'verified_original',
    keywords: ['九星', '贪狼', '巨门', '吉凶'],
    school: 'xuankong',
  },
  // ── 第七层 天星 ──
  {
    id: 'LJTJ_010',
    text: '天星二十八宿，分布于罗盘之上。天星与地利相合，则龙真穴的。',
    source,
    chapter: '天星',
    sourceVerification: 'verified_original',
    keywords: ['天星', '二十八宿', '地利'],
    school: 'xuankong',
  },
  // ── 第十层 穿山七十二龙 ──
  {
    id: 'LJTJ_011',
    text: '穿山七十二龙，以六十甲子配十二支。用以格龙审脉，定来龙之气运。',
    source,
    chapter: '穿山七十二龙',
    sourceVerification: 'verified_original',
    keywords: ['穿山', '七十二龙', '格龙审脉'],
    school: 'xuankong',
  },
  // ── 第十三层 六十透地龙 ──
  {
    id: 'LJTJ_012',
    text: '透地六十龙者，以六十甲子分配于二十四山之下。用以审穴中之气，定葬之深浅。',
    source,
    chapter: '六十透地龙',
    sourceVerification: 'verified_original',
    keywords: ['透地龙', '六十甲子', '审穴'],
    school: 'xuankong',
  },
  // ── 第十五层 平分六十龙 ──
  {
    id: 'LJTJ_013',
    text: '平分六十龙，以六十甲子均匀分布于周天。用以审气脉之纯驳，辨吉凶之休咎。',
    source,
    chapter: '平分六十龙',
    sourceVerification: 'verified_original',
    keywords: ['平分六十龙', '甲子', '气脉'],
    school: 'xuankong',
  },
  // ── 消砂纳水 ──
  {
    id: 'LJTJ_014',
    text: '消砂之法，以向上消之。用缝针所对之方位，辨砂之吉凶。生旺之砂宜迎，衰死之砂宜避。',
    source,
    chapter: '消砂',
    sourceVerification: 'verified_original',
    keywords: ['消砂', '缝针', '生旺'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_015',
    text: '纳水之法，以向为主。用正针所对之方位，纳水之吉气。生方来水为吉，死方来水为凶。',
    source,
    chapter: '纳水',
    sourceVerification: 'verified_original',
    keywords: ['纳水', '正针', '生方'],
    school: 'xuankong',
  },
  // ── 三合水法 ──
  {
    id: 'LJTJ_016',
    text: '三合水法，以长生十二宫定水之吉凶。长生、帝旺、墓库三方为吉，沐浴、冠带、临官为半吉，其余皆凶。',
    source,
    chapter: '三合水法',
    sourceVerification: 'verified_original',
    keywords: ['三合', '长生', '帝旺', '墓库'],
    school: 'xuankong',
  },
  // ── 向法 ──
  {
    id: 'LJTJ_017',
    text: '立向之法，以龙定穴，以水定向。龙水相配，向法乃成。不可执一而不论变通。',
    source,
    chapter: '向法',
    sourceVerification: 'verified_original',
    keywords: ['立向', '龙水', '变通'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_018',
    text: '兼向之法，左兼右兼，各有所宜。兼之得当，增福添寿；兼之不当，损丁破财。',
    source,
    chapter: '向法',
    sourceVerification: 'verified_original',
    keywords: ['兼向', '左兼', '右兼'],
    school: 'xuankong',
  },
  // ── 理气综合 ──
  {
    id: 'LJTJ_019',
    text: '理气之道，在于配合。龙配向，向配水，水配砂。四者相配，方为全格。',
    source,
    chapter: '理气综合',
    sourceVerification: 'verified_original',
    keywords: ['理气', '配合', '龙向水砂'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_020',
    text: '三元九运，六十年一运，百八十年一周。当运则旺，失运则衰。立向须合元运。',
    source,
    chapter: '理气综合',
    sourceVerification: 'verified_original',
    keywords: ['三元九运', '元运', '旺衰'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_021',
    text: '飞星之法，以运星入中宫，顺飞九宫，辨各宫之吉凶。此玄空飞星之要也。',
    source,
    chapter: '理气综合',
    sourceVerification: 'paraphrased',
    keywords: ['飞星', '中宫', '九宫', '玄空'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_022',
    text: '罗经三十六层，层层有妙用。初学者从二十四山入手，渐次深入，方能通透理解。',
    source,
    chapter: '理气综合',
    sourceVerification: 'paraphrased',
    keywords: ['三十六层', '二十四山', '通透'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_023',
    text: '地盘正针定子午，天盘缝针偏右七度半。中针偏左七度半。三针并用，方尽罗经之妙。',
    source,
    chapter: '三针',
    sourceVerification: 'verified_original',
    keywords: ['正针', '缝针', '中针', '七度半'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_024',
    text: '罗盘之天池，以磁针定南北。天池居中，则全盘方位不差。此罗经之根本也。',
    source,
    chapter: '天池',
    sourceVerification: 'verified_original',
    keywords: ['天池', '磁针', '南北'],
    school: 'xuankong',
  },
  {
    id: 'LJTJ_025',
    text: '用罗经之法，须端心正意，避铁器磁场。立于穴中，面向来龙，方得真向。',
    source,
    chapter: '用法',
    sourceVerification: 'paraphrased',
    keywords: ['用罗经', '端心正意', '铁器磁场'],
    school: 'xuankong',
  },
];
