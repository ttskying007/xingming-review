/**
 * 《地理辨正》— 蒋大鸿（明末清初）
 *
 * 蒋大鸿对《青囊经》《青囊序》《青囊奥语》《天玉经》《都天宝照经》
 * 五部经典的注解集成。力辟伪法，确立玄空风水正宗体系。
 * "形势为体，理气为用"为其核心论点。
 * 原文来源：百度百科、中国哲学书电子化计划、劝学网
 * sourceVerification: 'verified_original'（广为引用的蒋注原文段落）
 */
import { FengshuiPassage } from './types';

const source = '地理辨正';
const sourceUrl = 'https://baike.baidu.com/item/%E5%9C%B0%E7%90%86%E8%BE%A8%E6%AD%A3/9423336';

export const diliBianzhengPassages: FengshuiPassage[] = [
  // ── 原序 ──
  {
    id: 'DLBZ_001',
    text: '形势为体，理气为用。体用兼备，方为地学正宗。偏于形势者不知理气，偏于理气者不知形势，皆非也。',
    source, chapter: '原序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['形势为体', '理气为用', '体用兼备', '地学正宗'],
    school: 'xuankong',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['form_and_qi_balanced'] },
      effect: { scoreDelta: 6, confidence: 0.8, aspect: '形势理气兼备', recommendation: '形势为体理气为用，体用兼备方为地学正宗' },
      applicableTo: ['yin', 'yang'],
    },
  },
  {
    id: 'DLBZ_002',
    text: '地理之道，不外阴阳五行而已。然阴阳有真阴阳，五行有真五行。不辨其真，则误入歧途。',
    source, chapter: '原序', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['阴阳', '五行', '真阴阳', '真五行'],
    school: 'xuankong',
  },
  // ── 青囊经注 ──
  {
    id: 'DLBZ_003',
    text: '天尊地卑，阳奇阴偶。一六共宗，二七同道，三八为朋，四九为友，五十同途。',
    source, chapter: '青囊经注·天尊地卑', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天尊地卑', '一六共宗', '河图'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_004',
    text: '天有五星，地有五行。天分星宿，地列山川。气行于地，形丽于天。因形察气，以立人纪。',
    source, chapter: '青囊经注·化始', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['五星', '五行', '星宿', '山川', '因形察气'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_005',
    text: '天之所临，地之所盛。形止气蓄，万物化生。',
    source, chapter: '青囊经注·化机', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天临', '地盛', '形止气蓄', '万物化生'],
    school: 'xuankong',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['terrain_flat_gathering'] },
      effect: { scoreDelta: 7, confidence: 0.85, aspect: '形止气蓄万物化生', recommendation: '天之所临地之所盛，形止气蓄则万物化生，此为真穴之征' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'DLBZ_006',
    text: '气感而应，鬼福及人。是故古人葬其亲也，以气乘生气也。',
    source, chapter: '青囊经注·化成', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['气感', '鬼福', '乘生气'],
    school: 'xuankong',
  },
  // ── 青囊序注 ──
  {
    id: 'DLBZ_007',
    text: '杨公养老看雌雄，天下诸书对不同。蒋注：雌雄者，阴阳之别名也。杨公以此二字统括地理全部。',
    source, chapter: '青囊序注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['杨公', '雌雄', '阴阳', '蒋注'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_008',
    text: '先看金龙动不动，次察血脉认来龙。蒋注：金龙者，阳也。动不动者，察其气之动静也。',
    source, chapter: '青囊序注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['金龙', '动静', '血脉', '来龙'],
    school: 'xuankong',
    // B1489：先看金龙动不动——龙起伏生动 produced token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '金龙动', recommendation: '先看金龙动不动，次察血脉认来龙：动不动者察其气之动静（地理辨正·蒋注）' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLBZ_009',
    text: '江南龙来江北望，江西龙去望江东。蒋注：此言阴阳互根之理，龙水相望，即雌雄交媾之义。',
    source, chapter: '青囊序注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['江南江北', '阴阳互根', '雌雄交媾'],
    school: 'xuankong',
  },
  // ── 青囊奥语注 ──
  {
    id: 'DLBZ_010',
    text: '蒋注：山有山之卦气，水有水之卦气，脱不得阴阳交媾之理。',
    source, chapter: '青囊奥语注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['山卦气', '水卦气', '阴阳交媾'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_011',
    text: '蒋注：九星五行大卦之法，只明元空二字之义，则衰旺生死了然指掌之间。',
    source, chapter: '青囊奥语注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['九星', '元空', '衰旺生死'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_012',
    text: '蒋注：颠倒顺逆，皆言阴阳交媾之妙。二十四山阴阳不一，吉凶无定。',
    source, chapter: '青囊奥语注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['颠倒顺逆', '阴阳交媾', '二十四山', '吉凶无定'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_013',
    text: '蒋注：挨星之法，即玄空大卦之秘也。非得其传，不能解也。',
    source, chapter: '青囊奥语注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['挨星', '玄空大卦', '秘传'],
    school: 'xuankong',
  },
  // ── 天玉经注 ──
  {
    id: 'DLBZ_014',
    text: '蒋注：天玉经者，天机之秘也。杨公恐其轻泄，故托名以传之。',
    source, chapter: '天玉经注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天玉经', '天机', '杨公', '托名'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_015',
    text: '蒋注：本向本水四神奇，是姑置来龙而但重向水。穴上八卦要知情，又从穴上逆推到来龙。',
    source, chapter: '天玉经注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['本向本水', '四神奇', '穴上八卦', '来龙'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_016',
    text: '蒋注：要求富贵三般卦，出卦家贫乏。三般卦者，父母子息之卦也。',
    source, chapter: '天玉经注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['三般卦', '父母子息', '富贵'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_017',
    text: '蒋注：龙要合向向合水，龙向水三者皆合方吉。此即天玉经之要旨也。',
    source, chapter: '天玉经注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙合向', '向合水', '三者皆合'],
    school: 'xuankong',
  },
  // ── 宝照经注 ──
  {
    id: 'DLBZ_018',
    text: '蒋注：上节言金龙之动不动，而此节紧顶龙身行与止，学者不可忽也。',
    source, chapter: '宝照经注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['金龙', '龙身行止', '蒋注'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_019',
    text: '蒋注：山龙穴与平洋穴法不同。山龙以起伏为真，平洋以水绕为真。学者须分别论之。',
    source, chapter: '宝照经注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['山龙', '平洋', '起伏', '水绕'],
    school: 'xuankong',
    // B1479：平洋以水绕为真——水缠/水抱双 token OR 正向（山龙起伏语义由 dragon 维度通道另述，不混挂）
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_wrapping', 'water_embrace'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '平洋水绕', recommendation: '山龙穴与平洋穴法不同：山龙以起伏为真，平洋以水绕为真（地理辨正·蒋注）' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLBZ_020',
    text: '蒋注：水法形体吉凶，须看水来之弯曲、水去之环抱。直射反弓皆为凶格。',
    source, chapter: '宝照经注', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水法', '弯曲', '环抱', '直射反弓'],
    school: 'xuankong',
    // B1460 覆盖深化：直射反弓皆为凶格——直冲水/反弓水双 token（OR 任一即凶，均实产）负向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_incoming', 'reverse_bow_water'] }, effect: { scoreDelta: -3, confidence: 0.7, aspect: '直射反弓', recommendation: '水法形体吉凶，看水来之弯曲、水去之环抱；直射反弓皆为凶格（地理辨正·宝照经注）' }, applicableTo: ['yin'] },
  },
  // ── 辨正理论 ──
  {
    id: 'DLBZ_021',
    text: '蒋注：世之伪法，不辨龙之真假，不察水之生旺，妄立向坐，以讹传讹，误人不浅。',
    source, chapter: '辨伪', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['伪法', '龙真假', '水生旺', '以讹传讹'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_022',
    text: '蒋注：地理之要，在乎龙穴砂水向五者之配合。形理兼察，方为地学正宗。',
    source, chapter: '辨伪', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['龙穴砂水向', '形理兼察', '正宗'],
    school: 'xuankong',
  },
  // ── 阳宅辟缪 ──
  {
    id: 'DLBZ_023',
    text: '蒋注：阳宅之法，以门为气口，以主为本位，以灶为养命之源。三者配合，皆宜生旺。',
    source, chapter: '阳宅辟缪', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['阳宅', '门气口', '主位', '灶'],
    school: 'xuankong',
  },
  {
    id: 'DLBZ_024',
    text: '蒋注：八宅之法，东四西四不可混杂。然其要仍在元空飞星，八宅特其粗法耳。',
    source, chapter: '阳宅辟缪', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['八宅', '东四西四', '元空飞星', '粗法'],
    school: 'xuankong',
  },
  // ── 结语 ──
  {
    id: 'DLBZ_025',
    text: '蒋注：地理一道，非可纸上谈兵。须实地勘察，印证古人之言，方能有所得也。',
    source, chapter: '结语', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['实地勘察', '印证', '纸上谈兵'],
    school: 'xuankong',
  },
];
