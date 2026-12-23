/**
 * 风水特征契约注册表 + 派生扩展层 (Feature Registry)
 *
 * 背景：条文库 feature_match 规则消费约 5900 种特征 token，而引擎直接
 * 生产的 token 不足 30 种——绝大多数规则永不触发（死规则）。
 * 本模块建立「特征契约」三层机制：
 *   1. FEATURE_CONTRACTS  登记每个 token 的定义/生产者/状态，作为唯一台账；
 *   2. DERIVE_RULES       从已产 token + 五维分数 推导高频缺失 token（保守派生）；
 *   3. KEYWORD_BRIDGES    将分析结论桥接为中文关键词，接通 keyword_present 条件
 *      （条文中文关键词对英文特征列表永不匹配的历史缺陷）。
 *
 * 接入点：executePassageRules 入口统一调用 expandFeatureContext，
 * 阴宅/阳宅/门店/住宅四条管道自动受益。
 *
 * 架构位置：src/engine/fengshui/feature_registry.ts
 */

import type { PassageRuleContext } from './passage_rule_engine';

// ═══════════════════════════════════════
// 1. 特征契约台账
// ═══════════════════════════════════════

export interface FeatureContract {
  token: string;
  /** 中文名（术语） */
  label: string;
  /** produced=引擎直接产出；derived=本注册表派生；bridge=中文关键词桥 */
  kind: 'produced' | 'derived' | 'bridge';
  /** 生产者（文件名或"派生"条件说明） */
  producer: string;
}

/**
 * M5-T5.2：二十四山方位契约批量生成（水来/水去/砂驻/无砂/龙来向/向坐合龙，6 模式 × 24 山 = 144）
 * 生成器内定义 24 山数组，避免与 PRODUCED_TOKENS 顶层常量产生 TDZ 依赖；
 * producer 标注实际数据源（yin/index.ts 方位注入段）。
 */
function buildDirectionContracts(): FeatureContract[] {
  const TWENTY_FOUR_SHAN = [
    '壬', '子', '癸', '丑', '艮', '寅',
    '甲', '卯', '乙', '辰', '巽', '巳',
    '丙', '午', '丁', '未', '坤', '申',
    '庚', '酉', '辛', '戌', '乾', '亥',
  ];
  const patterns: Array<{ kind: string; label: string; producer: string }> = [
    { kind: 'water_from', label: '水自{山}来', producer: 'yin/index.ts（waterEntry.direction）' },
    { kind: 'water_exit', label: '水去{山}', producer: 'yin/index.ts（waterExit.direction）' },
    { kind: 'sand_at', label: '砂驻{山}', producer: 'yin/index.ts（案山/朝山 direction）' },
    { kind: 'no_sand', label: '无砂{山}', producer: 'yin/index.ts（24 山排除驻砂位）' },
    { kind: 'dragon_from', label: '龙从{山}来', producer: 'yin/index.ts（mainVein.path[0]→calculateFacing）' },
    { kind: 'dragon', label: '坐{山}合龙', producer: 'yin/index.ts（luopan.sitting===龙来向）' },
  ];
  const contracts: FeatureContract[] = [];
  for (const shan of TWENTY_FOUR_SHAN) {
    for (const p of patterns) {
      contracts.push({
        token: p.kind === 'dragon' ? `dragon_${shan}_facing_match` : `${p.kind}_${shan}`,
        label: p.label.replace('{山}', shan),
        kind: 'produced',
        producer: p.producer,
      });
    }
  }
  return contracts;
}

