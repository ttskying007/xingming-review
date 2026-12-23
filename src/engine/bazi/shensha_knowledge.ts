/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 神煞知识层 (Shensha Knowledge Base)
 *
 * 为群批判定（shensha_batch.ts）提供逐神煞的细化知识：
 *   - strength  强度等级（触发后应事轻重）
 *   - domains   应事领域（事业/财运/健康/婚姻/学业/官非/出行/人际/家宅/子息）
 *   - wuxing    涉及五行（神煞所主五行，供五行调和判断）
 *   - liuqin    涉及六亲（比劫/印星/食伤/财星/官杀）
 *   - resolveBy 可制化该凶煞的吉神 id（无则视为「无解」需注意）
 *   - resolveNote 化解说明
 *   - transform 吉凶转化备注（如被冲/空亡减力、凶煞得制化减凶）
 *
 * 覆盖 301 库中高频命中的核心神煞；未收录者由 buildShenshaBatch 按类别
 * 兜底生成通用知识（不臆造具体吉凶断言，仅按分类给出领域与强度）。
 */

export interface ShenshaKnowledge {
  /** 强度等级（触发后应事轻重） */
  strength?: '强' | '中' | '弱';
  /** 应事领域 */
  domains?: string[];
  /** 涉及五行 */
  wuxing?: string[];
  /** 涉及六亲 */
  liuqin?: string[];
  /** 可制化此凶煞的吉神 id 列表（空/缺 = 无制化，需注意） */
  resolveBy?: string[];
  /** 化解说明 */
  resolveNote?: string;
  /** 吉凶转化备注 */
  transform?: string;
}

/** 领域中文标签（按 SHENSHA_DOMAINS 顺序展示） */
export const SHENSHA_DOMAINS = ['事业', '财运', '健康', '婚姻', '子息', '学业', '官非', '出行', '人际', '家宅'] as const;

// ── 常用制化吉神短名（resolveBy 回显用） ─────────────────────────────────────
export const JISHEN_SHORT_NAMES: Record<string, string> = {
  j001: '天乙贵人', j003: '天德', j004: '月德', j005: '天德合', j006: '月德合',
  j007: '天赦', j008: '文昌', j009: '文曲', j010: '禄神', j011: '禄勋',
  j014: '将星', j026: '岁德', j027: '岁德合', j039: '青龙', j019: '天贵', j020: '玉贵',
};

