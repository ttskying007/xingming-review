/**
 * 《堪舆漫兴》— 刘伯温（明）
 *
 * 堪舆学通论性著作，涵盖龙、穴、砂、水、向五要素。
 * 原文来源：中国哲学书电子化计划、ctext.org 校勘
 * sourceVerification: 'modern_composition'
 */
import { FengshuiPassage } from './types';

const source = '堪舆漫兴';
const baseUrl = 'https://ctext.org/wiki.pl?if=gb&res=93088';

export const kanyuManxingPassages: FengshuiPassage[] = [
  // ── 总论 ──
  {
    id: 'KYMX_001',
    text: '堪舆之道，以龙为主，以穴为的，以砂为护，以水为界，以向为用。五者缺一，不成格局。',
    source, chapter: '总论', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['堪舆五要素', '龙穴砂水向', '格局'],
    school: '形势派',
  },
  {
    id: 'KYMX_002',
    text: '地理之学，先看龙脉之真假，次看穴场之吉凶，再看砂水之配合，终看向首之合宜。',
    source, chapter: '总论', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['地理四看', '真假', '配合'],
    school: '形势派',
  },
  // ── 论龙 ──
  {
    id: 'KYMX_003',
    text: '龙者，山脉也。真龙必有起伏顿跌、开帐过峡，如生龙活虎，方有结作。',
    source, chapter: '论龙', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['龙', '起伏顿跌', '结作'],
    school: '形势派·龙法',
    // B1510：真龙起伏顿跌开帐过峡——龙脉起伏 produced token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '起伏顿跌', recommendation: '真龙必有起伏顿跌、开帐过峡，如生龙活虎方有结作（堪舆漫兴）' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYMX_004',
    text: '龙脉分三等：高山龙、丘陵龙、平洋龙。高山龙以势为主，平洋龙以水为龙。',
    source, chapter: '论龙', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['三等龙', '高山丘陵平洋', '势与水'],
    school: '形势派·龙法',
    // B1510：平洋龙以水为龙——平洋地 produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['flat_terrain'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '平洋龙', recommendation: '龙分三等：高山以势为主，平洋龙以水为龙（堪舆漫兴）' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYMX_005',
    text: '寻龙之要，先看祖山，次看少祖，再看父母山。祖山高大则龙脉源远流长，气力雄壮。',
    source, chapter: '论龙', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['寻龙', '祖山少祖', '气力'],
    school: '形势派·龙法',
  },
  // ── 论穴 ──
  {
    id: 'KYMX_006',
    text: '穴者，气聚之处也。如人之脐，如果之蒂。穴场宜藏风聚气，忌风吹水劫。',
    source, chapter: '论穴', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['穴', '气聚', '藏风聚气'],
    school: '形势派·穴法',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['wind_exposed'] },
      effect: { scoreDelta: -8, confidence: 0.85, aspect: '穴场风吹水劫', recommendation: '穴场宜藏风聚气，忌风吹水劫，风则气散不聚' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'KYMX_007',
    text: '点穴之法，先看龙脉止处，次看砂水交会，再看明堂端正。三者齐备，穴在其中。',
    source, chapter: '论穴', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['点穴', '龙止砂交', '明堂端正'],
    school: '形势派·穴法',
    // B1510：龙止砂水交会明堂端正——水聚 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '砂水交会', recommendation: '点穴之法：先看龙脉止处，次看砂水交会，再看明堂端正，三者齐备穴在其中（堪舆漫兴）' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYMX_008',
    text: '穴有四种：窝、钳、乳、突。窝穴如盆，钳穴如叉，乳穴如垂，突穴如泡。',
    source, chapter: '论穴', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['穴四种', '窝钳乳突', '形象'],
    school: '形势派·穴法',
  },
  // ── 论砂 ──
  {
    id: 'KYMX_009',
    text: '砂者，穴之护卫也。左青龙、右白虎、前朱雀、后玄武，四象俱全方为吉地。',
    source, chapter: '论砂', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['砂', '四象', '青龙白虎'],
    school: '形势派·砂法',
    rule: {
      dimension: 'sand',
      condition: { type: 'feature_match', features: ['four_symbols_complete'] },
      effect: { scoreDelta: 8, confidence: 0.85, aspect: '四象俱全', recommendation: '左青龙右白虎前朱雀后玄武四象俱全方为吉地' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'KYMX_010',
    text: '青龙宜高于白虎，白虎宜伏于青龙。龙高虎低，阴阳得位，主文武双全。',
    source, chapter: '论砂', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['青龙白虎', '龙高虎低', '阴阳得位'],
    school: '形势派·砂法',
    // B1519：青龙宜高白虎宜伏龙高虎低阴阳得位——龙虎均衡 derived token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_tiger_balanced'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '龙高虎低', recommendation: '龙高虎低阴阳得位，主文武双全（堪舆漫兴）' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYMX_011',
    text: '案山如几案，朝山如宾主。案宜近而低，朝宜远而秀。远近得宜，主发福绵长。',
    source, chapter: '论砂', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['案山朝山', '近低远秀', '发福'],
    school: '形势派·砂法',
  },
  // ── 论水 ──
  {
    id: 'KYMX_012',
    text: '水法之要，来水宜长宜曲，去水宜短宜直。来长去短，水聚明堂，主大富。',
    source, chapter: '论水', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['水法', '来长去短', '水聚明堂'],
    school: '形势派·水法',
    // B1500：来水宜长宜曲水聚明堂——来水弯曲 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '来长去短', recommendation: '水法之要：来水宜长宜曲去水宜短宜直，来长去短水聚明堂主大富（堪舆漫兴）' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYMX_013',
    text: '水口关锁，如门户紧闭。内有华表捍门，外有罗星禽星，方为真水口。',
    source, chapter: '论水', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['水口', '华表捍门', '罗星禽星'],
    school: '形势派·水法',
    // B1457 覆盖深化：水口关锁如门户紧闭——水口关锁 token（water_extended/yin/index 实产）为真水口之验
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '真水口', recommendation: '水口关锁如门户紧闭，内有华表捍门外有罗星禽星，方为真水口（堪舆漫兴·论水）' }, applicableTo: ['yin'] },
  },
  // ── 论向 ──
  {
    id: 'KYMX_014',
    text: '向者，穴之正面也。立向之法，以龙定穴，以水定向。龙水相配，向在其中。',
    source, chapter: '论向', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['立向', '龙水相配', '正面'],
    school: '形势派·向法',
  },
  {
    id: 'KYMX_015',
    text: '朝向宜与来龙相反，龙从来方来，穴朝去方立。龙坐相对，阴阳交泰。',
    source, chapter: '论向', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['朝向', '来龙相反', '阴阳交泰'],
    school: '形势派·向法',
  },
  // ── 论明堂 ──
  {
    id: 'KYMX_016',
    text: '明堂者，穴前平坦之地也。小明堂在穴前，中明堂在案山内，大明堂在朝山内。',
    source, chapter: '论明堂', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['明堂三种', '小明中明大明', '平坦'],
    school: '形势派·明堂',
  },
  {
    id: 'KYMX_017',
    text: '明堂宜宽阔平坦，忌逼仄倾斜。宽阔则气聚，平坦则气安。明堂端正，主出人方正。',
    source, chapter: '论明堂', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['明堂宽阔', '气聚气安', '端正'],
    school: '形势派·明堂',
    // B1500：明堂宜宽阔平坦忌逼仄倾斜——明堂 present produced token 正向（逼仄为反例）
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_present'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '堂宽气聚', recommendation: '明堂宜宽阔平坦忌逼仄倾斜：宽阔则气聚平坦则气安，明堂端正主出人方正（堪舆漫兴）' }, applicableTo: ['yin'] },
  },
  // ── 论龙脉结作 ──
  {
    id: 'KYMX_018',
    text: '龙脉结作有三种：正结、侧结、逆结。正结者龙脉直来直结，力量最大。',
    source, chapter: '论龙脉结作', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['三种结作', '正结侧结逆结', '力量'],
    school: '形势派·龙法',
  },
  {
    id: 'KYMX_019',
    text: '大龙结大穴，小龙结小穴。大龙如帝王，小龙如官吏。龙脉长短粗细，决定穴位大小贵贱。',
    source, chapter: '论龙脉结作', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['大小龙穴', '帝王官吏', '贵贱'],
    school: '形势派·龙法',
  },
  // ── 论风水要旨 ──
  {
    id: 'KYMX_020',
    text: '风水之法，得水为上，藏风次之。风到气散，水到气止。善相地者，必善用风水。',
    source, chapter: '论风水要旨', sourceUrl: baseUrl,
    sourceVerification: 'modern_composition',
    keywords: ['风水', '得水为上', '藏风'],
    school: '形势派',
  },
];