/** 引擎直接生产的 token（与 audit_feature_tokens2.cjs 扫描结果对齐，不允许缩水） */
export const PRODUCED_TOKENS: FeatureContract[] = [
  { token: 'flat_terrain', label: '平洋地形', kind: 'produced', producer: 'yin/index.ts, dragon_classify.ts' },
  { token: 'reverse_bow_water', label: '反弓水', kind: 'produced', producer: 'yang/scoring.ts, xingjia_environs.ts' },
  { token: 'dragon_undulating', label: '龙脉起伏', kind: 'produced', producer: 'yin/index.ts, dragon_classify.ts' },
  { token: 'water_gate_locked', label: '水口关锁', kind: 'produced', producer: 'yin/index.ts, sand_extended.ts, water_extended.ts' },
  { token: 'water_gathering', label: '水聚', kind: 'produced', producer: 'water_extended.ts' },
  { token: 'wind_exposed', label: '风吹气散', kind: 'produced', producer: 'yin/index.ts' },
  { token: 'four_symbols_complete', label: '四象完备', kind: 'produced', producer: 'yin/index.ts' },
  { token: 'dragon_peeling', label: '过峡剥换', kind: 'produced', producer: 'yin/index.ts' },
  { token: 'road_rush', label: '路冲', kind: 'produced', producer: 'xingjia_environs.ts' },
  { token: 'water_curved_incoming', label: '来水弯环', kind: 'produced', producer: 'water_extended.ts' },
  { token: 'water_embrace', label: '水抱', kind: 'produced', producer: 'yin/index.ts' },
  { token: 'water_straight_incoming', label: '来水直冲', kind: 'produced', producer: 'water_extended.ts' },
  { token: 'sky_cutting_sha', label: '天斩煞', kind: 'produced', producer: 'xingjia_environs.ts' },
  { token: 'water_wrapping', label: '水缠玄武', kind: 'produced', producer: 'yin/index.ts' },
  { token: 'tiger_sand_raised', label: '白虎昂头', kind: 'produced', producer: 'xingjia_environs.ts' },
  { token: 'two_waters_embrace', label: '两水夹龙', kind: 'produced', producer: 'yin/index.ts' },
  { token: 'wide_water_gate', label: '水口旷荡', kind: 'produced', producer: 'water_extended.ts' },
  { token: 'tiger_aggressive', label: '白虎开口', kind: 'produced', producer: 'xingjia_environs.ts' },
  { token: 'tiger_longer_dragon', label: '虎强龙弱', kind: 'produced', producer: 'xingjia_environs.ts' },
  { token: 'sha_road_rush', label: '道路冲煞', kind: 'produced', producer: 'xingjia_environs.ts' },
  { token: 'sha_back_empty', label: '玄武空陷', kind: 'produced', producer: 'xingjia_environs.ts' },
  { token: 'house_back_mountain', label: '宅后有靠', kind: 'produced', producer: 'xingjia_environs.ts' },
  { token: 'enclosed_feeling', label: '四兽围合', kind: 'produced', producer: 'xingjia_environs.ts' },
  { token: 'star_peaks_visible', label: '星峰可见', kind: 'produced', producer: 'yin/index.ts' },
  { token: 'high_origin', label: '平中高起', kind: 'produced', producer: 'yin/index.ts' },
  { token: 'dragon_straight', label: '龙直少曲', kind: 'produced', producer: 'dragon_classify.ts' },
  { token: 'mingtang_present', label: '明堂具备', kind: 'produced', producer: 'water_extended.ts, yin/index.ts' },
  { token: 'barren_hill', label: '童山', kind: 'produced', producer: 'yin/index.ts' },
  // ── 本次接通（yin/index.ts 上下文注入）──
  { token: 'desk_mountain_present', label: '案山具备', kind: 'produced', producer: 'yin/index.ts（tableMountain）' },
  { token: 'worship_mountain_present', label: '朝山具备', kind: 'produced', producer: 'yin/index.ts（facingMountain）' },
  { token: 'greedy_wolf_peak', label: '贪狼峰', kind: 'produced', producer: 'yin/index.ts（nineStar映射）' },
  { token: 'giant_gate_peak', label: '巨门峰', kind: 'produced', producer: 'yin/index.ts（nineStar映射）' },
  { token: 'fire_star_peak', label: '廉贞火星峰', kind: 'produced', producer: 'yin/index.ts（nineStar映射）' },
  { token: 'broken_army_shape', label: '破军形', kind: 'produced', producer: 'yin/index.ts（nineStar映射）' },
  { token: 'salary_star_body', label: '禄存星体', kind: 'produced', producer: 'yin/index.ts（nineStar映射）' },
  { token: 'foot_cutting_water', label: '割脚水', kind: 'produced', producer: 'yin/index.ts（waterEntry过近）' },
  { token: 'mingtang_water', label: '明堂水', kind: 'produced', producer: 'yin/osm_water_features.ts（穴前±45° 200-1500m 横水/环抱）' },
  { token: 'water_exit_present', label: '去水可辨', kind: 'produced', producer: 'yin/index.ts（waterExit）' },
  { token: 'dragon_escorts_present', label: '龙有缠护', kind: 'produced', producer: 'yin/index.ts（支龙≥2）' },
  { token: 'main_dragon_with_branches', label: '干龙带支', kind: 'produced', producer: 'yin/index.ts（支龙≥2）' },
  { token: 'direct_entry_head', label: '直龙入首', kind: 'produced', producer: 'yin/index.ts（入首五式）' },
  { token: 'return_dragon_facing_ancestor', label: '回龙顾祖', kind: 'produced', producer: 'yin/index.ts（入首五式）' },
  { token: 'flying_dragon_descent', label: '飞龙入首', kind: 'produced', producer: 'yin/index.ts（入首五式）' },
  { token: 'hidden_dragon_underground', label: '潜龙入首', kind: 'produced', producer: 'yin/index.ts（入首五式）' },
  { token: 'heaven_gate_open', label: '天门开', kind: 'produced', producer: 'yin/index.ts（天门地户）' },
  { token: 'earth_door_closed', label: '地户闭', kind: 'produced', producer: 'yin/index.ts（天门地户）' },
  { token: 'dragon_turn_back', label: '翻身顾祖', kind: 'produced', producer: 'dragon_classify.ts' },
  { token: 'dragon_bohuan', label: '剥换', kind: 'produced', producer: 'dragon_classify.ts' },
  { token: 'dragon_kaizhang', label: '开帐', kind: 'produced', producer: 'dragon_classify.ts' },
  { token: 'dragon_alive', label: '生龙', kind: 'produced', producer: 'dragon_classify.ts' },
  { token: 'gate_guard_sand', label: '捍门华表', kind: 'produced', producer: 'sand_extended.ts' },
  { token: 'water_gate_star', label: '北辰罗星', kind: 'produced', producer: 'sand_extended.ts' },
  { token: 'lower_pass_sand', label: '下关砂', kind: 'produced', producer: 'sand_extended.ts' },
  { token: 'guan_yao_present', label: '官曜具备', kind: 'produced', producer: 'sand_extended.ts' },
  { token: 'close_guard_sand', label: '插耳蝉翼', kind: 'produced', producer: 'sand_extended.ts' },
  // ── R2a 外环境手动标注（env_feature_merge.ts）──
  { token: 'sharp_corner_sha', label: '尖角煞', kind: 'produced', producer: 'env_feature_merge.ts（sha_detection）' },
  { token: 'building_pressure', label: '高楼压迫', kind: 'produced', producer: 'env_feature_merge.ts（sha_detection）' },
  { token: 'manual_target_set', label: '手动定目标点', kind: 'produced', producer: 'env_feature_merge.ts' },
  { token: 'mountain', label: '山体环境', kind: 'produced', producer: 'env_feature_merge.ts（手动山体）' },
  // ── M1-T1.3 阴宅形家量化（过峡三档/开帐三档/主导坡形）──
  { token: 'gorge_waist', label: '过峡蜂腰（宽度比<0.6）', kind: 'produced', producer: 'yin/index.ts（mainVein.gorgeWidthRatio）' },
  { token: 'gorge_tight', label: '过峡束气（0.6-0.8）', kind: 'produced', producer: 'yin/index.ts（mainVein.gorgeWidthRatio）' },
  { token: 'gorge_loose', label: '过峡散漫（>0.8）', kind: 'produced', producer: 'yin/index.ts（mainVein.gorgeWidthRatio）' },
  { token: 'kaizhang_center', label: '开帐中出（≤15°）', kind: 'produced', producer: 'yin/index.ts（mainVein.kaizhangAngle）' },
  { token: 'kaizhang_side', label: '开帐偏出（15-40°）', kind: 'produced', producer: 'yin/index.ts（mainVein.kaizhangAngle）' },
  { token: 'kaizhang_bypass', label: '开帐旁出（>40°）', kind: 'produced', producer: 'yin/index.ts（mainVein.kaizhangAngle）' },
  { token: 'slope_convex', label: '凸坡为主', kind: 'produced', producer: 'yin/index.ts（curvatureStats 主导坡形）' },
  { token: 'slope_concave', label: '凹坡为主', kind: 'produced', producer: 'yin/index.ts（curvatureStats 主导坡形）' },
  { token: 'slope_straight', label: '直坡为主', kind: 'produced', producer: 'yin/index.ts（curvatureStats 主导坡形）' },
  // ── M2-T2.1/2.2 峰态五形（xingjia_peak.classifyPeakForm → peakFormToken）──
  { token: 'peak_sharp', label: '尖峰', kind: 'produced', producer: 'yin/index.ts（xingjia_peak.classifyPeakForm）' },
  { token: 'peak_round', label: '圆峰', kind: 'produced', producer: 'yin/index.ts（xingjia_peak.classifyPeakForm）' },
  { token: 'peak_square', label: '方峰', kind: 'produced', producer: 'yin/index.ts（xingjia_peak.classifyPeakForm）' },
  { token: 'peak_straight', label: '直峰', kind: 'produced', producer: 'yin/index.ts（xingjia_peak.classifyPeakForm）' },
  { token: 'peak_curved', label: '曲峰', kind: 'produced', producer: 'yin/index.ts（xingjia_peak.classifyPeakForm）' },
  // ── M4-T4.1/4.3 穴星微地形与砂体朝向（xingjia_xue.ts，仅 HD DEM 产出）──
  { token: 'hua_sheng_nao', label: '化生脑', kind: 'produced', producer: 'yin/index.ts（xingjia_xue.analyzeXueStar）' },
  { token: 'peeping_sand', label: '窥视砂', kind: 'produced', producer: 'yin/index.ts（xingjia_xue.classifySandOrientation）' },
  { token: 'sand_facing_away', label: '反背砂', kind: 'produced', producer: 'yin/index.ts（xingjia_xue.classifySandOrientation）' },
  { token: 'fleeing_sand', label: '斜飞砂', kind: 'produced', producer: 'yin/index.ts（xingjia_xue.classifySandOrientation）' },
  // ── M3-T3.1/3.2 卫星指数（satellite_index.ts NDWI/NDVI，F7 水形验证）──
  { token: 'ndwi_water_present', label: '卫星水体（NDWI>阈值）', kind: 'produced', producer: 'yin/point_selection.ts（satelliteWaterDelta F7）' },
  { token: 'ndvi_lush', label: '植被茂盛（NDVI 高值）', kind: 'produced', producer: 'yin/satellite_index.ts（NDVI）' },
  { token: 'ndvi_barren', label: '植被荒芜（NDVI 低值）', kind: 'produced', producer: 'yin/satellite_index.ts（NDVI）' },
  // ── M5-T5.2 峰态/五星/九星/龙脉/穴形补全（xingjia_runner + yin/index.ts 直判产出）──
  { token: 'metal_mountain', label: '金星山体', kind: 'produced', producer: 'yin/xingjia_runner.ts（WUXING_TOKEN）' },
  { token: 'wood_mountain', label: '木星山体', kind: 'produced', producer: 'yin/xingjia_runner.ts（WUXING_TOKEN）' },
  { token: 'water_mountain', label: '水星山体', kind: 'produced', producer: 'yin/xingjia_runner.ts（WUXING_TOKEN）' },
  { token: 'fire_mountain', label: '火星山体', kind: 'produced', producer: 'yin/xingjia_runner.ts（WUXING_TOKEN）' },
  { token: 'earth_mountain', label: '土星山体', kind: 'produced', producer: 'yin/xingjia_runner.ts（WUXING_TOKEN）' },
  { token: 'military_star_peak', label: '武曲峰', kind: 'produced', producer: 'yin/index.ts（nineStar映射）+ xingjia_runner.ts' },
  { token: 'left_assistant_peak', label: '左辅峰', kind: 'produced', producer: 'yin/index.ts（nineStar映射）+ xingjia_runner.ts' },
  { token: 'right_assist_hidden', label: '右弼峰', kind: 'produced', producer: 'yin/index.ts（nineStar映射）+ xingjia_runner.ts' },
  { token: 'snake_like_dragon', label: '文曲蛇行龙', kind: 'produced', producer: 'yin/index.ts（文曲映射）+ xingjia_runner.ts（sinuosity≥1.3）' },
  { token: 'nine_star_formation', label: '九星聚形', kind: 'produced', producer: 'yin/xingjia_runner.ts（buildPeakElement）' },
  { token: 'square_peak_body', label: '方峰体', kind: 'produced', producer: 'yin/xingjia_runner.ts（峰态方峰）' },
  { token: 'seal_shaped_peak', label: '印星方峰', kind: 'produced', producer: 'yin/xingjia_runner.ts（方峰+土形）' },
  { token: 'fire_star_ancestor', label: '火星作祖', kind: 'produced', producer: 'yin/xingjia_runner.ts（火形判形）' },
  { token: 'long_distance_dragon', label: '远距离来龙', kind: 'produced', producer: 'yin/xingjia_runner.ts（vein.path≥20）' },
  { token: 'nest_point', label: '窝穴', kind: 'produced', producer: 'yin/index.ts（xueShape窝穴）' },
  { token: 'nipple_point', label: '乳穴', kind: 'produced', producer: 'yin/index.ts（xueShape乳穴）' },
  { token: 'hairpin_point', label: '钳穴', kind: 'produced', producer: 'yin/index.ts（xueShape钳穴）' },
  // ── M5-T5.2 二十四山方位契约（buildDirectionContracts 批量生成 144 条）──
  ...buildDirectionContracts(),
  ...buildPeriodContracts(),
];