/** 凶煞知识表（按 id） */
const XIONG_KNOWLEDGE: Record<string, ShenshaKnowledge> = {
  x001: { // 太岁（流年值太岁）
    strength: '强', domains: ['事业', '财运', '官非', '健康'],
    resolveBy: ['j007', 'j003', 'j004'], resolveNote: '太岁为年中天子，犯之祸重；惟行善积德、安分守己可缓。天赦/天德可部分缓解，但不宜心存侥幸主动犯险。',
    transform: '太岁与羊刃同现时凶力叠加，文曲/将星/青龙等才智吉神不能解，须天德/岁德等德神制化方得部分缓解。',
  },
  x019: { // 羊刃
    strength: '强', domains: ['事业', '健康', '官非', '财运'],
    resolveBy: ['j003', 'j004', 'j026'], resolveNote: '羊刃主刚烈冲动、血光破财；喜见天德/月德/岁德制化，忌再逢冲刑。',
    transform: '羊刃逢冲则凶力更烈（冲刃主灾）；见天德/月德/岁德为刃被制化，反主武职权柄。',
  },
  x020: { strength: '强', domains: ['事业', '健康'], resolveBy: ['j003', 'j004'], resolveNote: '阳刃同羊刃，主刚猛破耗，制化同羊刃。' },
  x021: { strength: '中', domains: ['事业', '健康'], resolveBy: ['j003', 'j004'], resolveNote: '阴刃主暗伤阴损，宜守不宜攻。' },
  x022: { strength: '中', domains: ['出行', '健康', '财运'], resolveBy: ['j003', 'j007'], resolveNote: '飞刃主飞来横祸、血光，出行宜缓。' },
  x023: { // 劫煞
    strength: '中', domains: ['财运', '事业', '官非'],
    resolveBy: ['j001', 'j003', 'j004'], resolveNote: '劫煞主破财夺财、小人劫夺；天乙贵人可解，忌赌博投机。',
  },
  x024: { // 灾煞
    strength: '中', domains: ['健康', '出行', '财运'],
    resolveBy: ['j001', 'j003'], resolveNote: '灾煞主意外灾祸，行车出行谨慎，安分守己可减。',
  },
  x025: { // 亡神
    strength: '中', domains: ['财运', '官非', '人际'],
    resolveBy: ['j001', 'j003'], resolveNote: '亡神主暗耗、失物、官非口舌，事缓则圆。',
  },
  x026: { strength: '中', domains: ['健康', '出行'], resolveBy: ['j001'], resolveNote: '的煞主伤残意外，忌高危活动。' },
  x027: { strength: '中', domains: ['健康', '家宅', '财运'], resolveBy: ['j003', 'j004'], resolveNote: '月煞主阴私暗昧、家中不宁，修心养性可解。' },
  x028: { // 岁破
    strength: '强', domains: ['事业', '家宅', '财运'],
    resolveBy: ['j007', 'j003'], resolveNote: '岁破犯太岁对冲，主搬迁变动、破财；天赦可解，忌大兴土木。',
    transform: '岁破冲太岁，若命局有冲合可解；见六合(三合)之神则冲中有合，凶减。',
  },
  x029: { // 冲太岁
    strength: '强', domains: ['事业', '健康', '财运'],
    resolveBy: ['j007', 'j003', 'j004'], resolveNote: '冲太岁主变动冲突，事业婚姻易起波澜；安分守己、多行善事可缓。',
  },
  x030: { // 三刑
    strength: '强', domains: ['官非', '健康', '人际'],
    resolveBy: ['j001', 'j003', 'j004'], resolveNote: '三刑主刑伤官非、六亲失和；天乙贵人可解大半。',
  },
  x031: { // 六害
    strength: '中', domains: ['人际', '健康', '婚姻'],
    resolveBy: ['j032', 'j001'], resolveNote: '六害主暗损、小人、貌合神离；见六合之神则害可解。',
  },
  x032: { strength: '中', domains: ['健康', '事业'], resolveBy: ['j001', 'j003'], resolveNote: '自刑主自寻烦恼、自误；放宽心态、减少内耗可解。' },
  x033: { // 空亡
    strength: '中', domains: ['财运', '事业', '子息'],
    resolveBy: ['j008', 'j009', 'j010'], resolveNote: '空亡主虚而不实、求谋落空；逢文昌/文曲/禄神等贵人可解，忌坐等空谈。',
    transform: '吉神入空亡则力量减半（吉变平）；凶煞入空亡则凶力自消（凶变平）。',
  },
  x034: { strength: '中', domains: ['健康', '人际'], resolveBy: ['j003'], resolveNote: '披麻主丧服孝服之应，长辈健康多加留意。' },
  x035: { strength: '中', domains: ['出行', '事业'], resolveBy: ['j007'], resolveNote: '往亡主出行不利、谋事不遂，重大行动宜改期。' },
  x036: { strength: '中', domains: ['健康'], resolveBy: ['j001'], resolveNote: '血忌主血光，见血之事（手术/献血/杀生）择日避之。' },
  x037: { strength: '中', domains: ['婚姻', '家宅'], resolveBy: ['j003', 'j004'], resolveNote: '月厌主阴私忌惮，家中口舌，谨言慎行可解。' },
  x038: { strength: '中', domains: ['婚姻', '财运'], resolveBy: ['j003'], resolveNote: '咸池主酒色桃花，已婚防感情纠葛。' },
  x039: { strength: '中', domains: ['官非', '财运'], resolveBy: ['j001'], resolveNote: '勾煞主拖累牵连，契约文书慎签。' },
  x040: { strength: '中', domains: ['官非', '人际'], resolveBy: ['j001'], resolveNote: '绞煞主纠缠不决，诉讼之事宜和解。' },
  x041: { strength: '中', domains: ['事业', '健康'], resolveBy: ['j001', 'j003'], resolveNote: '元辰主命运波折、旧事重提，守静待时。' },
  x043: { strength: '中', domains: ['家宅', '健康'], resolveBy: ['j003'], resolveNote: '黄幡主家中丧白之事，长辈健康留意。' },
  x044: { strength: '中', domains: ['家宅', '健康'], resolveBy: ['j003'], resolveNote: '豹尾同黄幡，主虚惊丧白。' },
  x045: { strength: '弱', domains: ['人际', '健康'], resolveBy: ['j003'], resolveNote: '天哭主哭泣愁闷，情绪低落，宽心自解。' },
  x046: { strength: '中', domains: ['健康', '子息'], resolveBy: ['j003', 'j004'], resolveNote: '天狗主小人暗算、子女惊扰，防口舌。' },
  x047: { strength: '中', domains: ['健康'], resolveBy: ['j003'], resolveNote: '死符主病符纠缠，注意养生防病。' },
  x048: { strength: '中', domains: ['事业', '财运'], resolveBy: ['j007'], resolveNote: '死气主颓废不振，宜蓄势待发。' },
  x049: { strength: '中', domains: ['财运'], resolveBy: ['j001'], resolveNote: '天贼主失窃被盗，贵重物品留心。' },
  x050: { strength: '中', domains: ['财运', '家宅'], resolveBy: ['j001'], resolveNote: '地贼主暗中损耗，财务账目审慎。' },
  x051: { strength: '中', domains: ['家宅'], resolveBy: ['j003'], resolveNote: '地火主火灾火险，用火用电谨慎。' },
  x052: { strength: '强', domains: ['健康', '出行'], resolveBy: ['j003', 'j007'], resolveNote: '雷霆主突发灾祸，雷雨季节外出谨慎。' },
  x053: { strength: '中', domains: ['财运', '健康'], resolveBy: ['j001'], resolveNote: '破碎主器物破损、事有残缺，求全则败。' },
  x054: { strength: '中', domains: ['事业', '财运'], resolveBy: ['j001'], resolveNote: '六厄主困厄阻隔，时机未到勿强求。' },
  x060: { strength: '中', domains: ['健康', '出行'], resolveBy: ['j003'], resolveNote: '丧车主丧病之应，探病问丧事宜缓。' },
  x061: { strength: '中', domains: ['财运', '出行'], resolveBy: ['j001'], resolveNote: '飞廉主飞来是非、破财，避口舌是非。' },
  x062: { strength: '强', domains: ['官非', '健康'], resolveBy: ['j007', 'j003'], resolveNote: '大杀主大灾大难，宜静不宜动。' },
  x063: { strength: '中', domains: ['官非', '财运'], resolveBy: ['j001'], resolveNote: '小杀主小灾小耗，谨慎可避。' },
  x064: { strength: '中', domains: ['财运'], resolveBy: ['j010'], resolveNote: '耗星主破耗，量入为出。' },
  x065: { strength: '中', domains: ['事业', '健康'], resolveBy: ['j001'], resolveNote: '破军主破坏革新，旧业难守。' },
  x081: { strength: '中', domains: ['家宅', '财运'], resolveBy: ['j007'], resolveNote: '月破主破败，大事勿举。' },
  x082: { strength: '中', domains: ['官非', '健康'], resolveBy: ['j003'], resolveNote: '魁罡主刚烈急燥，易犯官非，制化方吉。' },
  x083: { strength: '中', domains: ['婚姻'], resolveBy: ['j001'], resolveNote: '阴差阳错主婚姻不顺，晚婚为吉。' },
  x084: { strength: '中', domains: ['事业', '官非'], resolveBy: ['j003'], resolveNote: '金神主刚锐煞气，宜武职不宜文争。' },
  x085: { strength: '中', domains: ['健康', '家宅'], resolveBy: ['j003'], resolveNote: '天火主火险，小心火烛。' },
  x086: { strength: '中', domains: ['健康'], resolveBy: ['j003'], resolveNote: '剑锋主刀伤血光，利器慎用。' },
  x087: { strength: '中', domains: ['人际', '健康'], resolveBy: ['j003'], resolveNote: '罗睺主是非口舌，忍让为上。' },
  x092: { strength: '中', domains: ['事业', '财运'], resolveBy: ['j001'], resolveNote: '陀罗主拖延反复，慢即是快。' },
};

