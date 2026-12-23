/**
 * 三元派龙门八局水法条文库 v1.0（第一阶段：公开知识整理）
 *
 * 体系来源：三元派龙门八局三元派乾坤国宝·龙门八大局水法，
 * 及台湾民间流传的店铺外局/纳气/收银台/招牌断法。
 *
 * 数据分级（同 FengshuiPassage 四级模式）：
 * - verified_original: 歌诀原文可考（如八曜煞歌诀）
 * - paraphrased: 依公开教材原理转述（如先后天水位表，可由先后天八卦推导验证）
 * - inferred: 由体系原理推断的应用规则
 * - modern_composition: 现代执业经验总结
 *
 * 第二阶段 PDF 导入预留：sourceDocument / pageRef 字段，
 * 用户提供 PDF 后由独立导入脚本增量入库并升级 sourceVerification。
 */

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export type DahanRuleCategory =
  | 'longmen_bureau'   // 龙门八大局局法
  | 'water_method'     // 水法（先天/后天/库池/案劫）
  | 'yao_sha'          // 曜煞
  | 'exterior'         // 店铺外局形煞
  | 'door_qi'          // 店门纳气
  | 'cashier'          // 收银台
  | 'stove'            // 灶位（餐饮业）
  | 'sign';            // 招牌方位色彩

export interface DahanShopRule {
  id: string;
  category: DahanRuleCategory;
  title: string;
  /** 条文内容 */
  text: string;
  /** 来源标注 */
  source: string;
  sourceVerification: 'verified_original' | 'paraphrased' | 'inferred' | 'modern_composition';
  /** PDF 第二阶段导入预留：原始文档名 */
  sourceDocument?: string;
  /** PDF 第二阶段导入预留：页码引用 */
  pageRef?: string;
  keywords: string[];
  /** 吉凶倾向 */
  polarity: 'auspicious' | 'inauspicious' | 'neutral';
  /** 评分提示（正=加分 负=扣分，供引擎参考，±10 以内） */
  scoreHint?: number;
}

// SRC 与 SRC_QKGB 因品牌统一后值相同，保留双常量以维持历史代码引用兼容
const SRC = '乾坤国宝·龙门八大局（三元水法，公开传承）';
const SRC_QKGB = '乾坤国宝·龙门八大局（三元水法，公开传承）';

// ═══════════════════════════════════════
// 一、龙门八大局：先天/后天水位表
// （由先后天八卦方位互推，可独立验证）
// ═══════════════════════════════════════

/** 八局先后天水位：坐山卦 → 先天位/后天位（后天八卦方位表示） */
export const LONGMEN_XIANTIAN_HOUTIAN: Record<string, { xiantian: string; houtian: string }> = {
  '坎': { xiantian: '兑(西)', houtian: '坤(西南)' },
  '离': { xiantian: '震(东)', houtian: '乾(西北)' },
  '震': { xiantian: '艮(东北)', houtian: '离(南)' },
  '巽': { xiantian: '坤(西南)', houtian: '兑(西)' },
  '乾': { xiantian: '离(南)', houtian: '艮(东北)' },
  '坤': { xiantian: '坎(北)', houtian: '巽(东南)' },
  '艮': { xiantian: '乾(西北)', houtian: '震(东)' },
  '兑': { xiantian: '巽(东南)', houtian: '坎(北)' },
};

/** 八曜煞（八煞黄泉）：坐山卦 → 曜煞地支方 */
export const BA_YAO_SHA: Record<string, string> = {
  '坎': '辰', '坤': '卯', '震': '申', '巽': '酉',
  '乾': '午', '兑': '巳', '艮': '寅', '离': '亥',
};

/** 二十四山坐山 → 所属八卦（三山一卦） */
export const SITTING_TO_GUA: Record<string, string> = {
  '壬': '坎', '子': '坎', '癸': '坎',
  '丑': '艮', '艮': '艮', '寅': '艮',
  '甲': '震', '卯': '震', '乙': '震',
  '辰': '巽', '巽': '巽', '巳': '巽',
  '丙': '离', '午': '离', '丁': '离',
  '未': '坤', '坤': '坤', '申': '坤',
  '庚': '兑', '酉': '兑', '辛': '兑',
  '戌': '乾', '乾': '乾', '亥': '乾',
};