/**
 * 阶段五死规则接通（P1#5 第一批）：元运/双星/分金理气 token 契约（1272 声明）
 *
 * 生产端 src/engine/fengshui/yin/period_tokens.ts（producePeriodTokens）与
 * yin/index.ts 分金格判定；法理依据《沈氏玄空学》生成条文族 + 《罗经透解》120 分金。
 * 静态契约声明 = 引擎具备对应判定能力（诚实化红线：不声明无生产端的 token）。
 */
function buildPeriodContracts(): FeatureContract[] {
  const contracts: FeatureContract[] = [];
  const AXES: Array<[string, string]> = [
    ['壬', '丙'], ['子', '午'], ['癸', '丁'],
    ['丑', '未'], ['艮', '坤'], ['寅', '申'],
    ['甲', '庚'], ['卯', '酉'], ['乙', '辛'],
    ['辰', '戌'], ['巽', '乾'], ['巳', '亥'],
  ];
  // ① yun{运}_{坐}_{向}：genYun216 24 标准坐向对（双向）× 9 运 = 216
  for (const [a, b] of AXES) {
    for (const [s, f] of [[a, b], [b, a]] as Array<[string, string]>) {
      for (let p = 1; p <= 9; p++) {
        contracts.push({ token: `yun${p}_${s}_${f}`, label: `${p}运${s}山${f}向`, kind: 'produced', producer: 'yin/period_tokens.ts（producePeriodTokens 坐向对）' });
      }
    }
  }
  // ② dual_p{运}_{山}_双星：GEN_DUALSTAR 8 山家族（壬丑甲辰丙未庚戌）× 9 运
  //    ⚠ 会坐/会向两条规则共用同一 token（生成器设计缺陷 P2 登记），触发时成对命中
  for (const shan of ['壬', '丑', '甲', '辰', '丙', '未', '庚', '戌']) {
    for (let p = 1; p <= 9; p++) {
      contracts.push({ token: `dual_p${p}_${shan}_双星`, label: `${p}运${shan}山双星会坐/会向`, kind: 'produced', producer: 'yin/period_tokens.ts（producePeriodTokens 双星判定）' });
    }
  }
  // ③ yund_{运}_{山}_{0-3}：genYunDetail 24 山 × 9 运 × 4 态（0 当旺/1 退气/2 进气/3 煞气）= 864
  for (let p = 1; p <= 9; p++) {
    for (const shan of AXES.flat()) {
      for (let k = 0; k <= 3; k++) {
        const stateName = ['当旺', '退气', '进气', '煞气'][k];
        contracts.push({ token: `yund_${p}_${shan}_${k}`, label: `${p}运${shan}向${stateName}`, kind: 'produced', producer: 'yin/period_tokens.ts（producePeriodTokens 向星四态）' });
      }
    }
  }
  // ④ fenjin_{山}_{0-4}：genFenJin120 24 山 × 5 格（0 正线/1 兼左/2 兼右/3 偏左/4 偏右）= 120
  for (const shan of AXES.flat()) {
    for (let k = 0; k <= 4; k++) {
      const kind = ['正线', '兼左', '兼右', '偏左', '偏右'][k];
      contracts.push({ token: `fenjin_${shan}_${k}`, label: `${shan}山分金${kind}`, kind: 'produced', producer: 'yin/index.ts（luopan.fenjinPrecision.offsetFromCenter 分段）' });
    }
  }
  return contracts;
}