/** 吉神知识表（按 id） */
const JI_KNOWLEDGE: Record<string, ShenshaKnowledge> = {
  j001: { strength: '强', domains: ['事业', '财运', '官非', '人际'], transform: '逢空亡/冲则力量减半；见天乙贵人化解三刑六害等凶煞之力。' },
  j002: { strength: '中', domains: ['学业', '事业'], transform: '主聪明好学，逢空亡则虚名。' },
  j003: { strength: '强', domains: ['事业', '健康', '官非'], wuxing: ['火'], liuqin: ['官杀'], transform: '天德为福德之神，可化解羊刃/三刑/太岁之凶；逢空亡减力。' },
  j004: { strength: '强', domains: ['健康', '婚姻', '财运'], wuxing: ['水'], liuqin: ['印星'], transform: '月德主逢凶化吉，可制羊刃血光；逢空亡减力。' },
  j005: { strength: '中', domains: ['事业'], transform: '天德合助天德之力。' },
  j006: { strength: '中', domains: ['婚姻', '财运'], transform: '月德合助月德之力。' },
  j007: { strength: '强', domains: ['官非', '健康', '家宅'], transform: '天赦主赦免罪愆、化解冲太岁/岁破；逢空亡减力。' },
  j008: { strength: '中', domains: ['学业', '事业'], wuxing: ['火'], liuqin: ['印星'], transform: '文昌主文名考试，可解空亡之虚。' },
  j009: { strength: '中', domains: ['学业', '才艺'], wuxing: ['水'], transform: '文曲主才艺口才，可解空亡。' },
  j010: { strength: '强', domains: ['财运'], wuxing: ['随日干禄'], liuqin: ['财星'], transform: '禄神主俸禄财源；逢空亡/冲则禄被夺（吉变凶）。' },
  j012: { strength: '中', domains: ['出行', '事业'], wuxing: ['火'], transform: '驿马主动迁升迁，逢冲则变动更急。' },
  j014: { strength: '中', domains: ['事业', '官非'], transform: '将星主掌权统御，羊刃同现则不制反助凶。' },
  j015: { strength: '中', domains: ['学业', '才艺', '人际'], transform: '华盖主艺术孤高，主孤独。' },
  j016: { strength: '弱', domains: ['财运', '婚姻'], transform: '金舆主车马贵人。' },
  j017: { strength: '中', domains: ['事业', '官非'], transform: '国印主职权印信。' },
  j019: { strength: '中', domains: ['事业', '官非'] },
  j020: { strength: '中', domains: ['财运', '婚姻'] },
  j021: { strength: '中', domains: ['健康'], transform: '天医主医药康复之利。' },
  j022: { strength: '中', domains: ['婚姻', '人际'], transform: '天喜主喜庆之事。' },
  j023: { strength: '中', domains: ['婚姻', '人际'], transform: '红鸾主婚恋喜事。' },
  j024: { strength: '强', domains: ['事业', '官非'], transform: '紫微帝星主贵人权威。' },
  j025: { strength: '中', domains: ['健康', '家宅'], transform: '福德主福报安康。' },
  j026: { strength: '强', domains: ['事业', '官非'], wuxing: ['火'], transform: '岁德制太岁/羊刃之凶，值年福德。' },
  j027: { strength: '中', domains: ['事业'], transform: '岁德合助岁德。' },
  j030: { strength: '中', domains: ['家宅'], transform: '月空主化煞为空。' },
  j031: { strength: '中', domains: ['事业', '人际'], transform: '三合主合作贵人。' },
  j032: { strength: '强', domains: ['婚姻', '人际', '事业'], transform: '六合主和合解冲，可解六害之凶。' },
  j039: { strength: '中', domains: ['事业', '财运'], transform: '青龙主喜庆升迁，不克羊刃。' },
  j040: { strength: '中', domains: ['事业'], transform: '明堂主光明正大。' },
  j041: { strength: '中', domains: ['财运'], transform: '金匮主财库丰盈。' },
};