/**
 * 查坐山的曜煞方（返回地支方位名，无则 null）。
 *
 * @unwired 已知未接线（B4831）：门店面板的曜煞由 `analyzeShopLayout` 主链直接产出，
 * 该查表器无 UI/服务端读者。
 */
export function getYaoShaBySitting(sitting: string): string | null {
  const gua = SITTING_TO_GUA[sitting];
  return gua ? BA_YAO_SHA[gua] ?? null : null;
}

/**
 * 查坐山的先天/后天水位。
 *
 * @unwired 已知未接线（B4831）：龙门八局由主链 `analyzeShopLayout` 直接产出。
 */
export function getXianHouTianBySitting(sitting: string): { xiantian: string; houtian: string } | null {
  const gua = SITTING_TO_GUA[sitting];
  return gua ? LONGMEN_XIANTIAN_HOUTIAN[gua] ?? null : null;
}

// ═══════════════════════════════════════
// 二、条文库
// ═══════════════════════════════════════

export const DAHAN_SHOP_RULES: DahanShopRule[] = [
  // ─── 龙门八大局·局法总纲 ───
  {
    id: 'dh_lm_001', category: 'longmen_bureau', title: '龙门八局定局法',
    text: '龙门八大局以坐山卦定局：坐山属何卦即为何局。全局吉凶以先天水、后天水、宾位、客位、辅卦位、库池位、曜煞位、案劫位八项水路方位断之。',
    source: SRC_QKGB, sourceVerification: 'paraphrased',
    keywords: ['龙门八局', '定局', '坐山卦'], polarity: 'neutral',
  },
  {
    id: 'dh_lm_002', category: 'water_method', title: '先天水主丁',
    text: '先天位来水主人丁旺盛、贵人临门。店铺先天位见来水（或来路、活气），主客源不断、人气兴旺；先天位去水则损丁败客。',
    source: SRC_QKGB, sourceVerification: 'paraphrased',
    keywords: ['先天水', '人丁', '客源'], polarity: 'auspicious', scoreHint: 8,
  },
  {
    id: 'dh_lm_003', category: 'water_method', title: '后天水主财',
    text: '后天位来水主财禄。店铺后天位见来水来路，主进财顺畅、营收稳定；后天位去水（水破后天）主财来财去、积蓄难存。',
    source: SRC_QKGB, sourceVerification: 'paraphrased',
    keywords: ['后天水', '财禄', '营收'], polarity: 'auspicious', scoreHint: 8,
  },
  {
    id: 'dh_lm_004', category: 'water_method', title: '水破先天',
    text: '先天位水流破（直去、反跳、倾泻）谓水破先天，主损丁、员工流失、客源枯竭，店铺人气日衰。',
    source: SRC_QKGB, sourceVerification: 'paraphrased',
    keywords: ['水破先天', '损丁', '客源流失'], polarity: 'inauspicious', scoreHint: -8,
  },
  {
    id: 'dh_lm_005', category: 'water_method', title: '水破后天',
    text: '后天位水直出无收谓水破后天，主破财、周转困难。店铺后天方见排水沟直泄、下坡路直去者应之。',
    source: SRC_QKGB, sourceVerification: 'paraphrased',
    keywords: ['水破后天', '破财', '周转'], polarity: 'inauspicious', scoreHint: -8,
  },
  {
    id: 'dh_lm_006', category: 'water_method', title: '库池位聚财',
    text: '库池位为财库之方，宜见池塘、水池、蓄水之象（现代可为喷泉、鱼缸、静水景观），主财富积聚、库有余粮。库池宜静不宜动，宜聚不宜泄。',
    source: SRC_QKGB, sourceVerification: 'paraphrased',
    keywords: ['库池', '财库', '聚财', '鱼缸'], polarity: 'auspicious', scoreHint: 6,
  },
  {
    id: 'dh_lm_007', category: 'water_method', title: '案劫位忌冲射',
    text: '案劫位（向首之方）忌水直冲、路直射、屋角冲射。案劫有情环抱则明堂融聚；案劫冲射则官非口舌、意外损耗。',
    source: SRC_QKGB, sourceVerification: 'paraphrased',
    keywords: ['案劫', '冲射', '明堂'], polarity: 'inauspicious', scoreHint: -6,
  },
  {
    id: 'dh_lm_008', category: 'water_method', title: '宾客位来水旺外客',
    text: '宾位、客位来水主外客盈门、外地生意兴隆，利做流动客、观光客生意；宾客位水去则外客不聚，仅靠熟客维持。',
    source: SRC_QKGB, sourceVerification: 'paraphrased',
    keywords: ['宾位', '客位', '外客'], polarity: 'auspicious', scoreHint: 5,
  },
  {
    id: 'dh_lm_009', category: 'water_method', title: '辅卦位水辅局',
    text: '辅卦位之水为辅佐之水，来去俱吉凶参半，得先后天水配合则锦上添花，单见辅卦水不成局。',
    source: SRC_QKGB, sourceVerification: 'inferred',
    keywords: ['辅卦', '辅佐水'], polarity: 'neutral',
  },

  // ─── 曜煞 ───
  {
    id: 'dh_ys_001', category: 'yao_sha', title: '八曜煞歌诀',
    text: '坎龙坤兔震山猴，巽鸡乾马兑蛇头，艮虎离猪为曜煞，宅墓逢之一旦休。',
    source: '八煞黄泉歌诀（古传）', sourceVerification: 'verified_original',
    keywords: ['八曜煞', '歌诀', '八煞黄泉'], polarity: 'inauspicious',
  },
  {
    id: 'dh_ys_002', category: 'yao_sha', title: '曜煞方忌门路水',
    text: '曜煞方（坐山卦之官鬼爻方位）忌开门、忌来水、忌路冲、忌电杆屋角。店铺曜煞方开门纳气，主员工是非、意外血光、官讼破财。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['曜煞', '开门', '路冲'], polarity: 'inauspicious', scoreHint: -8,
  },
  {
    id: 'dh_ys_003', category: 'yao_sha', title: '曜煞见形煞加凶',
    text: '曜煞方若兼见形煞（尖角、烟囱、枯树、变压器），凶上加凶，应期更速。宜以厚墙、屏风、绿植遮挡化解。',
    source: SRC, sourceVerification: 'modern_composition',
    keywords: ['曜煞', '形煞', '化解'], polarity: 'inauspicious', scoreHint: -5,
  },

  // ─── 店铺外局 ───
  {
    id: 'dh_ex_001', category: 'exterior', title: '路冲直射店面',
    text: '大路直冲店门（丁字路口正对）为枪煞，气流直冲不聚，主生意起伏剧烈、易有意外损耗。若冲在旺方且店做快销流通业，反可借冲起势，仍需玄关缓冲。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['路冲', '枪煞', '丁字路'], polarity: 'inauspicious', scoreHint: -6,
  },
  {
    id: 'dh_ex_002', category: 'exterior', title: '反弓路割脚',
    text: '门前道路反弓（弧形外弯朝向店面）为反弓煞，气散财走，主客源被对面弓内店铺吸走、留客难。弓内店铺则得环抱有情之利。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['反弓', '玉带环腰', '环抱'], polarity: 'inauspicious', scoreHint: -7,
  },
  {
    id: 'dh_ex_003', category: 'exterior', title: '玉带环腰路',
    text: '门前道路弧形内弯环抱店面（玉带环腰），气聚有情，主财源稳定、客似云来，为店铺选址上格。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['玉带环腰', '环抱水', '聚气'], polarity: 'auspicious', scoreHint: 8,
  },
  {
    id: 'dh_ex_004', category: 'exterior', title: '剪刀口忌开店',
    text: 'Y形/X形道路交叉之三角地带为剪刀口，两路夹剪气流紊乱，主是非不断、经营难安。剪刀口开店须退缩建筑线并以圆角、绿篱化解。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['剪刀口', '三角地', '道路交叉'], polarity: 'inauspicious', scoreHint: -8,
  },
  {
    id: 'dh_ex_005', category: 'exterior', title: '明堂开阔纳气',
    text: '店前明堂（门前空地）宜开阔平整、光亮洁净，容气聚客。明堂窄逼、堆物、阴暗者，纳气不足，生意难旺。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['明堂', '开阔', '纳气'], polarity: 'auspicious', scoreHint: 6,
  },
  {
    id: 'dh_ex_006', category: 'exterior', title: '明堂倾泻',
    text: '明堂前倾下陷、门前即下坡者，谓明堂倾泻，气到即散、财来即去，主营收难存。宜设台阶平台缓冲。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['明堂倾泻', '下坡', '散气'], polarity: 'inauspicious', scoreHint: -5,
  },
  {
    id: 'dh_ex_007', category: 'exterior', title: '来水去水断吉凶',
    text: '以门前道路为水：来车方向为来水，去车方向为去水。来水宜从旺方吉方来，之玄曲折而至；去水宜从衰方凶方消，收得住方为聚财格。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['来水', '去水', '道路为水'], polarity: 'neutral',
  },
  {
    id: 'dh_ex_008', category: 'exterior', title: '天斩煞对店',
    text: '两高楼间狭缝正对店面为天斩煞，罡风直劈，主生意动荡、健康受损。距离越近缝越窄越凶，宜避选或以高大绿植屏挡。',
    source: SRC, sourceVerification: 'modern_composition',
    keywords: ['天斩煞', '高楼狭缝'], polarity: 'inauspicious', scoreHint: -6,
  },
  {
    id: 'dh_ex_009', category: 'exterior', title: '孤阳无邻',
    text: '店铺孤立无邻、四周空旷无靠者为孤阳煞，气散不聚、人气难旺，除加油站等特殊业态外不宜选址。',
    source: SRC, sourceVerification: 'modern_composition',
    keywords: ['孤阳', '孤立', '无邻'], polarity: 'inauspicious', scoreHint: -4,
  },
  {
    id: 'dh_ex_010', category: 'exterior', title: '低于路面之店',
    text: '店面地坪明显低于路面者，气从头顶过而不入店，兼有水患之虞，主生意清淡。宜以灯光招牌拉抬气口。',
    source: SRC, sourceVerification: 'modern_composition',
    keywords: ['低于路面', '地坪', '气口'], polarity: 'inauspicious', scoreHint: -4,
  },

  // ─── 店门纳气 ───
  {
    id: 'dh_dq_001', category: 'door_qi', title: '店门为气口',
    text: '店以门为气口，门纳旺气则兴，纳衰气则败。开门方位以龙门八局配合玄空旺星到向为上：门开先天位旺人气，门开后天位旺财气。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['店门', '气口', '纳气', '开门'], polarity: 'neutral',
  },
  {
    id: 'dh_dq_002', category: 'door_qi', title: '门迎人潮侧',
    text: '店门宜开在人潮主要来向之侧（青龙首迎来水），令行人顺步入店；门背人潮而开者，过门不入，客源自减。',
    source: SRC, sourceVerification: 'modern_composition',
    keywords: ['人潮', '青龙首', '门向'], polarity: 'auspicious', scoreHint: 5,
  },
  {
    id: 'dh_dq_003', category: 'door_qi', title: '门忌对冲',
    text: '店门忌与对面店门、电梯口、扶梯口正对相冲，两气相搏主竞争激烈、口舌是非。宜错位或设缓冲玄关。',
    source: SRC, sourceVerification: 'modern_composition',
    keywords: ['门对门', '对冲', '电梯口'], polarity: 'inauspicious', scoreHint: -4,
  },
  {
    id: 'dh_dq_004', category: 'door_qi', title: '门大小合店局',
    text: '门之大小与店面进深须相称：店大门小谓之闭气，纳气不足；店小门大谓之泄气，气入即散。以门宽约占面宽三分之一为度。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['门大小', '闭气', '泄气'], polarity: 'neutral',
  },
  {
    id: 'dh_dq_005', category: 'door_qi', title: '曜煞方禁开门',
    text: '店门绝不可开于坐山曜煞方。曜煞方开门，纳的是煞气，轻则员工内斗顾客纠纷，重则官非血光。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['曜煞', '开门禁忌'], polarity: 'inauspicious', scoreHint: -8,
  },

  // ─── 收银台 ───
  {
    id: 'dh_ca_001', category: 'cashier', title: '收银台坐旺向门',
    text: '收银台（柜台）为店之财位所寄，宜安于坐山旺方或库池位，收银员坐实朝空、面向店门而不正对店门，来客动线一览无遗。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['收银台', '柜台', '财位'], polarity: 'auspicious', scoreHint: 6,
  },
  {
    id: 'dh_ca_002', category: 'cashier', title: '收银台忌正对门',
    text: '收银台正对大门直冲，钱财见光外露、气冲财散，主入不敷出。宜侧置于门之青龙方（入门左侧），退居半场之位。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['收银台', '正对门', '青龙方'], polarity: 'inauspicious', scoreHint: -5,
  },
  {
    id: 'dh_ca_003', category: 'cashier', title: '收银台后有靠',
    text: '收银台后方宜有实墙为靠，忌背窗、背通道、背楼梯。背后虚空主财库不稳、员工流动、款项差错。',
    source: SRC, sourceVerification: 'modern_composition',
    keywords: ['收银台', '靠山', '背窗'], polarity: 'neutral', scoreHint: 4,
  },
  {
    id: 'dh_ca_004', category: 'cashier', title: '收银台忌压梁对角',
    text: '收银台忌横梁压顶、忌屋角尖柱冲射、忌置于扶梯下方。犯之主财务纠纷、收银员心神不宁。',
    source: SRC, sourceVerification: 'modern_composition',
    keywords: ['收银台', '压梁', '角冲'], polarity: 'inauspicious', scoreHint: -4,
  },
  {
    id: 'dh_ca_005', category: 'cashier', title: '收银台高度合度',
    text: '收银台台面宜略高于常规桌面（约110-120cm），外高内低，形如聚财之库；台面过低则财气外泄、易遭窥探。',
    source: SRC, sourceVerification: 'modern_composition',
    keywords: ['收银台', '高度', '聚财'], polarity: 'neutral',
  },

  // ─── 灶位（餐饮业） ───
  {
    id: 'dh_st_001', category: 'stove', title: '灶坐煞向吉',
    text: '餐饮店厨灶宜坐煞方向吉方：灶身压在衰煞之方，灶口（进柴纳气之口）朝向旺吉之方，主生意火旺、出品顺利。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['灶位', '坐煞向吉', '灶口'], polarity: 'auspicious', scoreHint: 5,
  },
  {
    id: 'dh_st_002', category: 'stove', title: '灶忌门冲水射',
    text: '灶忌店门直冲（主口舌是非）、忌水槽正对（水火相射主反复）、忌置于先天位（火烧先天损人丁）。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['灶', '门冲', '水火相射'], polarity: 'inauspicious', scoreHint: -5,
  },
  {
    id: 'dh_st_003', category: 'stove', title: '灶忌曜煞方',
    text: '灶位安于曜煞方，火动煞起，主厨房意外、火灾隐患、员工烫伤之应。曜煞方只宜静置重物，不宜火动。',
    source: SRC, sourceVerification: 'inferred',
    keywords: ['灶', '曜煞', '火灾'], polarity: 'inauspicious', scoreHint: -6,
  },

  // ─── 招牌方位色彩 ───
  {
    id: 'dh_si_001', category: 'sign', title: '招牌五行配业',
    text: '招牌颜色宜配行业五行：金业（金融珠宝）白金银；木业（文教服饰）青绿；水业（贸易物流）黑蓝；火业（餐饮能源）红紫；土业（地产建材）黄褐。生我者为佳，克我者为忌。',
    source: SRC, sourceVerification: 'paraphrased',
    keywords: ['招牌', '五行', '颜色', '行业'], polarity: 'neutral',
  },
  {
    id: 'dh_si_002', category: 'sign', title: '招牌色忌克坐山',
    text: '招牌主色忌克坐山卦之五行：如坐坎（水）忌大面积黄土色（土克水），坐震巽（木）忌白金色（金克木）。克泄坐山主店运受制。',
    source: SRC, sourceVerification: 'inferred',
    keywords: ['招牌', '克坐山', '五行生克'], polarity: 'inauspicious', scoreHint: -3,
  },
  {
    id: 'dh_si_003', category: 'sign', title: '招牌宜置旺方',
    text: '立式招牌、灯箱宜立于店面旺方（先天位、后天位、旺星到方），高度醒目而不压门；忌立于曜煞方为煞气引路。',
    source: SRC, sourceVerification: 'inferred',
    keywords: ['招牌', '旺方', '灯箱'], polarity: 'auspicious', scoreHint: 3,
  },
  {
    id: 'dh_si_004', category: 'sign', title: '招牌破损速修',
    text: '招牌为店之面目气象，破损、缺字、灯暗不修者，主店运下滑、客户信心流失，见损即修为要。',
    source: SRC, sourceVerification: 'modern_composition',
    keywords: ['招牌', '破损', '店运'], polarity: 'inauspicious', scoreHint: -2,
  },
];

