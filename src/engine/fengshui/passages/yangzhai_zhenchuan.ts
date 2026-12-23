/**
 * 《阳宅真传秘诀》条文库
 *
 * 明·李邦祥编集，六卷，明万历二十七年远堂熊云滨刊本。
 * 明代阳宅形法专著，以屋形篇为精华：将堂屋接厦、屋脊形态、重屋高低等
 * 宅体形态归为吉凶格（耳房/焦尾房/露骨房/工字屋/回字屋等），
 * 兼论门屋比例、门楼制式、天井深浅与明堂宽窄，属形法派阳宅断诀体系。
 * 底本为灰度胶片影印本 OCR 识别校对，断语按上下文校勘，标 paraphrased。
 */
import type { FengshuiPassage } from './types';

const source = '阳宅真传秘诀';

export const yangzhaiZhenchuanPassages: FengshuiPassage[] = [
  // ── 屋形篇 · 接厦诸格 ──
  {
    id: 'YZZC_001',
    text: '单耳房者，堂东头接小屋是也。主大小不安、伤畜逃亡、父子不睦，灾侵火光难避。',
    source,
    chapter: '屋形篇',
    sourceVerification: 'paraphrased',
    keywords: ['单耳房', '堂头接厦', '父子不睦'],
    school: '形法派·阳宅',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['single_ear_annex'] },
      effect: { scoreDelta: -5, confidence: 0.75, aspect: '单耳房', recommendation: '堂屋单头接小屋为单耳房，主不安不睦，宜拆去或补齐另一头' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZZC_002',
    text: '双耳房者，堂两头接小屋是也。主家破人亡、大小不利、人命横破财、暗疾血光。朋房者，堂屋靠山两头有屋也，主是非灾祸口舌破财，拆之则吉。',
    source,
    chapter: '屋形篇',
    sourceVerification: 'paraphrased',
    keywords: ['双耳房', '朋房', '两头接屋'],
    school: '形法派·阳宅',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['double_ear_annex'] },
      effect: { scoreDelta: -6, confidence: 0.75, aspect: '双耳朋房', recommendation: '堂屋两头接小屋主是非破财，拆之则吉' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZZC_003',
    text: '焦尾房者，东西南北左右前后接新椽盖厦是也。主子孙不旺、阴盛阳衰、火光病灾，急宜拆之。',
    source,
    chapter: '屋形篇',
    sourceVerification: 'paraphrased',
    keywords: ['焦尾房', '接椽盖厦', '阴盛阳衰'],
    school: '形法派·阳宅',
  },
  {
    id: 'YZZC_004',
    text: '露骨房者，屋脊两头露者是也，主刑耗人灾哭泣不安，截去吉。露肘房者，乃人家房屋不齐盖合也，主阴人病、长子亡、小口灾、火盗频侵。',
    source,
    chapter: '屋形篇',
    sourceVerification: 'paraphrased',
    keywords: ['露骨房', '露肘房', '屋脊露头'],
    school: '形法派·阳宅',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['exposed_ridge_roof'] },
      effect: { scoreDelta: -5, confidence: 0.75, aspect: '露骨露肘', recommendation: '屋脊露头、盖合不齐主刑耗病灾，宜截齐修整' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZZC_005',
    text: '工字屋者，三重屋中间低、前后高，如工字，皆主不吉。回字屋者，前后有房中心又盖房者是也，主先富后贫、人命官非破家，渐退宜塞心地。',
    source,
    chapter: '屋形篇',
    sourceVerification: 'paraphrased',
    keywords: ['工字屋', '回字屋', '中低前后高'],
    school: '形法派·阳宅',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['gong_shape_house', 'hui_shape_house'] },
      effect: { scoreDelta: -6, confidence: 0.75, aspect: '工字回字屋', recommendation: '三重屋中间低如工字、院心加盖如回字皆主退败，忌之' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZZC_006',
    text: '阳房者，如有一座堂屋前后无别屋、两边无房者是也，主小口不利，有两房相合则吉，偏合偏兴皆破财招口舌大凶。孤阳房男人必损，孤阴房女人必患；纯阴房者是火屋金屋是也，主阴旺阳衰，盖土则吉。',
    source,
    chapter: '屋形篇',
    sourceVerification: 'paraphrased',
    keywords: ['孤阳房', '孤阴房', '独堂无护'],
    school: '形法派·阳宅',
  },
  // ── 五星屋形 ──
  {
    id: 'YZZC_007',
    text: '木星垂其头者，木位高头垂下小厦，主男女离散奴婢逃流。金星半边枯者，金星两头垂下小厦，主阴盛阳衰、财耗财散。火星垂其翅者，主口舌纷然、居家不利。水星拽其尾者，主男女不孝、盗贼时起、家业不荣。',
    source,
    chapter: '屋形篇·五星形',
    sourceVerification: 'paraphrased',
    keywords: ['五星屋形', '垂头垂翅', '屋星带煞'],
    school: '形法派·阳宅',
  },
  {
    id: 'YZZC_008',
    text: '基地有五形，星形相顺富贵发财人丁旺相。屋形方而正者为佳，大抵富贵不离金土体。若阴欺阳、阳欺阴，阴阳相克，人口不利六畜不兴。',
    source,
    chapter: '屋形篇·五星形',
    sourceVerification: 'paraphrased',
    keywords: ['基地五形', '金土为贵', '方正为佳'],
    school: '形法派·阳宅',
  },
  // ── 重屋高低 ──
  {
    id: 'YZZC_009',
    text: '如两重房子，后屋基地要高尺许：前堂高一丈，第二重之屋宜高一丈五寸，第三重谓之后堂再加高，前低后高子孙英豪。若两重屋一向而后屋基地不高、尺寸平平，冷退主败家，其屋不出二代必易主矣。前高后低，子孙夭折主官事。',
    source,
    chapter: '相宅章',
    sourceVerification: 'paraphrased',
    keywords: ['前低后高', '重屋递升', '前高后低败家'],
    school: '形法派·阳宅',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['front_high_back_low'] },
      effect: { scoreDelta: -6, confidence: 0.8, aspect: '前高后低', recommendation: '重屋宜前低后高递升，前高后低主退败易主' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZZC_010',
    text: '新房生旺旧屋损人破财：新屋欺旧屋者财迟可入、人丁不旺；旧屋克新屋者人财俱不利，更主横来贼盗及官非退财，相克者大凶。两重堂屋对向、中开天井、墙壁隔断，主家不和财退。',
    source,
    chapter: '相宅章',
    sourceVerification: 'paraphrased',
    keywords: ['新旧相欺', '堂屋隔断', '家不和'],
    school: '形法派·阳宅',
  },
  // ── 门屋比例 ──
  {
    id: 'YZZC_011',
    text: '屋大门小谓之闭气，主病；屋小门大谓之泄气，退财。凡造门楼高大欺屋，主宅长先亡、横死小口招灾；如有牌坊高大欺屋亦然，捐妻子惹愆、有官则被劾退职、招火灾招盗损。',
    source,
    chapter: '相宅章·门楼',
    sourceVerification: 'paraphrased',
    keywords: ['屋大门小闭气', '屋小门大泄气', '门楼欺屋'],
    school: '形法派·阳宅',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['gate_tower_oversized'] },
      effect: { scoreDelta: -6, confidence: 0.8, aspect: '门楼欺屋', recommendation: '门楼牌坊高大欺屋主宅长先伤，门屋须大小相称' },
      applicableTo: ['yang'],
    },
  },
  // ── 天井 ──
  {
    id: 'YZZC_012',
    text: '天井当如棋盘，不宜太深太阔：太深则财不聚，基址高低不分而天井又深者必主败家。天井四方阔一丈有五寸许、深一尺五寸、四围阳沟只可五寸许便是。天井水不宜对门出、不宜对柱、不放宅主年命上。凡天井有假山，主心气痛咳嗽。',
    source,
    chapter: '相宅章·天井',
    sourceVerification: 'paraphrased',
    keywords: ['天井如棋盘', '太深败家', '天井水忌对门'],
    school: '形法派·阳宅',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['courtyard_too_deep'] },
      effect: { scoreDelta: -5, confidence: 0.75, aspect: '天井太深', recommendation: '天井宜浅平如棋盘，太深则财不聚主败家' },
      applicableTo: ['yang'],
    },
  },
  // ── 明堂与宅外 ──
  {
    id: 'YZZC_013',
    text: '明堂与中庭一般：明堂墙迫窄损人；明堂不宜太阔，阔则荡气主不聚财。前有高楼再加明堂狭窄，主有人命败家。明堂浅者福人财两旺，深者属阴出寡孀。明堂栽花主女子邪淫、男子目疾。',
    source,
    chapter: '相宅章·明堂形',
    sourceVerification: 'paraphrased',
    keywords: ['明堂迫窄', '明堂宜浅', '高楼压堂'],
    school: '形法派·阳宅',
  },
  {
    id: 'YZZC_014',
    text: '凡宅要左有流水谓之生气，右有长路谓之气，前有沼池谓之聚气，后有丘阜嗣靠山最贵。东有流水吉，南有大路富贵。两边厢楼高过正堂谓之欺主不吉。',
    source,
    chapter: '相宅章·宅外形',
    sourceVerification: 'paraphrased',
    keywords: ['左流水右长路', '前池后靠', '厢楼欺主'],
    school: '形法派·阳宅',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['wing_higher_than_main'] },
      effect: { scoreDelta: -5, confidence: 0.75, aspect: '厢楼欺主', recommendation: '两边厢楼高过正堂谓之欺主，宜降厢正尊卑' },
      applicableTo: ['yang'],
    },
  },
];