/** 婚恋知识表（按 id） */
const MARRIAGE_KNOWLEDGE: Record<string, ShenshaKnowledge> = {
  m003: { strength: '中', domains: ['婚姻'], wuxing: ['水'], liuqin: ['财星', '官杀'], transform: '咸池桃花主异性缘旺，已婚防外情。' },
  m004: { strength: '强', domains: ['婚姻'], liuqin: ['夫妻宫'], transform: '孤鸾煞主婚姻孤独，晚婚或聚少离多为宜。' },
  m006: { strength: '中', domains: ['婚姻'], transform: '寡宿入命主独守，主动社交可解。' },
  m007: { strength: '中', domains: ['婚姻'], transform: '孤辰入命主独来独往，婚恋宜主动。' },
  m008: { strength: '强', domains: ['婚姻', '人际'], transform: '红鸾星动主婚恋喜期。' },
  m009: { strength: '强', domains: ['婚姻', '人际'], transform: '天喜临门主婚庆添丁。' },
  m010: { strength: '中', domains: ['婚姻'], transform: '魁罡婚煞主婚姻刚烈冲突，互谅为要。' },
  m011: { strength: '强', domains: ['婚姻'], transform: '夫妻相冲主婚恋波折，化解之法在包容与距离。' },
  m012: { strength: '强', domains: ['婚姻'], transform: '夫妻相合主婚恋和睦。' },
  m016: { strength: '中', domains: ['婚姻'], transform: '阴阳差错婚主婚期错位，晚婚为吉。' },
  m020: { strength: '中', domains: ['婚姻', '财运'], liuqin: ['财星'], transform: '妻星被合主婚恋竞争者，坦诚沟通可解。' },
  m021: { strength: '中', domains: ['婚姻'], liuqin: ['官杀'], transform: '夫星被合主婚恋被夺，防第三者。' },
  m025: { strength: '中', domains: ['婚姻'], transform: '二婚之象主再婚之应，初次婚姻多磨合。' },
  m026: { strength: '中', domains: ['婚姻', '财运'], liuqin: ['比劫'], transform: '比肩夺妻主竞争夺爱，主动示爱为要。' },
};

