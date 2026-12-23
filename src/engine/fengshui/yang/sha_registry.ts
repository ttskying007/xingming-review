/**
 * 外煞 / 形煞 / 相煞 注册表（R0-2 横切数据源）
 *
 * 统一收录 ≥20 种阳宅外部煞气，作为以下模块的共享单一数据源：
 *  - external_sha.ts 外煞几何评估（detect==='geo' 的煞型可由道路/建筑几何自动判定）
 *  - 门店 / 阳宅手工标注下拉（全部煞型均可人工点选落点）
 *
 * 分类：
 *  - 形煞：由周边有形物体（路、楼、角、桥、山）冲射形成
 *  - 相煞：楼宇之间相对形态（探头、隔角、孤峰等）形成
 *  - 声光味：无形环境煞（声、光、气味、电磁）
 *
 * 出处多引自《阳宅十书》《八宅明镜》《沈氏玄空学》及堪舆集成 OCR 条文，
 * 仅作学术研究，不构成迷信主张。
 */

/** 外煞大类 */
export type ShaCategory = '形煞' | '相煞' | '声光味';

/** 检测方式：geo=可由几何数据自动判定；manual=仅支持人工标注 */
export type ShaDetect = 'geo' | 'manual';

/** 严重度基线 */
export type ShaSeverity = 'high' | 'medium' | 'low';

/** 单条外煞规格 */
export interface ShaSpec {
  /** 稳定标识（英文蛇形，供引擎/序列化使用） */
  type: string;
  /** 中文名 */
  name: string;
  /** 分类 */
  category: ShaCategory;
  /** 基础扣分（负值，距离衰减后并入总分） */
  baseScore: number;
  /** 严重度基线 */
  severity: ShaSeverity;
  /** 主要检测方式（未标注默认 manual） */
  detect: ShaDetect;
  /** 形态描述 */
  description: string;
  /** 化解方法 */
  remedy: string;
  /** 古籍/资料出处 */
  source?: string;
}

/**
 * 外煞注册表 —— 共 24 种（形煞 / 相煞 / 声光味）
 * 前 6 种与 external_sha.ts 既有 ShaType 一一对应，其余为扩充。
 */