// ═══════════════════════════════════════
// 2. 派生规则（保守：仅从既有确定性证据推导）
// ═══════════════════════════════════════

type HasFn = (token: string) => boolean;

interface DeriveRule {
  token: string;
  label: string;
  /** 派生条件（has 查询包含已派生 token，规则按数组顺序可链式推导） */
  when: (has: HasFn, ctx: PassageRuleContext) => boolean;
  note: string;
}

export const DERIVE_RULES: DeriveRule[] = [
  // ── 水法 ──
  { token: 'water_gathering_hall', label: '水聚天心', note: '水聚+明堂具备', when: h => h('water_gathering') && h('mingtang_present') },
  { token: 'bright_hall_spacious', label: '明堂开阔', note: '明堂具备即视为开阔（openness 已在生产侧过滤）', when: h => h('mingtang_present') },
  { token: 'terrain_flat_gathering', label: '平洋聚气', note: '平洋+水聚', when: h => h('flat_terrain') && h('water_gathering') },
  { token: 'point_inside_water_bend', label: '穴在水弯内', note: '来水弯环+水抱穴', when: h => h('water_curved_incoming') && h('water_embrace') },
  { token: 'jade_belt_water', label: '玉带水', note: '弯环抱穴如带', when: h => h('water_curved_incoming') && h('water_embrace') },
  { token: 'river_back_bow', label: '河流反弓', note: '反弓水别名', when: h => h('reverse_bow_water') },
  { token: 'guarded_water_mouth', label: '水口有守', note: '水口关锁或捍门砂', when: h => h('water_gate_locked') || h('gate_guard_sand') },
  { token: 'water_mouth_open', label: '水口旷荡', note: '水口无关拦', when: h => h('wide_water_gate') },
  // ── 青囊奥语 QNA_014/016/017/022 接通（B1363）──
  { token: 'yujie_water', label: '御街水', note: '四维(乾坤艮巽)来水（青囊奥语「乾坤艮巽号御街」）', when: h => h('water_from_乾') || h('water_from_坤') || h('water_from_艮') || h('water_from_巽') },
  { token: 'winding_water_spirit', label: '屈曲流神', note: '来水弯环且非反弓（青囊奥语「屈曲流神认来去」）', when: h => h('water_curved_incoming') && !h('reverse_bow_water') },
  { token: 'net_yin_yang_mixed', label: '净阴净阳驳杂', note: '坐山与来水之山阴阳不一（青囊奥语「前后八尺不宜杂」）', when: (_h, c) => {
      const m = c.sittingMountain ?? c.sitting;
      if (!m) return false;
      const mYang = YANG_DRAGONS.has(m);
      return (c.terrainFeatures ?? []).some(t => {
        const wm = t.match(/^water_from_(.+)$/);
        return !!wm && YANG_DRAGONS.has(wm[1]) !== mYang;
      });
    } },
  // ── 龙法 ──
  { token: 'guoxia_tight', label: '过峡束气', note: '过峡检测（束气分档或过峡剥换）', when: h => h('gorge_tight') || h('dragon_peeling') },
  { token: 'wasp_waist_pass', label: '蜂腰过峡', note: '蜂腰分档或过峡束气之形', when: h => h('gorge_waist') || h('guoxia_tight') },
  { token: 'bee_waist_crane_knee', label: '蜂腰鹤膝', note: '过峡束气之形（别名）', when: h => h('guoxia_tight') },
  { token: 'dragon_straight_no_turn', label: '直龙无转', note: '龙直少曲', when: h => h('dragon_straight') },
  { token: 'dragon_lively', label: '龙势活动', note: '起伏或生龙', when: h => h('dragon_undulating') || h('dragon_alive') },
  { token: 'ancestral_mountain_grand', label: '祖山高大', note: '主龙星峰可见且龙分≥70', when: (h, c) => h('star_peaks_visible') && (c.scores?.dragon ?? 0) >= 70 },
  { token: 'ascending_dragon', label: '升龙', note: '飞龙入首上聚仰高', when: h => h('flying_dragon_descent') },
  { token: 'entry_head_upright', label: '入首端正', note: '直龙入首且为生龙', when: h => h('direct_entry_head') && h('dragon_alive') },
  // ── 砂法/藏风 ──
  { token: 'wind_sheltered', label: '藏风', note: '无风吹且砂分≥60', when: (h, c) => !h('wind_exposed') && (c.scores?.sand ?? 0) >= 60 },
  { token: 'sheltered_from_wind', label: '避风之地', note: '藏风别名', when: h => h('wind_sheltered') },
  { token: 'qi_dispersed', label: '气散', note: '风吹且穴分<50', when: (h, c) => h('wind_exposed') && (c.scores?.xue ?? 100) < 50 },
  { token: 'sand_flying_away', label: '砂飞水走', note: '风吹且砂分<40', when: (h, c) => h('wind_exposed') && (c.scores?.sand ?? 100) < 40 },
  { token: 'four_symbols_present', label: '四象俱备', note: '四象完备别名', when: h => h('four_symbols_complete') },
  { token: 'left_right_embrace', label: '龙虎环抱', note: '四象完备含龙虎', when: h => h('four_symbols_complete') },
  { token: 'peak_xue', label: '星峰结穴', note: '星峰可见且穴分≥60', when: (h, c) => h('star_peaks_visible') && (c.scores?.xue ?? 0) >= 60 },
  // ── M2 峰态桥接（spec §5.2：peak_sharp → spear_shaped_peak）──
  { token: 'spear_shaped_peak', label: '尖峰插云', note: '尖峰形（峰态五形之尖，spear 尖枪之形）', when: h => h('peak_sharp') },
  // ── M3 卫星桥接（spec §5.2：ndvi_lush → lush_vegetation，救活草木茂盛死规则）──
  { token: 'lush_vegetation', label: '草木茂盛', note: 'NDVI 植被茂盛（ZS_006/佳气随土/草木验穴/生气外发等 6 条）', when: h => h('ndvi_lush') },
  // ── M5-T5.2 形家量化语义派生（CAND71 剩余 59 + ×1 正边际 15；保守：仅从既有确定性证据推导）──
  { token: 'official_hat_peak', label: '官帽峰', note: '方峰体或方峰判形（官帽之形）', when: h => h('square_peak_body') || h('peak_square') },
  { token: 'pen_rack_peaks', label: '笔架峰', note: '尖峰且星峰可见（并列尖峰成架）', when: h => h('peak_sharp') && h('star_peaks_visible') },
  { token: 'sword_ridge_dragon', label: '剑脊龙', note: '直峰或直龙高分数（剑脊薄利）', when: (h, c) => h('peak_straight') || (h('dragon_straight') && (c.scores?.dragon ?? 0) >= 70) },
  { token: 'storage_peaks_flanking', label: '仓库峰夹峙', note: '方峰且龙有缠护（仓库圆方夹送）', when: h => h('peak_square') && h('dragon_escorts_present') },
  { token: 'flag_drum_peaks', label: '旗鼓峰', note: '尖峰且龙有缠护（旗鼓夹从）', when: h => h('peak_sharp') && h('dragon_escorts_present') },
  { token: 'nest_formation', label: '窝结', note: '窝穴即窝结之形', when: h => h('nest_point') },
  { token: 'subtle_mound_present', label: '微突', note: '平原高起即微突之形', when: h => h('flat_terrain') && h('high_origin') },
  { token: 'plain_micro_relief', label: '平洋微地形', note: '平洋且明堂具备（微高可辨）', when: h => h('flat_terrain') && h('mingtang_present') },
  { token: 'arm_embrace_form', label: '砂臂抱穴', note: '水抱或四象完备（砂臂环护）', when: h => h('water_embrace') || h('four_symbols_complete') },
  { token: 'sand_embracing', label: '砂环抱', note: '龙虎环抱即砂环抱', when: h => h('left_right_embrace') },
  { token: 'dragon_tiger_balanced', label: '龙虎均衡', note: '四象完备且无虎强/虎开口', when: h => h('four_symbols_complete') && !h('tiger_longer_dragon') && !h('tiger_aggressive') },
  { token: 'front_sand_elegant', label: '前砂秀美', note: '案朝具备且砂分≥60', when: (h, c) => (h('desk_mountain_present') || h('worship_mountain_present')) && (c.scores?.sand ?? 0) >= 60 },
  { token: 'sand_facing_point', label: '砂朝穴', note: '案山具备（砂身向穴）', when: h => h('desk_mountain_present') },
  { token: 'no_gaps', label: '无缺漏', note: '藏风且四象完备（四围无缺）', when: h => h('wind_sheltered') && h('four_symbols_complete') },
  { token: 'tight_enclosure', label: '紧锁围合', note: '四兽围合或四象完备', when: h => h('enclosed_feeling') || h('four_symbols_complete') },
  { token: 'crossing_water_stops_dragon', label: '水界龙止', note: '去水可辨且水口有关拦', when: h => h('water_exit_present') && (h('water_gate_locked') || h('gate_guard_sand')) },
  { token: 'water_straight_away', label: '水直去', note: '来水直冲或水口旷荡（直去不蓄）', when: h => h('water_straight_incoming') || h('wide_water_gate') },
  { token: 'water_straight_outflow', label: '水直出', note: '水直去或水口旷荡（直出不蓄）', when: h => h('water_straight_away') || h('wide_water_gate') },
  { token: 'branch_dragon_water_stop', label: '支龙水止', note: '干龙带支且去水可辨（支龙界水而止）', when: h => h('main_dragon_with_branches') && h('water_exit_present') },
  { token: 'flat_land_water_trace', label: '平洋水痕', note: '平洋且水抱或去水可辨', when: h => h('flat_terrain') && (h('water_embrace') || h('water_exit_present')) },
  { token: 'zigzag_water', label: '之玄水', note: '来水弯环或玉带水（曲屈之玄）', when: h => h('water_curved_incoming') || h('jade_belt_water') },
  { token: 'turbulent_water_front', label: '湍水当前', note: '来水直冲且水法分<50（湍急无制）', when: (h, c) => h('water_straight_incoming') && (c.scores?.water ?? 100) < 50 },
  { token: 'luo_star_at_water_gate', label: '罗星水口', note: '北辰罗星即罗星守水口', when: h => h('water_gate_star') },
  // B1555：guarded_pass 派生条目撤除——B1527 已裁定无消费者（HLJ_033 改挂 guoxia_tight），registry 漏删补清
  { token: 'pass_tightly_guarded', label: '水口紧守', note: '水口有守别名', when: h => h('guarded_water_mouth') },
  { token: 'head_pouring_water', label: '扑面水', note: '来水直冲且割脚（水逼穴前）', when: h => h('water_straight_incoming') && h('foot_cutting_water') },
  { token: 'side_shooting_water', label: '斜射水', note: '来水直冲且无抱（斜射不环）', when: h => h('water_straight_incoming') && !h('water_embrace') },
  { token: 'yellow_spring_water', label: '黄泉水', note: '水法分<40且去水可辨（凶水临穴）', when: (h, c) => (c.scores?.water ?? 100) < 40 && h('water_exit_present') },
  { token: 'three_harmony_water', label: '三合水', note: '两水夹龙或水抱水去（三合之势）', when: h => h('two_waters_embrace') || (h('water_embrace') && h('water_exit_present')) },
  { token: 'vital_qi_present', label: '生气存', note: '生龙或植被茂盛（生气外发）', when: h => h('dragon_alive') || h('ndvi_lush') },
  { token: 'qi_resonance', label: '气感', note: '藏风且穴分≥60（气聚不散）', when: (h, c) => h('wind_sheltered') && (c.scores?.xue ?? 0) >= 60 },
  { token: 'qi_condensation_point', label: '气聚点', note: '水聚且藏风且穴分≥60', when: (h, c) => h('water_gathering') && h('wind_sheltered') && (c.scores?.xue ?? 0) >= 60 },
  { token: 'high_to_low_transition', label: '由高及低', note: '平中高起或龙脉起伏（大势下趋）', when: h => h('high_origin') || h('dragon_undulating') },
  { token: 'coiling_dragon', label: '蟠龙', note: '回龙顾祖或翻身顾祖（蟠绕回顾）', when: h => h('return_dragon_facing_ancestor') || h('dragon_turn_back') },
  { token: 'dragon_dead_straight', label: '龙死直', note: '龙直少曲且龙分<50（直硬无气）', when: (h, c) => h('dragon_straight') && (c.scores?.dragon ?? 100) < 50 },
  { token: 'dragon_no_transformation', label: '龙不化', note: '龙直少曲且无剥换（不化不成）', when: h => h('dragon_straight') && !h('dragon_peeling') },
  { token: 'star_transition_present', label: '星转', note: '星峰可见且龙脉起伏（星转气变）', when: h => h('star_peaks_visible') && h('dragon_undulating') },
  { token: 'center_vein_piercing', label: '中出脉', note: '开帐中出（脉从中落）', when: h => h('kaizhang_center') },
  { token: 'entry_head_crooked', label: '入首屈曲', note: '蛇行龙或龙脉起伏（屈曲入首）', when: h => h('snake_like_dragon') || h('dragon_undulating') },
  { token: 'concave_wind_gap', label: '凹风缺口', note: '风吹且砂分<50（凹处受风）', when: (h, c) => h('wind_exposed') && (c.scores?.sand ?? 100) < 50 },
  { token: 'dragon_sand_winding', label: '龙砂蜿蜒', note: '蛇行龙或起伏且缠护（蜿蜒有势）', when: h => h('snake_like_dragon') || (h('dragon_undulating') && h('dragon_escorts_present')) },
  { token: 'pass_with_escort', label: '过峡有护', note: '过峡剥换且龙有缠护（护送过峡）', when: h => h('dragon_peeling') && h('dragon_escorts_present') },
  { token: 'dragon_broken', label: '龙断', note: '过峡剥换且峡束气（断而复续）', when: h => h('dragon_peeling') && h('gorge_tight') },
  { token: 'dragon_defective', label: '龙有缺陷', note: '龙直少曲且龙分<60（瑕疵之龙）', when: (h, c) => h('dragon_straight') && (c.scores?.dragon ?? 100) < 60 },
  { token: 'dragon_gentle_terminus', label: '龙势缓止', note: '平洋且高起且龙分≥50（平缓结止）', when: (h, c) => h('flat_terrain') && h('high_origin') && (c.scores?.dragon ?? 0) >= 50 },
  { token: 'double_dragon_meeting', label: '二龙会', note: '干龙带支且缠护（两龙交会）', when: h => h('main_dragon_with_branches') && h('dragon_escorts_present') },
  { token: 'branches_symmetrical', label: '支脉对称', note: '干龙带支且龙虎均衡（支脉匀称）', when: h => h('main_dragon_with_branches') && h('dragon_tiger_balanced') },
  { token: 'dragon_robbed', label: '劫龙', note: '过峡剥换且龙分<50（劫夺之龙）', when: (h, c) => h('dragon_peeling') && (c.scores?.dragon ?? 100) < 50 },
  { token: 'three_halls_complete', label: '三堂完整', note: '明堂具备且水聚（外中内堂齐备）', when: h => h('mingtang_present') && h('water_gathering') },
  { token: 'three_auspicious_stars', label: '三吉星', note: '九星判出即聚形成局（三吉在列）', when: h => h('nine_star_formation') },
  { token: 'all_five_elements_present', label: '五行俱备', note: '五星判形五形俱全（星体齐备）', when: h => h('metal_mountain') && h('wood_mountain') && h('water_mountain') && h('fire_mountain') && h('earth_mountain') },
  { token: 'back_low_front_full', label: '后低前满', note: '明堂具备且案山具备且砂分≥60', when: (h, c) => h('mingtang_present') && h('desk_mountain_present') && (c.scores?.sand ?? 0) >= 60 },
  { token: 'dragon_longer_tiger', label: '龙长虎短', note: '四象完备且无虎强（龙长虎短之局）', when: h => h('four_symbols_complete') && !h('tiger_longer_dragon') },
  { token: 'dragon_tiger_crossing', label: '龙虎交抱', note: '四象完备且龙虎环抱（交牙互抱）', when: h => h('four_symbols_complete') && h('left_right_embrace') },
  { token: 'yin_yang_exchange', label: '阴阳交媾', note: '龙脉起伏且水抱（山水交媾）', when: h => h('dragon_undulating') && h('water_embrace') },
  { token: 'zheng_shen_zheng_wei', label: '正神正位', note: '水口关锁且明堂具备（正神归位）', when: h => h('water_gate_locked') && h('mingtang_present') },
  { token: 'facing_prosperous_direction', label: '向旺', note: '朝向分≥70（坐向得当）', when: (h, c) => (c.scores?.facing ?? 0) >= 70 },
  { token: 'minor_ancestor_elegant', label: '少祖清秀', note: '星峰可见且龙分≥60（少祖端秀）', when: (h, c) => h('star_peaks_visible') && (c.scores?.dragon ?? 0) >= 60 },
  { token: 'broken_sand_gap', label: '砂断缺', note: '风吹且砂分<40（砂断缺漏）', when: (h, c) => h('wind_exposed') && (c.scores?.sand ?? 100) < 40 },
  // ── M5-T5.2 ×1 正边际补登（temp_m5_pick 实证，每条独立救活 ≥1 条死规则）──
  { token: 'water_return', label: '曲水回头', note: '水抱且去水可辨（水返环顾）', when: h => h('water_embrace') && h('water_exit_present') },
  { token: 'branch_dragon_terminus', label: '支龙尽头', note: '干龙带支且去水可辨（支龙尽结）', when: h => h('main_dragon_with_branches') && h('water_exit_present') },
  { token: 'flat_land_peak_rise', label: '平洋突峰', note: '平洋且高起（平中突起为峰）', when: h => h('flat_terrain') && h('high_origin') },
  { token: 'front_stream_back_ridge', label: '前水后龙', note: '去水可辨且龙脉起伏（前有界后有靠）', when: h => h('water_exit_present') && h('dragon_undulating') },
  { token: 'layered_ridges', label: '层叠山脊', note: '星峰可见且龙脉起伏（层层叠嶂）', when: h => h('star_peaks_visible') && h('dragon_undulating') },
  { token: 'enclosure_formation', label: '围合成形', note: '四象完备或四兽围合（围合之形）', when: h => h('four_symbols_complete') || h('enclosed_feeling') },
  { token: 'water_lifecycle_complete', label: '水法全备', note: '水抱且去水可辨且水口关锁（水法三备）', when: h => h('water_embrace') && h('water_exit_present') && h('water_gate_locked') },
  { token: 'complete_qi_field', label: '气局完整', note: '藏风且水聚（气局收全）', when: h => h('wind_sheltered') && h('water_gathering') },
  { token: 'stacked_form', label: '层叠峰', note: '层叠山脊（峰峰相叠）', when: h => h('layered_ridges') },
  { token: 'terrain_qi_movement', label: '地形气行', note: '龙脉起伏且星峰可见（形随气行）', when: h => h('dragon_undulating') && h('star_peaks_visible') },
  { token: 'winding_convergent', label: '蜿蜒会聚', note: '蛇行龙且水聚（蜿蜒归堂）', when: h => h('snake_like_dragon') && h('water_gathering') },
  { token: 'water_converge_branch', label: '水聚支会', note: '水聚且干龙带支（支水会同）', when: h => h('water_gathering') && h('main_dragon_with_branches') },
  { token: 'subtle_undulation', label: '微起伏', note: '平洋且龙分≥50（平中微伏）', when: (h, c) => h('flat_terrain') && (c.scores?.dragon ?? 0) >= 50 },
  { token: 'dragon_hesitant_stop', label: '龙迟疑而止', note: '蛇行龙且去水可辨（蜿蜒迟疑结穴）', when: h => h('snake_like_dragon') && h('water_exit_present') },
  { token: 'echo_valley_effect', label: '回响谷效应', note: '童山且砂分<60（空谷回响之地）', when: (h, c) => h('barren_hill') && (c.scores?.sand ?? 100) < 60 },
  // ── 阶段五批 1：形峦语义语义派生（Top100 单频 token 逐条保守映射；《葬书》《地理五诀》语义→确定性证据，工程口径 developer_note）──
  { token: 'no_escort', label: '无缠护', note: '《地理五诀》左右两边无缠护→有龙身证据但无缠护无四象（纯空上下文不派生）', when: h => !h('dragon_escorts_present') && !h('four_symbols_complete') && (h('star_peaks_visible') || h('dragon_undulating') || h('dragon_alive') || h('main_dragon_with_branches')) },
  { token: 'tilted_mingtang', label: '明堂倾斜', note: '明堂坡度≥8°（工程口径：analysisMingTang.slopeAvg）', when: (_h, c) => (c.mingTangSlopeAvg ?? 0) >= 8 },
  { token: 'mingtang_tilted', label: '明堂倾斜（别名）', note: '同 tilted_mingtang（两 token 同义共用）', when: (_h, c) => (c.mingTangSlopeAvg ?? 0) >= 8 },
  { token: 'underground_qi_flow', label: '气行地中', note: '《葬书》生气行乎地中→龙分≥50（地中有脉可循）', when: (_h, c) => (c.scores?.dragon ?? 0) >= 50 },
  { token: 'bone_qi_connection', label: '骨气相连', note: '《葬书》石为骨→星峰可见或龙脉起伏（骨脉连绵）', when: h => h('star_peaks_visible') || h('dragon_undulating') },
  { token: 'qi_intake_direction', label: '气口可辨', note: '入首已辨则气口可定向（直入/回龙/飞龙入首）', when: h => h('direct_entry_head') || h('return_dragon_facing_ancestor') || h('flying_dragon_descent') },
  { token: 'soil_water_harmony', label: '土润水和', note: '《葬书》气随土行→植被茂盛且水环（土膏水环）', when: h => h('ndvi_lush') && (h('water_embrace') || h('water_gathering')) },
  { token: 'momentum_smooth', label: '势顺形动', note: '龙脉起伏且非直硬（势顺形活）', when: h => h('dragon_undulating') && !h('dragon_straight') },
  { token: 'form_dynamic', label: '形动', note: '龙脉起伏即形动', when: h => h('dragon_undulating') },
  { token: 'grand_momentum', label: '势盛', note: '龙分≥75（势盛大）', when: (_h, c) => (c.scores?.dragon ?? 0) >= 75 },
  { token: 'descending_dragon', label: '降龙', note: '《葬书》若伏若连自高而下→祖山高起', when: h => h('high_origin') },
  { token: 'water_surrounding', label: '水绕', note: '《葬书》水绕云从→水环或弯环来水', when: h => h('water_embrace') || h('water_curved_incoming') },
  { token: 'erratic_path', label: '势如惊蛇', note: '《葬书》势如惊蛇→龙分<45（形势萎弱无骨）', when: (_h, c) => (c.scores?.dragon ?? 100) < 45 },
  { token: 'dragon_startled', label: '惊蛇（别名）', note: '同 erratic_path（两 token 同义共用）', when: (_h, c) => (c.scores?.dragon ?? 100) < 45 },
  { token: 'tiger_crouching', label: '虎蹲衔尸', note: '《葬书》虎蹲谓之衔尸→白虎凶态', when: h => h('tiger_aggressive') || h('tiger_longer_dragon') },
  { token: 'dragon_hostile', label: '龙踞疾主', note: '《葬书》龙踞谓之疾主→四象不全且砂分<50（龙虎失衡）', when: (h, c) => !h('four_symbols_complete') && (c.scores?.sand ?? 100) < 50 },
  { token: 'front_hall_escape', label: '朱雀腾去', note: '《葬书》朱雀不舞者腾去→有明堂但无案无朝（前不聚气；纯空上下文不派生）', when: h => h('mingtang_present') && !h('desk_mountain_present') && !h('worship_mountain_present') },
  { token: 'momentum_stops', label: '势止', note: '《葬书》势止气钟→水界龙止或水聚', when: h => h('water_gathering') || h('crossing_water_stops_dragon') },
  { token: 'origin_traceable', label: '原可溯', note: '《葬书》其原自天→祖山可见（星峰连绵）', when: h => h('star_peaks_visible') },
  { token: 'terminus_clear', label: '止处可辨', note: '去水可辨即止界分明', when: h => h('water_exit_present') },
  { token: 'bone_structure_visible', label: '石骨可见', note: '《葬书》石为骨→星峰可见（骨显于外）', when: h => h('star_peaks_visible') },
  { token: 'terrain_logic_clear', label: '循地可求', note: '《葬书》循地之理可求→龙分≥50（地脉有据）', when: (_h, c) => (c.scores?.dragon ?? 0) >= 50 },
  { token: 'continuous_ridge', label: '若伏若连', note: '《葬书》若伏若连→龙脉起伏或星峰连绵', when: h => h('dragon_undulating') || h('star_peaks_visible') },
  { token: 'heavenly_origin', label: '原自天', note: '《葬书》其原自天→祖山高起', when: h => h('high_origin') },
  { token: 'dragon_galloping_stop', label: '龙奔而止', note: '龙奔于水聚而止（奔龙结局）', when: h => h('dragon_undulating') && h('water_gathering') },
    { token: 'nose_forehead_position', label: '鼻颡之位', note: '《葬书》鼻颡以定穴→窝钳乳突穴形', when: h => h('nest_point') || h('nipple_point') || h('hairpin_point') },
  // ── 玄空飞星山向星组合语义桥（B1374：《玄空秘旨》XKMZ_006/008/009/010/025/026 接通）──
  // 玄空引擎逐宫产出 combo_ms{m}_xs{x}（xuankong_patterns.ts），九星数字=洛书：
  // 1坎/2坤/3震/4巽/6乾/7兑/8艮/9离。组合→语义 token 仅接通原文星对组合语义明确者。
  { token: 'fire_metal_clash', label: '火金回禄', note: '火(9)克金(7兑/6乾)：XKMZ_009「火克金兼化木，主回禄之灾」', when: h => h('combo_ms9_xs7') || h('combo_ms7_xs9') || h('combo_ms9_xs6') || h('combo_ms6_xs9') },
  { token: 'wood_fire_generate', label: '木火通明', note: '木(3震/4巽)生火(9)：XKMZ_010「木见火而生聪明奇士」', when: h => h('combo_ms3_xs9') || h('combo_ms9_xs3') || h('combo_ms4_xs9') || h('combo_ms9_xs4') },
  { token: 'metal_earth_rich', label: '坚金遇土', note: '金(6/7)遇土(8/2/5)：XKMZ_025「富并陶朱，断是坚金遇土」', when: h => h('combo_ms6_xs8') || h('combo_ms8_xs6') || h('combo_ms6_xs2') || h('combo_ms2_xs6') || h('combo_ms6_xs5') || h('combo_ms5_xs6') || h('combo_ms7_xs8') || h('combo_ms8_xs7') || h('combo_ms7_xs2') || h('combo_ms2_xs7') || h('combo_ms7_xs5') || h('combo_ms5_xs7') },
  { token: 'zhen_geng_marshal', label: '震庚会局', note: '震(3)庚(兑7)会局：XKMZ_026「震庚会局，文臣而兼武将之权」', when: h => h('combo_ms3_xs7') || h('combo_ms7_xs3') },
  { token: 'wu_you_wine', label: '午酉花酒', note: '午(9)酉(7)逢：XKMZ_006「午酉逢而江湖花酒」', when: h => h('combo_ms9_xs7') || h('combo_ms7_xs9') },
  { token: 'ji_shu_banish', label: '鸡鼠倾泻', note: '鸡(酉兑7)交鼠(坎1)：XKMZ_008「鸡交鼠而倾泻，必犯徒流」', when: h => h('combo_ms7_xs1') || h('combo_ms1_xs7') },
  { token: 'lei_di_shackle', label: '雷地相冲', note: '雷(震3)出地(坤2)相冲：XKMZ_008「雷出地而相冲，定遭桎梏」', when: h => h('combo_ms3_xs2') || h('combo_ms2_xs3') },
];

