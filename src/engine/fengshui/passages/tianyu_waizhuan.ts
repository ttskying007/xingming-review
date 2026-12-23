/**
 * 《天玉经外传》— 旧题吴克诚（宋）撰，子吴景鸾续成
 *
 * 又名《吴公教子书》。与《天玉经》内传相辅，专论龙水配合、四大局
 * （金木水火）及四十八局之理。三合派核心经典之一。
 * 原文来源：维基文库、识典古籍、中国哲学书电子化计划
 * sourceVerification: 'verified_original'（广为引用的原文段落）
 */
import { FengshuiPassage } from './types';

const source = '天玉经外传';
const sourceUrl = 'https://zh.wikisource.org/zh-hans/%E5%A4%A9%E7%8E%89%E7%B6%93%E5%A4%96%E7%B7%A8';

export const tianyuWaizhuanPassages: FengshuiPassage[] = [
  // ── 总论 ──
  {
    id: 'TYWZ_001',
    text: '天玉外传，专论龙水配合之法。龙以山论，水以向推。二者相配，吉凶可断。',
    source, chapter: '总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙水配合', '山论', '向推', '吉凶'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_002',
    text: '支神为正，干神为零。正神为龙，零神为水。山上龙神不下水，水底龙神不上山。',
    source, chapter: '总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['支神', '干神', '正神', '零神', '龙神'],
    school: 'sanhe',
    rule: {
      dimension: 'facing',
      condition: { type: 'feature_match', features: ['zheng_shen_zheng_wei'] },
      effect: { scoreDelta: 7, confidence: 0.8, aspect: '正零神得位', recommendation: '正神为龙零神为水，山上龙神不下水水底龙神不上山，正零各得其位则吉' },
      applicableTo: ['yin', 'yang'],
    },
  },
  // ── 四大局 ──
  {
    id: 'TYWZ_003',
    text: '金局以巳酉丑为生旺墓，水从西方来为生水，从北方去为旺水，从东南方出为墓库。',
    source, chapter: '四大局·金局', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['金局', '巳酉丑', '生旺墓', '生水', '旺水'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_004',
    text: '木局以亥卯未为生旺墓，水从东方来为生水，从南方去为旺水，从西北方出为墓库。',
    source, chapter: '四大局·木局', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['木局', '亥卯未', '生旺墓'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_005',
    text: '水局以申子辰为生旺墓，水从北方来为生水，从东方去为旺水，从西南方出为墓库。',
    source, chapter: '四大局·水局', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水局', '申子辰', '生旺墓'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_006',
    text: '火局以寅午戌为生旺墓，水从南方来为生水，从西方去为旺水，从东北方出为墓库。',
    source, chapter: '四大局·火局', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['火局', '寅午戌', '生旺墓'],
    school: 'sanhe',
  },
  // ── 四十八局 ──
  {
    id: 'TYWZ_007',
    text: '四十八局者，以四大局各分十二向，共计四十八向。每一向各有龙水配合之法。',
    source, chapter: '四十八局', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['四十八局', '四大局', '十二向', '龙水配合'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_008',
    text: '正生向者，立生方之向，收旺方之水。旺向旺水，丁财两旺。',
    source, chapter: '四十八局·正生向', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['正生向', '生方', '旺方', '丁财两旺'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_009',
    text: '正旺向者，立旺方之向，收生方之水。生来旺去，富贵双全。',
    source, chapter: '四十八局·正旺向', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['正旺向', '旺方', '生方', '富贵双全'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_010',
    text: '自生向者，以本局之生方为向，借他局之旺水。虽非正配，亦有可取。',
    source, chapter: '四十八局·自生向', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['自生向', '借旺水', '非正配'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_011',
    text: '自旺向者，以本局之旺方为向，借他局之生水。变通之法，灵活运用。',
    source, chapter: '四十八局·自旺向', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['自旺向', '借生水', '变通'],
    school: 'sanhe',
  },
  // ── 龙水配合 ──
  {
    id: 'TYWZ_012',
    text: '龙要合向，向要合水。龙向水三者皆合，方为全吉。一有不合，吉凶参半。',
    source, chapter: '龙水配合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙合向', '向合水', '三者皆合'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_013',
    text: '零山作零向，发财禄。而抱养零山作正向，当进舍而奸生。',
    source, chapter: '龙水配合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['零山', '零向', '财禄', '抱养'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_014',
    text: '支在龙贵两相生，相生家当贵。相克绝人丁，须防相冲。',
    source, chapter: '龙水配合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['支龙', '相生', '相克', '绝人丁'],
    school: 'sanhe',
  },
  // ── 水法 ──
  {
    id: 'TYWZ_015',
    text: '水之来去，关系一家祸福。来水宜生旺，去水宜墓绝。生来旺去，大吉大利。',
    source, chapter: '水法', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['来水', '去水', '生旺', '墓绝'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_016',
    text: '水从生方来，谓之生水。水从旺方来，谓之旺水。生水旺水俱宜来不宜去。',
    source, chapter: '水法', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['生水', '旺水', '宜来不宜去'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_017',
    text: '水从墓方去，谓之墓水。从绝方去，谓之绝水。墓水绝水俱宜去不宜来。',
    source, chapter: '水法', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['墓水', '绝水', '宜去不宜来'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_018',
    text: '黄泉水者，庚丁坤上是黄泉，乙丙须防巽水先，甲癸向中休见艮，辛壬水路怕当乾。',
    source, chapter: '水法·黄泉', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['黄泉水', '庚丁坤', '乙丙巽', '甲癸艮', '辛壬乾'],
    school: 'sanhe',
    // B1471：黄泉诀——黄泉水 token（derived，when 依赖 produced water_exit_present）为大凶水验（负向）
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['yellow_spring_water'] }, effect: { scoreDelta: -3, confidence: 0.75, aspect: '黄泉杀', recommendation: '庚丁坤上是黄泉，乙丙须防巽水先，甲癸向中休见艮，辛壬水路怕当乾（天玉经外传·黄泉诀）' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 分房 ──
  {
    id: 'TYWZ_019',
    text: '一龙生处有三龙，四龙顺序自然均发。惟三龙兼土，水土生旺墓皆同。',
    source, chapter: '分房', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['一龙三龙', '四龙', '分房', '均发'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_020',
    text: '长房看左边青龙，二房看明堂朝案，三房看右边白虎。各房吉凶，以此推断。',
    source, chapter: '分房', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['长房', '二房', '三房', '青龙', '白虎'],
    school: 'sanhe',
  },
  // ── 向法 ──
  {
    id: 'TYWZ_021',
    text: '立向之法，先看水来何处，水去何方。以水定局，以局定向。',
    source, chapter: '向法', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['立向', '水来', '水去', '以水定局'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_022',
    text: '兼向之法，须看阴阳。阳不可兼阴，阴不可兼阳。阴阳混杂，祸患无穷。',
    source, chapter: '向法', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['兼向', '阴阳', '混杂', '祸患'],
    school: 'sanhe',
  },
  // ── 杂论 ──
  {
    id: 'TYWZ_023',
    text: '吉地宜吉向，凶地无吉向。地有大小，向有吉凶。须量地裁向，不可一概而论。',
    source, chapter: '杂论', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['吉地', '凶地', '量地裁向'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_024',
    text: '水聚天心，四水归堂，此为大吉之局。水散不聚，财来财去终成空。',
    source, chapter: '杂论', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['水聚天心', '四水归堂', '水散不聚'],
    school: 'sanhe',
  },
  {
    id: 'TYWZ_025',
    text: '龙真穴正，水吉向合，四者兼备，方为全吉。缺一不可，慎之慎之。',
    source, chapter: '杂论', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['龙真穴正', '水吉向合', '四者兼备'],
    school: 'sanhe',
  },
];