export const SHA_CATALOG: ShaSpec[] = [
  // ── 形煞（几何可检测优先）──────────────────────────
  {
    type: 'low_lying',
    name: '低洼地煞',
    category: '形煞',
    baseScore: -12,
    severity: 'medium',
    detect: 'geo',
    description: '宅基地势低于四周，气聚不散、湿气积聚，主运势低迷、健康受损。',
    remedy: '垫高宅基或门槛，室内加强采光通风，低洼侧种植乔木提拔气场。',
    source: '《阳宅十书·论宅外形》',
  },
  {
    type: 'road_rush',
    name: '路冲煞',
    category: '形煞',
    baseScore: -25,
    severity: 'high',
    detect: 'geo',
    description: '直路笔直冲射大门或宅身，气流急劲直射，主意外破财、口舌是非。',
    remedy: '门前设屏风、花台、石狮或泰山石敢当化解，或调整大门角度避开直冲。',
    source: '《阳宅十书·论宅外形》',
  },
  {
    type: 'reverse_bow',
    name: '反弓煞',
    category: '形煞',
    baseScore: -20,
    severity: 'high',
    detect: 'geo',
    description: '弯曲道路或河流以弧背反向环抱宅身，如弓背相向，主财散人离。',
    remedy: '门口放置泰山石敢当，或以绿植、影壁遮挡弧形视线。',
    source: '《雪心赋》反弓水条',
  },
  {
    type: 'sky_cut',
    name: '天斩煞',
    category: '形煞',
    baseScore: -22,
    severity: 'high',
    detect: 'geo',
    description: '两栋高楼之间狭窄缝隙正对宅身，如刀劈天际，气流被挤压加速冲射。',
    remedy: '悬挂铜钱/八卦凸镜，或以大型盆栽、水景填补视觉空隙。',
    source: '《沈氏玄空学·形煞篇》',
  },
  {
    type: 'heart_pierce',
    name: '穿心煞',
    category: '形煞',
    baseScore: -28,
    severity: 'high',
    detect: 'geo',
    description: '天桥、高架或长廊贯穿或正对宅身中轴，如箭穿心，主根基不稳。',
    remedy: '门口加设遮篷/高大植栽阻隔，重者建议另选位置。',
    source: '堪舆集成·穿心条',
  },
  {
    type: 'wall_blade',
    name: '壁刀煞',
    category: '形煞',
    baseScore: -18,
    severity: 'medium',
    detect: 'geo',
    description: '邻楼侧墙墙面如刀刃般正切本宅门面，主血光、手术之灾。',
    remedy: '在受煞方位放置圆叶植物、水晶球或凸面镜化解。',
    source: '《八宅明镜》',
  },
  {
    type: 'sharp_corner',
    name: '尖角煞',
    category: '形煞',
    baseScore: -18,
    severity: 'medium',
    detect: 'geo',
    description: '邻近建筑尖锐墙角、屋脊或招牌棱角对射本宅，主口角伤病。',
    remedy: '对应方位悬挂凸面镜反射，或以屏风、绿篱遮挡。',
    source: '《阳宅十书》',
  },
  {
    type: 'sickle',
    name: '镰刀煞',
    category: '形煞',
    baseScore: -20,
    severity: 'high',
    detect: 'geo',
    description: '弯曲高架桥或天桥形如镰刀横切宅身，兼具反弓与穿心之凶。',
    remedy: '密植高大乔木遮挡，或安放石敢当、山海镇。',
    source: '堪舆集成·桥煞条',
  },
  {
    type: 'spear',
    name: '枪煞',
    category: '形煞',
    baseScore: -22,
    severity: 'high',
    detect: 'geo',
    description: '电线杆、旗杆、独立烟囱等直立长物如枪矛直指大门，主突发伤病。',
    remedy: '门内设玄关遮挡，或于受冲方位悬凸镜、置阔叶植物。',
    source: '《阳宅十书·论宅外形》',
  },
  {
    type: 'cut_foot',
    name: '割脚煞',
    category: '形煞',
    baseScore: -15,
    severity: 'medium',
    detect: 'geo',
    description: '水流、道路紧贴宅基脚下切过，水路无情不聚气，主财来财去难存。',
    remedy: '于近水一侧筑矮墙缓冲，或以绿化带隔断。',
    source: '《雪心赋》',
  },
  {
    type: 'fire_shape',
    name: '火形煞',
    category: '形煞',
    baseScore: -20,
    severity: 'high',
    detect: 'geo',
    description: '尖顶建筑、变电塔、锐角屋脊等火形物正对，主火灾、燥怒、炎症。',
    remedy: '受煞方位置水景/鱼缸以水克火，或用蓝黑色调化解。',
    source: '《沈氏玄空学》五行形煞',
  },
  {
    type: 'centipede',
    name: '蜈蚣煞',
    category: '形煞',
    baseScore: -12,
    severity: 'low',
    detect: 'manual',
    description: '外墙密集排列的管道、支架或电线如蜈蚣多足伏于墙面，主暗疾、小人。',
    remedy: '悬挂铜制公鸡饰物象征啄蜈蚣，或以绿植遮蔽管线。',
    source: '民间形家口诀',
  },
  {
    type: 'overpass',
    name: '天桥高架煞',
    category: '形煞',
    baseScore: -18,
    severity: 'medium',
    detect: 'geo',
    description: '高架桥或人行天桥高悬于宅前，压迫气场且噪声不绝，主气场不宁。',
    remedy: '临桥面加装隔音+密植高树，室内以厚窗帘缓冲。',
    source: '堪舆集成·高架条',
  },
  {
    type: 'chimney',
    name: '烟囱煞',
    category: '形煞',
    baseScore: -14,
    severity: 'medium',
    detect: 'geo',
    description: '高耸烟囱正对宅身，兼具枪煞之形与污浊之气，主呼吸系统与情绪不佳。',
    remedy: '受煞方位置阔叶植物净化，窗户加装过滤纱并常闭。',
    source: '《阳宅撮要》',
  },
  {
    type: 'independent_peak',
    name: '孤峰煞',
    category: '相煞',
    baseScore: -12,
    severity: 'low',
    detect: 'geo',
    description: '本宅孤高一栋，四周无楼相护，孤阳不生独阴不长，主孤立无援。',
    remedy: '院落栽植成林、增设围合景观补砂，室内布局求稳重。',
    source: '《葬书》孤露之说',
  },
  {
    type: 'peeping_head',
    name: '探头煞',
    category: '相煞',
    baseScore: -16,
    severity: 'medium',
    detect: 'geo',
    description: '后方或侧方高楼探出半截如人探头窥视，主盗窃、小人窥伺。',
    remedy: '受探方位悬八卦凸镜，门户加固并增照明。',
    source: '《八宅明镜·探头山》',
  },
  {
    type: 'corner_gap',
    name: '隔角煞',
    category: '相煞',
    baseScore: -14,
    severity: 'medium',
    detect: 'geo',
    description: '斜对角邻楼墙角隔街相冲本宅角部，气场斜切，主人际磨擦。',
    remedy: '受冲角部置圆润景观（圆石/水钵）柔化，或悬山海镇。',
    source: '堪舆集成·隔角条',
  },
  {
    type: 'white_tiger',
    name: '白虎煞',
    category: '相煞',
    baseScore: -15,
    severity: 'medium',
    detect: 'manual',
    description: '宅右方（白虎位）有高压、动土、尖锐或过高之物压过左方青龙，主是非伤病。',
    remedy: '左方青龙位增高补强（植树/立石），右方宜静宜低。',
    source: '《阳宅十书》龙虎砂',
  },
  {
    type: 'flying_blade',
    name: '飞刃煞',
    category: '相煞',
    baseScore: -18,
    severity: 'medium',
    detect: 'manual',
    description: '反光幕墙、玻璃招牌或金属构件反射强光如刃扫射本宅，主眩目、暴躁。',
    remedy: '受光方位加装遮阳/磨砂膜，室内以柔光与暖色平衡。',
    source: '现代形煞归纳',
  },
  {
    type: 'lonely_tall',
    name: '高压逼近煞',
    category: '相煞',
    baseScore: -16,
    severity: 'medium',
    detect: 'geo',
    description: '紧邻超高楼贴身而立，形成压迫与采光遮蔽，主压抑、发展受阻。',
    remedy: '受压方位增强照明与镜面扩展视觉，绿植引气。',
    source: '《沈氏玄空学》逼压说',
  },
  // ── 声光味 / 电磁（无形环境煞）───────────────────────
  {
    type: 'noise_sha',
    name: '声煞',
    category: '声光味',
    baseScore: -12,
    severity: 'medium',
    detect: 'manual',
    description: '临近铁路、工地、市场、KTV 等持续噪声源，扰乱气场安宁，主神经衰弱。',
    remedy: '加装隔音窗与吸音软装，卧室远离声源侧。',
    source: '现代环境堪舆',
  },
  {
    type: 'light_sha',
    name: '光煞',
    category: '声光味',
    baseScore: -12,
    severity: 'medium',
    detect: 'manual',
    description: 'LED 广告屏、探照灯、强反光等刺目光源持续照入，主失眠、心浮气躁。',
    remedy: '安装遮光窗帘/双层玻璃，调整卧室朝向避开光源。',
    source: '现代环境堪舆',
  },
  {
    type: 'smell_sha',
    name: '味煞',
    category: '声光味',
    baseScore: -14,
    severity: 'medium',
    detect: 'manual',
    description: '临近垃圾站、污水、化工、餐饮油烟等异味源，浊气侵宅，主健康与人缘受损。',
    remedy: '密封异味侧门窗，加装新风净化，绿植调气。',
    source: '现代环境堪舆',
  },
  {
    type: 'em_sha',
    name: '电磁煞',
    category: '声光味',
    baseScore: -16,
    severity: 'medium',
    detect: 'manual',
    description: '紧邻高压线、变电站、基站、雷达等强电磁源，气场紊乱，主健康隐患。',
    remedy: '增大与源头距离，受影响侧减少久留，必要时做电磁屏蔽。',
    source: '现代环境堪舆',
  },
];

/** 按 type 建立索引，便于 O(1) 查表 */
export const SHA_BY_TYPE: Record<string, ShaSpec> = Object.freeze(
  SHA_CATALOG.reduce<Record<string, ShaSpec>>((acc, s) => {
    acc[s.type] = s;
    return acc;
  }, {})
);

/** 按分类分组（供下拉菜单按 category 分组渲染） */
export function groupShaByCategory(): Record<ShaCategory, ShaSpec[]> {
  const groups: Record<ShaCategory, ShaSpec[]> = { 形煞: [], 相煞: [], 声光味: [] };
  for (const s of SHA_CATALOG) groups[s.category].push(s);
  return groups;
}

/** 可几何自动检测的煞型（供 external_sha 遍历判定） */
export const GEO_DETECTABLE_SHA: ShaSpec[] = SHA_CATALOG.filter(s => s.detect === 'geo');

/** 查询单条规格（未命中返回 undefined） */
export function getShaSpec(type: string): ShaSpec | undefined {
  return SHA_BY_TYPE[type];
}