/** 中性知识表（按 id） */
const NEUTRAL_KNOWLEDGE: Record<string, ShenshaKnowledge> = {
  n003: { strength: '中', domains: ['事业', '健康'], transform: '长生主生生不息，起步之吉。' },
  n007: { strength: '强', domains: ['事业', '财运'], transform: '帝旺主鼎盛之势。' },
  n009: { strength: '弱', domains: ['健康'], transform: '病地主多病，养生为要。' },
  n010: { strength: '弱', domains: ['健康', '事业'], transform: '死地主颓势，宜守成。' },
  n011: { strength: '中', domains: ['事业', '家宅'], transform: '墓库主收藏积蓄，逢冲则开库。' },
  n012: { strength: '弱', domains: ['事业'], transform: '绝地主绝处逢生。' },
  n013: { strength: '中', domains: ['子息', '事业'], transform: '胎地主孕育新生。' },
  n015: { strength: '中', domains: ['事业', '家宅'], transform: '伏吟主原地徘徊、事有重演，逢冲可解。' },
  n016: { strength: '中', domains: ['事业', '家宅'], transform: '反吟主反复变动，逢合可解。' },
  n018: { strength: '中', domains: ['事业', '婚姻'], transform: '天罗主困滞，防小人。' },
  n019: { strength: '中', domains: ['事业', '家宅'], transform: '地网主束缚，主动破局。' },
  n020: { strength: '中', domains: ['事业', '财运'], transform: '四废主百事无成，宜养精蓄锐。' },

  // ── B298/B301 凶杀区补录（断语均由古籍原文推导，不臆造）──
  x120: { // 血光煞
    strength: '强', domains: ['健康', '家宅'],
    resolveBy: ['j003', 'j004'], resolveNote: '主痈疽血光、损克妻子胎；见天德/月德可缓，谨防外伤手术。',
    transform: '君子主病疽、庶人血光，断语随命主身份而异；日时损克妻子胎，年克父母。',
  },
  x121: { // 又血光杀
    strength: '中', domains: ['健康'],
    resolveBy: ['j003', 'j004'], resolveNote: '平生多血灾；精纪单源，见德神可部分缓解。',
  },
  x122: { // 劫头杀
    strength: '中', domains: ['财运'],
    resolveNote: '劫杀位见年干正财：主蓄积大富但吞倂渗毒害物；遇再重者反有害，理财宜守正。',
  },
  x123: { // 劫头鬼
    strength: '中', domains: ['事业', '财运'],
    resolveNote: '劫杀位见年干正官：主无官纵有事罢，庶人多被劫、平生聚散。',
  },
  x124: { // 颠倒杀（惆怅杀）
    strength: '中', domains: ['事业', '官非'],
    resolveBy: ['j003', 'j004'], resolveNote: '寅日丑时等四组：君子主玷责、庶人徒刑，主咨嗟不足虽富贵亦然；见德神可缓。',
  },
  x125: { // 隔宿杀
    strength: '中', domains: ['人际', '家宅'],
    resolveNote: '反射位互见（子见亥等）：日时遇主孤独、少失六亲；年时犯若不过房必克父母。',
  },
};