// ═══════════════════════════════════════
// 三、查询与评估辅助
// ═══════════════════════════════════════

/**
 * 按类别取条文。
 *
 * @unwired 已知未接线（B4831）：门店条文在报告中全量展示，无按类/检索入口（风水条文搜索面板只覆盖阴宅/阳宅库）。
 */
export function getDahanRulesByCategory(category: DahanRuleCategory): DahanShopRule[] {
  return DAHAN_SHOP_RULES.filter(r => r.category === category);
}

/**
 * 按关键词模糊检索条文。
 *
 * @unwired 已知未接线（B4831）：同上。
 */
export function searchDahanRules(keyword: string): DahanShopRule[] {
  return DAHAN_SHOP_RULES.filter(r =>
    r.title.includes(keyword) || r.text.includes(keyword) ||
    r.keywords.some(k => k.includes(keyword))
  );
}

/** 龙门八局综合评估输入 */
export interface DahanBureauInput {
  sitting: string;                 // 坐山（二十四山）
  doorDirection?: string;          // 店门所在方位（二十四山或八方）
  waterInDirection?: string;       // 来水/来路方位
  waterOutDirection?: string;      // 去水/去路方位
}

export interface DahanBureauResult {
  gua: string | null;              // 所属卦局
  xiantian: string | null;         // 先天位
  houtian: string | null;          // 后天位
  yaoSha: string | null;           // 曜煞方
  /** 命中的条文（吉凶诊断） */
  hits: Array<{ rule: DahanShopRule; note: string }>;
  /** 综合加减分 */
  scoreDelta: number;
}