// ═══════════════════════════════════════
// 3. 中文关键词桥（接通 keyword_present 条件）
// ═══════════════════════════════════════

interface KeywordBridge {
  keyword: string;
  note: string;
  when: (has: HasFn, ctx: PassageRuleContext) => boolean;
}

/** 十二阳龙（KYSY_005：壬子癸寅甲乙辰坤申乾戌午为阳，余为阴） */
const YANG_DRAGONS = new Set(['壬', '子', '癸', '寅', '甲', '乙', '辰', '坤', '申', '乾', '戌', '午']);

export const KEYWORD_BRIDGES: KeywordBridge[] = [
  { keyword: '平洋', note: '平洋地形', when: h => h('flat_terrain') },
  { keyword: '高山', note: '山地地形（葬法倒杖高山诸法）', when: h => h('mountain') },
  { keyword: '平地', note: '平地地形（葬法倒杖平地诸法）', when: h => h('flat_terrain') },
  { keyword: '生气', note: '生龙乘气', when: h => h('dragon_alive') },
  { keyword: '放水', note: '去水可辨（放水法条文，多为建议型）', when: h => h('water_exit_present') },
  { keyword: '出水口', note: '去水可辨', when: h => h('water_exit_present') },
  { keyword: '直来直受', note: '直龙入首正顶直受（气冲脑散警示）', when: h => h('direct_entry_head') && !h('dragon_alive') },
  { keyword: '花假', note: '穴分<30 且龙分<40，形似气非', when: (h, c) => (c.scores?.xue ?? 100) < 30 && (c.scores?.dragon ?? 100) < 40 },
  { keyword: '假穴', note: '同花假', when: (h, c) => (c.scores?.xue ?? 100) < 30 && (c.scores?.dragon ?? 100) < 40 },
  { keyword: '葬浅', note: '山地气浮宜浅（金井浅深建议型）', when: h => h('mountain') },
  { keyword: '葬深', note: '平洋气沉宜深（金井浅深建议型）', when: h => h('flat_terrain') },
  { keyword: '煞气', note: '外围形煞可见', when: h => h('sky_cutting_sha') || h('road_rush') || h('sha_road_rush') || h('reverse_bow_water') },
  { keyword: '无龙虎砂', note: '平洋砂分不足（平洋不拘龙虎建议型）', when: (h, c) => h('flat_terrain') && (c.scores?.sand ?? 100) < 40 },
  {
    keyword: '阳龙', note: '坐山属十二阳龙（KYSY_005）',
    when: (_h, c) => { const m = c.sittingMountain ?? c.sitting; return !!m && YANG_DRAGONS.has(m); },
  },
  {
    keyword: '阴龙', note: '坐山属十二阴龙（KYSY_005）',
    when: (_h, c) => { const m = c.sittingMountain ?? c.sitting; return !!m && !YANG_DRAGONS.has(m); },
  },
  { keyword: '御街', note: '四维御街水（青囊奥语 QNA_016/017）', when: h => h('yujie_water') },
  { keyword: '屈曲流神', note: '来水弯环有情（青囊奥语 QNA_022）', when: h => h('winding_water_spirit') },
  { keyword: '阴阳驳杂', note: '净阴净阳八尺杂气（青囊奥语 QNA_014）', when: h => h('net_yin_yang_mixed') },
  { keyword: '入首', note: '入首五式任一在场（地理正宗 DLZZ_006「终看入首」）', when: h => h('direct_entry_head') || h('return_dragon_facing_ancestor') || h('flying_dragon_descent') || h('hidden_dragon_underground') || h('entry_head_upright') },
  { keyword: '过峡', note: '过峡剥换（地理正宗 DLZZ_011「真龙过峡」）', when: h => h('dragon_peeling') },
  { keyword: '弯环', note: '弯环抱穴有情水（地理正宗 DLZZ_014，同 winding_water_spirit）', when: h => h('winding_water_spirit') },
  { keyword: '破碎', note: '歪斜破碎凶砂（地理正宗 DLZZ_015，同 broken_army_shape）', when: h => h('broken_army_shape') },
  { keyword: '天门', note: '天门开地户闭（地理正宗补编 DZJ_008）', when: h => h('heaven_gate_open') && h('earth_door_closed') },
  { keyword: '关锁', note: '水口重重关锁（地理正宗补编 DZJ_009，同 water_gate_locked）', when: h => h('water_gate_locked') },
  { keyword: '九曲', note: '九曲来朝弯环有情（地理正宗补编 DZJ_010，同 winding_water_spirit）', when: h => h('winding_water_spirit') },
  { keyword: '四象', note: '四象俱全龙虎案朝（地理正宗补编 DZJ_011，同 four_symbols_complete）', when: h => h('four_symbols_complete') },
  { keyword: '窝钳', note: '窝钳乳突穴形（地理正宗补编 DZJ_014，同 nose_forehead_position）', when: h => h('nose_forehead_position') },
];