/** 子息知识表（按 id）——通用 */
const CHILDREN_KNOWLEDGE: Record<string, ShenshaKnowledge> = {
  c001: { strength: '中', domains: ['子息'], transform: '阎王关主幼年关口，注意育儿安全。' },
  c002: { strength: '中', domains: ['子息', '健康'], transform: '将军箭主小儿外伤，防利器跌扑。' },
  c015: { strength: '中', domains: ['子息'], transform: '短命关主幼年体弱，科学育儿可解。' },
};

/** 全表聚合 */
const KNOWLEDGE: Record<string, ShenshaKnowledge> = {
  ...JI_KNOWLEDGE,
  ...XIONG_KNOWLEDGE,
  ...MARRIAGE_KNOWLEDGE,
  ...NEUTRAL_KNOWLEDGE,
  ...CHILDREN_KNOWLEDGE,
};

/** 按神煞 id 取知识；未收录时按类别兜底生成通用知识 */
export function getShenshaKnowledge(id: string, category: string): ShenshaKnowledge {
  const hit = KNOWLEDGE[id];
  if (hit) return hit;
  // 类别兜底：不臆造具体断言，仅按分类给出领域/强度/通用制化
  switch (category) {
    case 'ji':
      return { strength: '中', domains: ['事业', '人际'] };
    case 'xiong':
      return { strength: '中', domains: ['事业', '健康'], resolveBy: ['j003', 'j004', 'j001'], resolveNote: '见德神（天德/月德/天乙贵人）可部分制化，余者谨言慎行、守静待时。' };
    case 'marriage':
      return { strength: '中', domains: ['婚姻'] };
    case 'children':
      return { strength: '中', domains: ['子息'] };
    default:
      return { strength: '中' };
  }
}
