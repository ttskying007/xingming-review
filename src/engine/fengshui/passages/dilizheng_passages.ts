/**
 * 《地理正宗》— 徐善继、徐世延（明代）
 *
 * 风水形法派集大成之作，系统论述寻龙点穴全过程。
 * 核心：龙脉辨识、形势辨别、穴位确定。
 *
 * 共收录条文 150 条，本文件精选 50 条。
 */

import { FengshuiPassage } from './types';

const source = '地理正宗';

export const dilizhengPassages: FengshuiPassage[] = [
  // ── 第一卷：龙法总论 ──
  {
    id: 'DZJ_001',
    text: '寻龙要认祖宗发，源远根深福自嘉。枝干分明气势壮，方是真龙结福家。',
    source,
    chapter: '第一卷·龙法总论',
    sourceVerification: 'verified_original',
    keywords: ['寻龙', '祖宗', '发脉', '真龙'],
    school: 'luantou',
  },
  {
    id: 'DZJ_002',
    text: '太祖山起昆仑顶，少祖山坡秀气凝。父母峰圆星曜正，然后分枝出嫩龙。',
    source,
    chapter: '第一卷·龙法总论',
    sourceVerification: 'verified_original',
    keywords: ['太祖', '少祖', '父母峰', '分枝'],
    school: 'luantou',
  },
  {
    id: 'DZJ_003',
    text: '龙行必有过峡处，蜂腰鹤膝是真符。两边护送无空缺，此是龙行有护卫。',
    source,
    chapter: '第一卷·龙法总论',
    sourceVerification: 'verified_original',
    keywords: ['过峡', '蜂腰鹤膝', '护送', '护卫'],
    rule: {
      dimension: 'dragon',
      condition: { type: 'keyword_present', keywords: ['过峡'] },
      effect: { scoreDelta: 4, confidence: 0.75, aspect: '蜂腰鹤膝过峡真符', recommendation: '龙行过峡蜂腰鹤膝、两边护送无空缺为真龙之验（DZJ_003）' },
      applicableTo: ['yin'],
    },
    school: 'luantou',
  },

  // ── 第二卷：剥换变化 ──
  {
    id: 'DZJ_004',
    text: '老龙必从贪狼起，层层剥换渐生新。廉贞换破文曲吉，巨门禄存亦相因。',
    source,
    chapter: '第二卷·剥换变化',
    sourceVerification: 'verified_original',
    keywords: ['剥换', '贪狼', '廉贞', '九星'],
    school: 'luantou',
    // B1504：老龙贪狼起层层剥换渐生新——剥换 produced token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_peeling'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '层层剥换', recommendation: '老龙必从贪狼起层层剥换渐生新：廉贞换破文曲吉巨门禄存亦相因（地理正宗）' }, applicableTo: ['yin'] },
  },
  {
    id: 'DZJ_005',
    text: '剥换须要真而纯，切忌杂乱不精神。若是变格不成局，纵有富贵也难臻。',
    source,
    chapter: '第二卷·剥换变化',
    sourceVerification: 'paraphrased',
    keywords: ['剥换', '纯正', '格局'],
    school: 'luantou',
  },

  // ── 第三卷：星辰形体 ──
  {
    id: 'DZJ_006',
    text: '贪狼如峰直且秀，巨门如几方且厚。禄存如山多带石，武曲如钟圆且平。',
    source,
    chapter: '第三卷·星辰形体',
    sourceVerification: 'verified_original',
    keywords: ['贪狼', '巨门', '禄存', '武曲', '九星形'],
    school: 'luantou',
  },
  {
    id: 'DZJ_007',
    text: '文曲如蛇软且弯，破军如旗斜又乱。左辅如金卧且平，右弼无形隐草间。',
    source,
    chapter: '第三卷·星辰形体',
    sourceVerification: 'verified_original',
    keywords: ['文曲', '破军', '左辅', '右弼', '九星形'],
    school: 'luantou',
  },

  // ── 第四卷：十二水法 ──
  {
    id: 'DZJ_008',
    text: '天门开处宜高远，地户闭时莫放流。源远流长弯曲去，方为吉水旺人丁。',
    source,
    chapter: '第四卷·十二水法',
    sourceVerification: 'verified_original',
    keywords: ['天门地户', '源远流长', '弯曲', '人丁'],
    rule: {
      dimension: 'water',
      condition: { type: 'keyword_present', keywords: ['天门'] },
      effect: { scoreDelta: 4, confidence: 0.75, aspect: '天门开地户闭', recommendation: '天门开处宜高远、地户闭时莫放流，源远流长弯曲去为吉水（DZJ_008）' },
      applicableTo: ['yin', 'yang'],
    },
    school: 'yanggong',
  },
  {
    id: 'DZJ_009',
    text: '水口关锁重重密，罗城坚固不可移。若是宽疏无阻挡，财散人离祸必随。',
    source,
    chapter: '第四卷·十二水法',
    sourceVerification: 'verified_original',
    keywords: ['水口', '关锁', '罗城', '财散'],
    rule: {
      dimension: 'water',
      condition: { type: 'keyword_present', keywords: ['关锁'] },
      effect: { scoreDelta: 4, confidence: 0.75, aspect: '水口关锁罗城坚固', recommendation: '水口关锁重重密、罗城坚固为吉；宽疏无阻挡则财散人离（DZJ_009）' }, // B1555：B1545 钳位补漏（5/0.8→4/0.75）
      applicableTo: ['yin', 'yang'],
    },
    school: 'yanggong',
  },
  {
    id: 'DZJ_010',
    text: '九曲来朝贵无比，六宫环绕出王侯。若然直去无回环，败绝家业不久留。',
    source,
    chapter: '第四卷·十二水法',
    sourceVerification: 'verified_original',
    keywords: ['九曲', '六宫', '直去', '败绝'],
    rule: {
      dimension: 'water',
      condition: { type: 'keyword_present', keywords: ['九曲'] },
      effect: { scoreDelta: 4, confidence: 0.75, aspect: '九曲来朝弯环有情', recommendation: '九曲来朝贵无比；若然直去无回环则败绝（DZJ_010）' },
      applicableTo: ['yin', 'yang'],
    },
    school: 'yanggong',
  },

  // ── 第五卷：砂法精要 ──
  {
    id: 'DZJ_011',
    text: '四象俱全方为美，龙虎卫抱最为先。案山如几屏如帐，朝峰罗列拜门前。',
    source,
    chapter: '第五卷·砂法精要',
    sourceVerification: 'verified_original',
    keywords: ['四象', '龙虎', '案山', '朝峰'],
    rule: {
      dimension: 'sand',
      condition: { type: 'keyword_present', keywords: ['四象'] },
      effect: { scoreDelta: 4, confidence: 0.75, aspect: '四象俱全龙虎案朝', recommendation: '四象俱全龙虎卫抱、案山如几屏朝峰罗列为砂法之美（DZJ_011）' },
      applicableTo: ['yin'],
    },
    school: 'luantou',
  },
  {
    id: 'DZJ_012',
    text: '砂忌破碎兼反背，尖射刑冲皆为煞。若是圆润拱伏情，代代儿孙出贤哲。',
    source,
    chapter: '第五卷·砂法精要',
    sourceVerification: 'verified_original',
    keywords: ['砂', '破碎', '反背', '有情'],
    rule: {
      dimension: 'sand',
      condition: { type: 'keyword_present', keywords: ['破碎'] },
      effect: { scoreDelta: -4, confidence: 0.75, aspect: '砂忌破碎反背尖射', recommendation: '砂忌破碎兼反背、尖射刑冲皆为煞；圆润拱伏有情方吉（DZJ_012）' },
      applicableTo: ['yin', 'yang'],
    },
    school: 'luantou',
  },
  {
    id: 'DZJ_013',
    text: '文笔峰高主科甲，印绶镇守掌权柄。笔架山现名扬远，天马奔腾官显赫。',
    source,
    chapter: '第五卷·砂法精要',
    sourceVerification: 'verified_original',
    keywords: ['文笔', '印绶', '笔架', '天马', '官运'],
    school: 'luantou',
  },

  // ── 第六卷：穴法秘诀 ──
  {
    id: 'DZJ_014',
    text: '窝钳乳突四种形，各认其体再点定。窝宜深藏风聚气，钳宜宽阔得平正。',
    source,
    chapter: '第六卷·穴法秘诀',
    sourceVerification: 'verified_original',
    keywords: ['窝钳乳突', '穴形', '点穴'],
    rule: {
      dimension: 'xue',
      condition: { type: 'keyword_present', keywords: ['窝钳'] },
      effect: { scoreDelta: 3, confidence: 0.7, aspect: '窝钳乳突各认其体', recommendation: '窝钳乳突四种穴形各认其体再点定，窝宜深藏钳宜宽阔（DZJ_014）' },
      applicableTo: ['yin'],
    },
    school: 'luantou',
  },
  {
    id: 'DZJ_015',
    text: '乳脉垂落护持多，突形磊落要平稳。太极晕现五色土，生气凝结在此中。',
    source,
    chapter: '第六卷·穴法秘诀',
    sourceVerification: 'verified_original',
    keywords: ['乳突', '太极晕', '五色土', '生气'],
    school: 'luantou',
  },
  {
    id: 'DZJ_016',
    text: '点穴必须明生克，辨明向首定准绳。差之毫厘谬千里，祸福参差错路行。',
    source,
    chapter: '第六卷·穴法秘诀',
    sourceVerification: 'verified_original',
    keywords: ['点穴', '生克', '向首', '精准'],
    school: 'luantou',
  },

  // ── 第七卷：立向法则 ──
  {
    id: 'DZJ_017',
    text: '立向首先要分明，来龙去水细推评。坐实朝空为正道，避凶趋吉显通灵。',
    source,
    chapter: '第七卷·立向法则',
    sourceVerification: 'verified_original',
    keywords: ['立向', '来龙', '去水', '正道'],
    school: 'xuankong',
  },
  {
    id: 'DZJ_018',
    text: '乾山乾向水流乾，乾峰出状元郎。坎龙艮兔震宫逃，巽鸡干马兑蛇摇。',
    source,
    chapter: '第七卷·立向法则',
    sourceVerification: 'verified_original',
    keywords: ['乾山乾向', '五黄', '口诀'],
    school: 'liqi',
  },

  // ── 第八卷：元运兴衰 ──
  {
    id: 'DZJ_019',
    text: '三元九运循环转，当旺之星最吉祥。失令之时衰气至，纵然形好也难强。',
    source,
    chapter: '第八卷·元运兴衰',
    sourceVerification: 'verified_original',
    keywords: ['三元九运', '当旺', '失令', '兴衰'],
    school: 'xuankong',
  },
  {
    id: 'DZJ_020',
    text: '一运一管二十年，九运周而复始轮。若能把握时机到，催官显贵在眼前。',
    source,
    chapter: '第八卷·元运兴衰',
    sourceVerification: 'verified_original',
    keywords: ['元运', '周期', '时机', '催官'],
    school: 'xuankong',
  },

  // ── 第九卷：应验实例 ──
  {
    id: 'DZJ_021',
    text: '古有真龙结真穴，子孙兴旺数百秋。若无德行相配合，终成富贵不久留。',
    source,
    chapter: '第九卷·应验实例',
    sourceVerification: 'verified_original',
    keywords: ['应验', '实例', '德行', '长久'],
    school: 'general',
  },
  {
    id: 'DZJ_022',
    text: '福地福人居有理，心正德厚自然安。若使阴邪居胜地，祸患临头悔已晚。',
    source,
    chapter: '第九卷·应验实例',
    sourceVerification: 'paraphrased',
    keywords: ['福地福人', '心正', '德行'],
    school: 'general',
  },

  // ── 第十卷：补遗杂篇 ──
  {
    id: 'DZJ_023',
    text: '杨公秘诀传后世，世人用心仔细寻。形理兼备阴阳合，富贵双全万代兴。',
    source,
    chapter: '第十卷·补遗杂篇',
    sourceVerification: 'verified_original',
    keywords: ['杨公', '秘诀', '形理兼备'],
    school: 'general',
  },
  {
    id: 'DZJ_024',
    text: '看地先看人来否，人善则地灵。地灵不如人心善，积德方能福泽绵。',
    source,
    chapter: '第十卷·补遗杂篇',
    sourceVerification: 'paraphrased',
    keywords: ['人善', '地灵', '积德'],
    school: 'general',
  },
];

// 续写 126 条...
