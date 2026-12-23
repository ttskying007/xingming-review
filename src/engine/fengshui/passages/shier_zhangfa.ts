/**
 * 《十二杖法》— 杨筠松（唐）
 *
 * 点穴操作细则，详述十二种杖法的实际运用要领。
 * 原文来源：维基文库及壹风水网
 * 与《葬法倒杖·倒杖十二法》互为表里
 */
import { FengshuiPassage } from './types';

const source = '十二杖法';
const sourceUrl = 'https://zh.wikisource.org/zh-hans/%E6%92%BC%E9%BE%8D%E7%B6%93/%E8%91%AC%E6%B3%95%E5%80%92%E6%9D%96/%E5%80%92%E6%9D%96%E5%8D%81%E4%BA%8C%E6%B3%95';

export const shierZhangfaPassages: FengshuiPassage[] = [
  // ── 顺杖 ──
  {
    id: 'SEZF_001',
    text: '顺杖者，顺接来脉，正面点穴。脉缓中落，用顺杖以正受，穴如龙势软活，脉情逶迤。',
    source,
    chapter: '顺杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['顺杖', '顺接', '正面', '脉缓'],
    school: 'yanggong',
  },
  {
    id: 'SEZF_002',
    text: '顺杖之穴，要下砂逆关，前案特朝，胎水交结于前，大小横过锁断。',
    source,
    chapter: '顺杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['顺杖', '下砂逆关', '胎水'],
    school: 'yanggong',
    // B1463 覆盖深化：胎水交结于前，大小横过锁断——抱水锁穴 token（实产）为顺杖乘气之验
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_embrace'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '胎水交结', recommendation: '顺杖之穴要下砂逆关前案特朝，胎水交结于前大小横过锁断（十二杖法·顺杖）' }, applicableTo: ['yin'] },
  },
  // ── 逆杖 ──
  {
    id: 'SEZF_003',
    text: '逆杖者，来龙雄伟而长远，气脉又急又硬。点穴之法宜绕归一边，逆杖放棺而侧受，挫急势而归缓地。',
    source,
    chapter: '逆杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['逆杖', '侧受', '挫急归缓'],
    school: 'yanggong',
  },
  {
    id: 'SEZF_004',
    text: '逆杖之穴，葬后发福快速。此来龙其脉不能用顺杖，顺杖犯伏尸之凶。',
    source,
    chapter: '逆杖',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['逆杖', '发福', '犯伏尸'],
    school: 'yanggong',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['rushing_dragon_energy'] },
      effect: { scoreDelta: -6, confidence: 0.75, aspect: '脉急犯伏尸', recommendation: '来龙脉急不可顺杖正受，犯伏尸之凶，须逆杖侧受以挫急归缓' },
      applicableTo: ['yin'],
    },
  },
  // ── 缩杖 ──
  {
    id: 'SEZF_005',
    text: '缩杖者，脉甚急，就顶盖而葬。如柱剑之聚环头，谓之降煞穴。四山高峻环抱，本山低缠而脉短。',
    source,
    chapter: '缩杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['缩杖', '顶盖', '降煞穴'],
    school: 'yanggong',
  },
  // ── 缀杖 ──
  {
    id: 'SEZF_006',
    text: '缀杖者，势强脉急，就山麓低缓处顶脉实粘。于息气已脱之前，劲气既阑之后，稍离三尺，缓其悍急。',
    source,
    chapter: '缀杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['缀杖', '山麓', '实粘', '缓悍急'],
    school: 'yanggong',
  },
  // ── 开杖 ──
  {
    id: 'SEZF_007',
    text: '开杖者，脉气直来，势急而不可正受，须闪归一旁，避开正脉，另开穴场。如大斧劈开，取其旁气。',
    source,
    chapter: '开杖',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['开杖', '闪归', '旁气', '穴场'],
    school: 'yanggong',
  },
  // ── 穿杖 ──
  {
    id: 'SEZF_008',
    text: '穿杖者，形仰口小，如瘦体削木，气脉浅促，串其所来。取宛宛之中，凿孔穿入，侧撞斜插。',
    source,
    chapter: '穿杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['穿杖', '形仰', '凿孔穿入', '侧撞'],
    school: 'yanggong',
  },
  // ── 离杖 ──
  {
    id: 'SEZF_009',
    text: '离杖者，脉甚急就龙虚粘。如悬笔之垂珠滴，脱煞抛接。龙雄势猛，卸落平洋，结成盘珠。',
    source,
    chapter: '离杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['离杖', '虚粘', '悬笔', '盘珠'],
    school: 'yanggong',
  },
  // ── 没杖 ──
  {
    id: 'SEZF_010',
    text: '没杖者，形俯面饱，如肥乳顽金，气脉微茫，乘其所止，开金取水，阔理台道，端正沉葬。',
    source,
    chapter: '没杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['没杖', '形俯面饱', '开金取水'],
    school: 'yanggong',
  },
  // ── 对杖 ──
  {
    id: 'SEZF_011',
    text: '对杖者，上刚下柔，就刚柔交接处对脉中扦。平分缓急，刚柔相济，中正对撞，随势裁成。',
    source,
    chapter: '对杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['对杖', '刚柔交接', '中扦', '平分'],
    school: 'yanggong',
  },
  // ── 截杖 ──
  {
    id: 'SEZF_012',
    text: '截杖者，山长直体，如骑马脊，气脉不住，直卸前去。于稍停弱缓之处，随脉骑截，即骑龙斩关之穴。',
    source,
    chapter: '截杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['截杖', '直体', '骑龙斩关'],
    school: 'yanggong',
  },
  // ── 犯杖 ──
  {
    id: 'SEZF_013',
    text: '犯杖者，饶龙减虎，犯过脉中，如侵境相犯。即弃死挨生，外趋堂气，此多乳突结穴。',
    source,
    chapter: '犯杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['犯杖', '饶龙减虎', '弃死挨生'],
    school: 'yanggong',
  },
  // ── 顿杖 ──
  {
    id: 'SEZF_014',
    text: '顿杖者，气脉顿止，忽然平坦，穴星端方，脉气雄厚，就其顿处开窝结穴，乘气而葬。',
    source,
    chapter: '顿杖',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['顿杖', '顿止', '端方', '开窝'],
    school: 'yanggong',
  },
  // ── 杖法总论 ──
  {
    id: 'SEZF_015',
    text: '杖者，标杆也。用以定穴放棺，因来脉不同，杖法各异。十二杖法为点穴放棺之大法。',
    source,
    chapter: '杖法总论',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['杖', '标杆', '定穴放棺'],
    school: 'yanggong',
  },
  {
    id: 'SEZF_016',
    text: '先看来龙之脉气缓急，次审穴星之形俯仰，再察砂水之关锁缠护，然后定杖法以乘生气。',
    source,
    chapter: '杖法总论',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['来龙', '穴星', '砂水', '生气'],
    school: 'yanggong',
    // B1498：察砂水之关锁缠护定杖乘气——紧固围裹 derived token 正向
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['tight_enclosure'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '关锁缠护', recommendation: '先看来龙之脉气缓急次审穴星之形俯仰再察砂水之关锁缠护然后定杖法以乘生气（十二杖法）' }, applicableTo: ['yin'] },
  },
  {
    id: 'SEZF_017',
    text: '斗杖者，山长横体，如斗斧眼。龙势延袤，借堂收纳，贯腰架折，贴脊实倚，谓之驭煞。',
    source,
    chapter: '斗杖',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['斗杖', '横体', '驭煞', '贯腰'],
    school: 'yanggong',
  },
  {
    id: 'SEZF_018',
    text: '穴之乘气，如人饮水，冷暖自知。杖法之妙，存乎一心，非可拘泥于成法。',
    source,
    chapter: '杖法总论',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['乘气', '存乎一心', '成法'],
    school: 'yanggong',
  },
  {
    id: 'SEZF_019',
    text: '十二杖法，顺逆为纲，缩缀为变，开穿为辅，离没为奇，对截为巧，犯顿为绝。各有妙用，不可混施。',
    source,
    chapter: '杖法总论',
    sourceUrl,
    sourceVerification: 'inferred',
    keywords: ['十二杖法', '顺逆', '缩缀', '纲目'],
    school: 'yanggong',
  },
  {
    id: 'SEZF_020',
    text: '凡点穴先看来龙上有送龙为分，下有尽龙为合，中有正龙为个字。界限大小，皆从杖上推求。',
    source,
    chapter: '杖法总论',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['送龙', '尽龙', '正龙', '个字'],
    school: 'yanggong',
  },
];