// ═══════════════════════════════════════
// 4. 扩展入口
// ═══════════════════════════════════════

/**
 * 扩展条文规则上下文：派生缺失特征 + 注入中文关键词标签。
 * 纯函数，不修改传入对象；派生规则按顺序可链式推导。
 */
export function expandFeatureContext(ctx: PassageRuleContext): PassageRuleContext {
  const pool = new Set<string>([
    ...(ctx.terrainFeatures || []),
    ...(ctx.yangFeatures || []),
  ]);
  const has: HasFn = t => pool.has(t);
  const added: string[] = [];

  for (const rule of DERIVE_RULES) {
    if (!pool.has(rule.token) && rule.when(has, ctx)) {
      pool.add(rule.token);
      added.push(rule.token);
    }
  }
  // B1385：三合水法十二长生别名派生——genChangSheng cs_{局}_{宫位}_in/out（GEN_CHANGSHENG_001-096 96 条，
  // 十二长生水法：长生/冠带/临官/帝旺/养来水吉，沐浴/衰/病/死/墓/绝/胎来水凶；去水反相）此前因 token 前缀
  // cs_ 与 water_method.produceWaterMouthTokens 产出的 income_/mouth_ 不一致而幽灵死规则零产出。
  // 派生别名：income_{j}_{s} → cs_{j}_{s}_in；mouth_{j}_{s} → cs_{j}_{s}_out（B1378 已锁 income_/mouth_ 语义）。
  for (const t of [...pool]) {
    const m = t.match(/^(income|mouth)_(\d+)_(\d+)$/);
    if (m) {
      const alias = `cs_${m[2]}_${m[3]}_${m[1] === 'income' ? 'in' : 'out'}`;
      if (!pool.has(alias)) {
        pool.add(alias);
        added.push(alias);
      }
    }
  }
  for (const bridge of KEYWORD_BRIDGES) {
    if (!pool.has(bridge.keyword) && bridge.when(has, ctx)) {
      pool.add(bridge.keyword);
      added.push(bridge.keyword);
    }
  }

  if (added.length === 0) return ctx;
  return {
    ...ctx,
    terrainFeatures: [...(ctx.terrainFeatures || []), ...added],
  };
}
