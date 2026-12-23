/**
 * B3858 — 「查表兜底」白名单（表名 → 为什么它的默认值**安全**）
 *
 * 用法：`node scripts/audit_fengshui_silent_fallbacks.mjs --gate`
 * 规则：**不在本表的"查表兜底"表名出现 ⇒ 视为新增风险，gate 失败**。
 * 这样新写一处 `TBL[x] || '默认'` 会立刻被要求补一句"为什么安全"，而不是悄悄进入生产。
 *
 * 判定标准（三选一即可入表）：
 *   a) 键域在被调用处已被穷举/类型约束（例如 24 山枚举），默认值只是 TS 兜底；
 *   b) 默认值是**展示占位**（`'未知'`/`'?'`），不参与评分或吉凶判定；
 *   c) 默认值与"取不到"语义等价（如 `?? 0` 用作可选数值、`?? []` 结构防御）。
 */
export const SAFE_FALLBACK_TABLES = {
  // B3872：条目可以是 `{ reason, domain }`；**声明 domain 就必须能通过机器核对**
  // （`scripts/check_fallback_whitelist_domains.mjs` 会去源码里找表并比对键集）。
  MOUNTAIN_WUXING: { domain: 'MOUNTAIN_24', reason: 'a) 键为 24 山（机器核对：键集=24 山全表）；默认「水」只在表缺键时出现' },
  MOUNTAIN_TO_GUA: { domain: 'MOUNTAIN_24', reason: 'b) 24 山→卦（机器核对：键集=24 山全表）；**参与判定的调用点（八卦派/八宅/居家宅卦/门店宅卦）已全部留痕**（B3857/B3858），其余为展示或已 `normalizeSitting` 的路径' },
  GUA_WUXING: { domain: 'GUA_8', reason: 'a) 键为八卦枚举（机器核对：键集=8 卦）；默认「土」为坤/艮五行' },
  SANYUAN_MAP: { domain: 'MOUNTAIN_24', reason: 'a) 键为 24 山（机器核对）；默认「地元龙」仅用于三元龙标注展示' },
  STAR_NAMES: { domain: 'PALACE_9', reason: 'b) 洛书九星名（机器核对：键集=1..9）；缺键时落「?」为纯展示占位，不参与评分' },
  DIR_ANGLES: 'c) 可选数值，`?? 0` 与"未配置=0°"等价',
  WUXING_KE: { domain: 'WUXING_5', reason: 'a) 键为五行枚举（机器核对：键集=5 行）' },
  WUXING_SHENG: { domain: 'WUXING_5', reason: 'a) 同上（机器核对）' },
  stages: 'b) 展示占位「未知」',
  stages24: 'b) 同上',
  DI_ZHI_TO_BAGUA: { domain: 'ZHI_12', reason: 'a) 键为十二地支（机器核对：键集=12 支）' },
  palaceStars: 'a) 键为九宫数 1..9',
  BAGUA_LUOSHU: { domain: 'LUOSHU_9', reason: 'a) 键为**八卦 + 中宫**（原白名单写「八卦枚举」是错的，机器核对抓出 9 键含「中」）' },
  MOUNTAIN_SAN_YUAN: { domain: 'MOUNTAIN_24', reason: 'a) 键为 24 山（机器核对）；默认「天元龙」用于三元标注' },
  SANYUAN_LONG: { domain: 'MOUNTAIN_24', reason: 'a) 同上（机器核对）' },
  SOURCE_ACCURACY: 'c) 可选精度档位，`?? 50` 为"未知源"中性值，不参与结论',
  FENJIN_DIZHI_TO_STAR: 'a) 键为十二地支；默认 5（中宫星）为该派缺省',
  field: 'c) 结构防御（可选数值 0）',
  // —— B3873：`--suggest` 机器匹配 + 人工确认语义后入表（键集 == 域全表）——
  MOUNTAIN_TO_PALACE: { domain: 'MOUNTAIN_24', reason: 'a) 24 山→九宫（机器核对：键集=24 山全表；默认 5=中宫）' },
  MOUNTAIN_TO_STAR: { domain: 'MOUNTAIN_24', reason: 'a) 24 山→星（机器核对：键集=24 山全表）' },
  FENJIN_DIZHI_TO_STAR: { domain: 'MOUNTAIN_24', reason: 'a) 分金用**24 山名**为键（名字里带 DIZHI 容易误判成 12 支，机器核对确认 24 键=24 山全表）' },
  GUA_DIR: { domain: 'GUA_8', reason: 'b) 八卦→方位（机器核对：键集=8 卦）；默认「中」为展示占位' },
  // —— B5684：ERR-01 分诊后的"未登记业务表"登记（reason 必须能自证；有域的交给机器核对键集） ——
  XIANTIAN_NUM: { domain: 'GUA_8', reason: 'a) 键为八卦（机器核对：键集=8 卦）；默认 0 只在卦名非法时出现' },
  HOUTIAN_PALACE: { domain: 'GUA_8', reason: 'a) 键为八卦（机器核对：键集=8 卦）；默认 0 同上' },
  MOUNTAIN_DEGREES: { domain: 'MOUNTAIN_24', reason: 'a) 键为 24 山（机器核对：键集=24 山全表）' },
  dizhiToGan: { domain: 'ZHI_12', reason: 'a) 键为十二地支（机器核对：键集=12 支）；默认「甲」仅占位' },
  BAZHAI_STAR_WEIGHT: { domain: 'BAZHAI_8', reason: 'a) 键为八宅八星（机器核对：键集=8 星）；默认由调用方给 0/中位' },
  CORE_CLASSIC_TARGETS: 'c) 可选阈值，`?? 0` = 该经典不设覆盖目标（0 表示不限，不是"最低要求 0"）',
  guaScores: 'c) 旺相休囚死评分表；`|| 0` = 未匹配到五态时不加减分',
  DIRECTION_TO_PALACE: 'a) 键含八宫+天干+地支（28 键，覆盖 24 山与卦名两种输入）；默认 -1 由调用方按"未知"分支处理',
  directionToPalace: 'a) 同上（月飞星局部副本）；默认 -1 明确拒绝',
  tianganToDizhi: 'a) 仅收**阳干/四隅**（8 键），用于坐山→天干展示；缺键落「子」只影响展示',
  MOUNTAIN_CENTER_DEG: 'a) 24 山中心度（运行时由二十四山表生成）；缺键 -1 由调用方跳过该水口',
  degrees: { domain: 'MOUNTAIN_24', reason: 'a) 键为 24 山（机器核对：键集=24 山全表）；店门朝向查表用' },
  SITTING_STAR: { domain: 'MOUNTAIN_24', reason: 'a) 键为 24 山（机器核对）；缺键落 0 为"未匹配"由调用方处理' },
  BUREAU_SHENGWEI: 'a) 键为三合四局（金木水火；土无三合局）；查不到局则不落具体宫',
  BUREAU_STARTS: 'a) 同上（三合四局长生位）',
  relScores: 'c) 五行关系评分表；`|| 0` = 未匹配关系不加减分',
  floorRelScores: 'c) 同上（楼层关系）',
  yearRelScores: 'c) 同上（流年关系）',
  animalScores: 'c) 二十八宿吉凶评分；`|| 0` = 未知吉凶不加减分',
  GORGE_SCORE: 'c) 过峡形态系数；未知形态按「一般」量级（0.3）——只影响形态权重，不改变是否判为过峡',
  mountainStars: 'a) 九宫星数组（按宫索引）；`|| 0` 由调用方按"无星"处理',
  facingStars: 'a) 同上（朝向星数组）',
  methods: 'b) 展示用方法名短标签（`|| ""`），不参与评分',
  benefits: 'b) 展示用优势文案（备选列表），不参与评分',
  titleMap: 'b) 展示标题映射（`|| 名称`），不参与评分',
  GUIGUAN_COLORS_3D: 'b) 3D 标注颜色映射（`|| 默认色`），不参与评分',
  W: 'c) 数据可信度权重表（dem/osm/waterCross/satellite/vegetation 5 项）；`?? 10` = 最低权重（与 vegetation 同档），缺键只可能是 key 拼写错',
  CHAIN_W: 'c) 龙链角色权重（9 项）；`?? 60` = 最低档，且 `chainRoleFallbacks` 记录未识别角色（B3880 自证可查），不抬到高权重',

  // —— B3875 ——
  // —— B3876：天干/地支/三合局/奇门宫五行（机器核对：键集=域全表）——
  // —— B3882：紫白飞星宫位方向（键为宫号 1..9，机器核对）——
  // —— B3884：28 星宿动物吉凶（键集 = 二十八宿动物全表）——
  // —— B3888：户型房间活动强度权重（气模强度，不参与吉凶判定）——
  // —— B3893：保守/中性默认值（不会把缺数据变成"更好"）——
  flowClass: 'b) 汇流分级数组越界时按 0（无流量）——保守方向；只影响"雨季水情"提示语的强弱，不抬高水位/吉凶',
  VERIFICATION_MULTIPLIER: 'b) 条文来源权重（verified_original 1.0 / paraphrased 0.8 / inferred 0.6 / modern_composition 0.4）；来源未标注时按 0.5 中性计，不抬高条文分量',
  ROOM_ACTIVITY_WEIGHTS: 'b) 键为户型房间类型（living/dining/kitchen/bedroom/study/balcony/bathroom/storage 等）；未知类型按中值 0.4/0.5 计，只影响气场模拟强度分布，不参与吉凶评分或断语',
  ANIMAL_JIXIONG: { domain: 'ANIMAL_28', reason: 'a) 键为二十八宿动物（机器核对：键集=28 全表）；缺键按「半吉」中性处理' },
  palaceDirections: { domain: 'PALACE_9', reason: 'a) 宫号 1..9 → 方位（机器核对：键集=1..9 全表）；调用方 palaceId 来自 `zibai.palaces`' },
  FLOOR_WUXING: { domain: 'NUM_0_10', reason: 'a) 楼层**尾数** 0..10（机器核对：键集=0..10 全表；10/0 为特例）' },
  // —— B3876：展示/建议类默认值（不参与吉凶判定）——
  INDUSTRY_ELEMENT: 'b) 行业→五行取色用（UI 下拉 15 项）；未知行业按中性「土」取色，不参与吉凶评分',
  favorable: 'b) 喜用五行缺失时取中性「土」作**配色建议**（`recommendColors`），不参与吉凶判定；空数组来自面板未填',
  TIANGAN_WUXING: { domain: 'GAN_10', reason: 'a) 键为十天干（机器核对：键集=10 干全表）' },
  DIZHI_WUXING: { domain: 'ZHI_12', reason: 'a) 键为十二地支（机器核对：键集=12 支全表）' },
  SANHE_JU: { domain: 'MOUNTAIN_24', reason: 'a) 键为 24 山（机器核对）；缺键时 `getStageForDirection` 已显式返回「无法判定」（B3874）' },
  palaceWxMap: { domain: 'NUM_0_8', reason: 'a) 0..8 索引表（机器核对；0=中宫），调用方按宫号 0..8 取值' },
  STAR_ELEMENT: { domain: 'PALACE_STAR_9', reason: 'a) 九宫星 1..9（机器核对：键集=1..9）' },
  HETU_WUXING: { domain: 'NUM_1_10', reason: 'a) 河图数 1..10（机器核对：键集=1..10 全表）' },
  PALACE_WUXING: 'a) 键域 ⊇ 调用方取值域：唯一生产者 `palaceFromPoint` 只返回 9 个方位名（北/东北/…/中），表实际有 18 键（方位+卦名）已全部覆盖 ⇒ 兜底不可达',
  DIRECTION_MAP: { domain: 'MOUNTAIN_24', reason: 'a) 24 山→序号 0..23（机器核对：键集=24 山全表）；`?? -1` 是显式"未知"哨兵' },
};