/** 龙门八局快速评估：坐山+门位+来去水 → 命中条文与加减分 */
export function evaluateDahanBureau(input: DahanBureauInput): DahanBureauResult {
  const gua = SITTING_TO_GUA[input.sitting] ?? null;
  const xh = gua ? LONGMEN_XIANTIAN_HOUTIAN[gua] : null;
  const yaoSha = gua ? BA_YAO_SHA[gua] : null;
  const hits: DahanBureauResult['hits'] = [];
  let scoreDelta = 0;

  const findRule = (id: string) => DAHAN_SHOP_RULES.find(r => r.id === id)!;
  const dirMatch = (dir: string | undefined, target: string | null | undefined): boolean => {
    if (!dir || !target) return false;
    return target.includes(dir) || dir.includes(target.replace(/\(.+\)/, ''));
  };

  if (xh) {
    // 先天位来水 → 旺丁；先天位去水 → 水破先天
    if (dirMatch(input.waterInDirection, xh.xiantian)) {
      const rule = findRule('dh_lm_002');
      hits.push({ rule, note: `来水在先天位${xh.xiantian}，旺人气客源` });
      scoreDelta += rule.scoreHint ?? 0;
    }
    if (dirMatch(input.waterOutDirection, xh.xiantian)) {
      const rule = findRule('dh_lm_004');
      hits.push({ rule, note: `去水破先天位${xh.xiantian}，主客源流失` });
      scoreDelta += rule.scoreHint ?? 0;
    }
    // 后天位来水 → 旺财；后天位去水 → 水破后天
    if (dirMatch(input.waterInDirection, xh.houtian)) {
      const rule = findRule('dh_lm_003');
      hits.push({ rule, note: `来水在后天位${xh.houtian}，旺财禄` });
      scoreDelta += rule.scoreHint ?? 0;
    }
    if (dirMatch(input.waterOutDirection, xh.houtian)) {
      const rule = findRule('dh_lm_005');
      hits.push({ rule, note: `去水破后天位${xh.houtian}，主破财` });
      scoreDelta += rule.scoreHint ?? 0;
    }
  }

  // 曜煞方开门
  if (yaoSha && input.doorDirection && dirMatch(input.doorDirection, yaoSha)) {
    const rule = findRule('dh_dq_005');
    hits.push({ rule, note: `店门开于曜煞方${yaoSha}，大忌` });
    scoreDelta += rule.scoreHint ?? 0;
  }

  return {
    gua,
    xiantian: xh?.xiantian ?? null,
    houtian: xh?.houtian ?? null,
    yaoSha,
    hits,
    scoreDelta,
  };
}
