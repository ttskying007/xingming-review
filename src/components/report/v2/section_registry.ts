/**
 * R7 报告章节注册表（纯数据 TS，无 DOM/React 依赖，可在 node 环境直接测试）
 *
 * 三类报告：命理（mingli，≥100 页）/ 阳宅（yang，≥50 页）/ 阴宅（yin，≥50 页）。
 * 每章节以纯数据描述，`componentKey` 仅为渲染层映射标识（字符串），
 * 不在此处直接 import .tsx，以保持注册表可被 vitest（node）收集测试。
 *
 * 「动态加减」= 导出面板按 category 列出章节树，用户勾选 enabled 章节；
 * getEnabledSections / filterSections 完成过滤，estimateTotalPages 汇总页数。
 */

export type ReportCategory = 'mingli' | 'yang' | 'yin';

export interface ReportSectionDef {
  /** 全局唯一章节 id（跨三类不重复） */
  id: string;
  /** 章节标题（用于目录/页眉） */
  title: string;
  /** 所属报告类别 */
  category: ReportCategory;
  /** 渲染组件映射键（渲染层据此选择展示组件/HTML 生成器，保持本表纯数据） */
  componentKey: string;
  /** 默认是否勾选导出 */
  defaultEnabled: boolean;
  /** 预估页数（用于总页数估算与达标校验） */
  estimatedPages: number;
  /** 简要说明，用于面板 tooltip */
  description?: string;
}

/** 各类别报告的最低页数要求（计划 R7 硬指标） */
export const CATEGORY_PAGE_MINIMUMS: Record<ReportCategory, number> = {
  mingli: 100,
  yang: 50,
  yin: 50,
};

export const CATEGORY_LABELS: Record<ReportCategory, string> = {
  mingli: '命理综合报告',
  yang: '阳宅风水报告',
  yin: '阴宅风水报告',
};

/** 命理报告章节（合计 ≥100 页） */
const MINGLI_SECTIONS: ReportSectionDef[] = [
  { id: 'ml_cover', title: '封面', category: 'mingli', componentKey: 'cover', defaultEnabled: true, estimatedPages: 2, description: '报告封面与命主基础信息' },
  { id: 'ml_profile', title: '命主档案', category: 'mingli', componentKey: 'profile', defaultEnabled: true, estimatedPages: 3, description: '出生信息、地理坐标、历法换算' },
  { id: 'ml_customer_profile', title: '客户资料参考', category: 'mingli', componentKey: 'customerProfile', defaultEnabled: true, estimatedPages: 1, description: '手机号资料库六亲/属相/地址命理校验参考' },
  { id: 'ml_bazi', title: '八字命盘', category: 'mingli', componentKey: 'bazi', defaultEnabled: true, estimatedPages: 12, description: '四柱、藏干、十神、旺衰关系图' },
  { id: 'ml_ziwei', title: '紫微斗数命盘', category: 'mingli', componentKey: 'ziwei', defaultEnabled: true, estimatedPages: 12, description: '十二宫、主星、四化、三方四正' },
  { id: 'ml_qizheng', title: '七政四余星盘', category: 'mingli', componentKey: 'qizheng', defaultEnabled: true, estimatedPages: 10, description: '七政四余、黄道十二宫、相位' },
  { id: 'ml_numerology', title: '三大神数（铁板·邵子·皇极·大定）', category: 'mingli', componentKey: 'numerology', defaultEnabled: true, estimatedPages: 20, description: '铁板条文全列、邵子性情、皇极天书、大定卦象' },
  { id: 'ml_huangji', title: '皇极经世（值年卦·卦气曲线·天书条文）', category: 'mingli', componentKey: 'huangji', defaultEnabled: true, estimatedPages: 8, description: '本命值年卦、逐年卦气曲线与皇极天书条文命中' },
  { id: 'ml_tieban', title: '铁板神数（太玄推演·条文全列）', category: 'mingli', componentKey: 'tieban', defaultEnabled: true, estimatedPages: 8, description: '太玄总数、先天后天卦、变爻与条文逐条呈现' },
  { id: 'ml_shaozi', title: '邵子神数（条文·数取法）', category: 'mingli', componentKey: 'shaozi', defaultEnabled: true, estimatedPages: 6, description: '先天命卦、综合评分与邵子条文全列' },
  { id: 'ml_dading', title: '大定数（流年全量·重点年）', category: 'mingli', componentKey: 'dading', defaultEnabled: true, estimatedPages: 10, description: '大定四宫九域、流年逐岁全量表与重点年份' },
  { id: 'ml_qimen', title: '奇门遁甲（时家盘·用神归类）', category: 'mingli', componentKey: 'qimen', defaultEnabled: true, estimatedPages: 5, description: '出生时刻时家奇门盘、值符值使、九宫格局与用神归类断事' },
  { id: 'ml_liuyao', title: '六爻纳甲（时间起卦）', category: 'mingli', componentKey: 'liuyao', defaultEnabled: true, estimatedPages: 4, description: '出生时刻时间起卦、六爻六亲世应、旺衰空破与分类断事' },
  { id: 'ml_keyyears', title: '关键年份 1-80 岁全量', category: 'mingli', componentKey: 'keyYears', defaultEnabled: true, estimatedPages: 8, description: '逐年综合分曲线、转折点标注与各系统论据' },
  { id: 'ml_dayun', title: '百年大运流年逐年详批', category: 'mingli', componentKey: 'dayun', defaultEnabled: true, estimatedPages: 20, description: '大运分段与逐年吉凶时间轴' },
  { id: 'ml_events', title: '事件应期与多系印证', category: 'mingli', componentKey: 'events', defaultEnabled: false, estimatedPages: 4, description: '大运→流年→流月事件时间窗、触发条件、力量与多体系同窗印证' },
  { id: 'ml_shensha', title: '神煞体系', category: 'mingli', componentKey: 'shensha', defaultEnabled: true, estimatedPages: 5, description: '吉神凶煞分布与作用' },
  { id: 'ml_pattern', title: '格局与用神', category: 'mingli', componentKey: 'pattern', defaultEnabled: true, estimatedPages: 6, description: '成格破格、体用喜忌' },
  { id: 'ml_kinship', title: '六亲关系', category: 'mingli', componentKey: 'kinship', defaultEnabled: true, estimatedPages: 5, description: '父母、配偶、子女、兄弟宫位分析' },
  { id: 'ml_domain', title: '事业·财运·婚姻·健康分域详批', category: 'mingli', componentKey: 'domain', defaultEnabled: true, estimatedPages: 8, description: '四大人生领域分域推断' },
  { id: 'ml_liuyue', title: '流月细断', category: 'mingli', componentKey: 'liuyue', defaultEnabled: false, estimatedPages: 4, description: '重点年份逐月吉凶触发' },
  { id: 'ml_cross', title: '多系统交叉验证', category: 'mingli', componentKey: 'crossValidation', defaultEnabled: true, estimatedPages: 5, description: '八字/紫微/七政/神数结论一致性核验' },
  { id: 'ml_conclusion', title: '综合结论', category: 'mingli', componentKey: 'conclusion', defaultEnabled: true, estimatedPages: 3, description: '综合评分与总结建议' },
  /**
   * B5595 —— **覆盖章**：这 4 章把此前"引擎算了、导出没有"的 65 个顶层键收进纸面
   * （诊断/闸门/回测、紫微深化、八字古籍篇汇览、综合与运限）。
   * 面板另有对应卡片；导出这一侧此前**完全没有**这些内容（用户："所有内容都要导出"）。
   */
  { id: 'ml_diagnosis', title: '诊断·闸门·回测', category: 'mingli', componentKey: 'diagnosisCoverage', defaultEnabled: true, estimatedPages: 6, description: '定盘可信度、输出闸门原因、历史事件回测与定盘建议' },
  { id: 'ml_ziwei_deep', title: '紫微深化（夹照/自化/飞星/先天后天/流年）', category: 'mingli', componentKey: 'ziweiDeep', defaultEnabled: true, estimatedPages: 10, description: '紫微各深化模块的完整数据（此前只在面板）' },
  { id: 'ml_bazi_classics', title: '八字古籍篇汇览（卷六/女命/四言/喜忌…）', category: 'mingli', componentKey: 'baziClassics', defaultEnabled: true, estimatedPages: 12, description: '八字各古籍篇引擎结论的完整汇总（此前只在面板）' },
  { id: 'ml_synthesis', title: '综合与运限（分域/详批/百年/交叉）', category: 'mingli', componentKey: 'synthesisCoverage', defaultEnabled: true, estimatedPages: 12, description: '分域结论、详细批算、百年运限与跨系统一致性' },
];

/** 阳宅报告章节（合计 ≥50 页） */
const YANG_SECTIONS: ReportSectionDef[] = [
  { id: 'yang_cover', title: '封面', category: 'yang', componentKey: 'cover', defaultEnabled: true, estimatedPages: 2, description: '阳宅报告封面与宅主信息' },
  { id: 'yang_floorplan', title: '户型图与识别结果', category: 'yang', componentKey: 'floorplan', defaultEnabled: true, estimatedPages: 6, description: '户型识别、房间划分、朝向' },
  { id: 'yang_luopan', title: '罗盘立向图', category: 'yang', componentKey: 'luopan', defaultEnabled: true, estimatedPages: 5, description: '二十四山立向与坐向判定' },
  { id: 'yang_bazhai', title: '八宅九宫飞星图', category: 'yang', componentKey: 'bazhai', defaultEnabled: true, estimatedPages: 8, description: '八宅游年、玄空飞星、动态九宫' },
  { id: 'yang_qifield', title: '气场模拟热力图', category: 'yang', componentKey: 'qifield', defaultEnabled: true, estimatedPages: 8, description: '流体气流、黏菌信息素聚散热力快照' },
  { id: 'yang_windlight', title: '风场·光场能量图', category: 'yang', componentKey: 'windlight', defaultEnabled: true, estimatedPages: 6, description: '风场流线与采光入射能量分布' },
  { id: 'yang_env', title: '外环境标注图', category: 'yang', componentKey: 'env', defaultEnabled: true, estimatedPages: 6, description: '周边山水路建筑标注与能量线' },
  { id: 'yang_sha', title: '煞气清单', category: 'yang', componentKey: 'sha', defaultEnabled: true, estimatedPages: 4, description: '尖角/反弓/直冲/压迫煞自动检测' },
  { id: 'yang_room', title: '逐房间详批', category: 'yang', componentKey: 'roomDetail', defaultEnabled: true, estimatedPages: 8, description: '各功能间吉凶与布局建议' },
  { id: 'yang_remedy', title: '化解与调整建议', category: 'yang', componentKey: 'remedy', defaultEnabled: true, estimatedPages: 4, description: '综合化解方案与实施优先级' },
  // B834：流派定向判定（杨公向法/形法四兽得分）
  { id: 'yang_schools', title: '流派定向判定', category: 'yang', componentKey: 'schools', defaultEnabled: true, estimatedPages: 2, description: '杨公向法判定与形法四兽得分定向透出' },
];

/** 阴宅报告章节（合计 ≥50 页） */
const YIN_SECTIONS: ReportSectionDef[] = [
  { id: 'yin_cover', title: '封面', category: 'yin', componentKey: 'cover', defaultEnabled: true, estimatedPages: 2, description: '阴宅报告封面与穴地信息' },
  { id: 'yin_satellite', title: '卫星影像图', category: 'yin', componentKey: 'satellite', defaultEnabled: true, estimatedPages: 4, description: '穴场卫星影像与区位' },
  { id: 'yin_dem', title: 'DEM 等高线地形', category: 'yin', componentKey: 'dem', defaultEnabled: true, estimatedPages: 5, description: '数字高程等高线与坡度' },
  { id: 'yin_scene3d', title: '3D 多角度快照（正/俯/龙脉侧视）', category: 'yin', componentKey: 'scene3d', defaultEnabled: true, estimatedPages: 8, description: '三维地形多预设相机角度快照' },
  { id: 'yin_fiveEval', title: '龙·砂·水·穴·向五评', category: 'yin', componentKey: 'fiveEval', defaultEnabled: true, estimatedPages: 10, description: '寻龙点穴察砂觅水立向五要素评级' },
  { id: 'yin_xueScore', title: '穴位评分表', category: 'yin', componentKey: 'xueScore', defaultEnabled: true, estimatedPages: 6, description: '候选穴位综合评分与排序' },
  { id: 'yin_clause', title: '条文证据链全列', category: 'yin', componentKey: 'clauseEvidence', defaultEnabled: true, estimatedPages: 8, description: '古籍条文命中证据与计分明细' },
  { id: 'yin_osm', title: 'OSM 环境要素', category: 'yin', componentKey: 'osm', defaultEnabled: true, estimatedPages: 5, description: '真实水系、道路等 OSM 环境要素' },
  { id: 'yin_manual', title: '手动干预记录', category: 'yin', componentKey: 'manualRecord', defaultEnabled: true, estimatedPages: 4, description: '人工标注与覆盖调整审计' },
  // B835：本地姜峦头诀定向判定（E1.6 卡同源）
  { id: 'yin_bendijiang', title: '本地姜峦头诀判定', category: 'yin', componentKey: 'bendijiang', defaultEnabled: true, estimatedPages: 2, description: '三畏忌/下砂进神/过峡结穴预测定向透出' },
];

/** 全部章节（三类合并） */
export const REPORT_SECTION_REGISTRY: ReportSectionDef[] = [
  ...MINGLI_SECTIONS,
  ...YANG_SECTIONS,
  ...YIN_SECTIONS,
];

/** 取某类别的全部章节（按注册顺序） */
export function getSectionsByCategory(category: ReportCategory): ReportSectionDef[] {
  return REPORT_SECTION_REGISTRY.filter((s) => s.category === category);
}

/** 取某类别默认勾选的章节 */
export function getEnabledSections(category: ReportCategory): ReportSectionDef[] {
  return getSectionsByCategory(category).filter((s) => s.defaultEnabled);
}

/**
 * 按用户勾选的 id 集合过滤章节（保持注册表原顺序）。
 * 未知 id 被忽略；不改变章节顺序。
 */
export function filterSections(ids: readonly string[]): ReportSectionDef[] {
  const set = new Set(ids);
  return REPORT_SECTION_REGISTRY.filter((s) => set.has(s.id));
}

/** 汇总一组章节的预估页数 */
export function estimateTotalPages(sections: readonly ReportSectionDef[]): number {
  return sections.reduce((sum, s) => sum + s.estimatedPages, 0);
}

/** 某类别默认勾选章节的预估总页数 */
export function categoryDefaultPages(category: ReportCategory): number {
  return estimateTotalPages(getEnabledSections(category));
}

export interface RegistryValidation {
  ok: boolean;
  errors: string[];
  /** 各类别默认页数汇总 */
  pagesByCategory: Record<ReportCategory, number>;
}

/**
 * 校验注册表完整性：
 * - 章节 id 全局唯一
 * - 三类均存在章节
 * - 各类别默认勾选章节预估页数达到最低要求
 */
export function validateRegistry(): RegistryValidation {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const s of REPORT_SECTION_REGISTRY) {
    if (seen.has(s.id)) errors.push(`章节 id 重复: ${s.id}`);
    seen.add(s.id);
    if (s.estimatedPages <= 0) errors.push(`章节 ${s.id} 预估页数非正: ${s.estimatedPages}`);
    if (!s.title.trim()) errors.push(`章节 ${s.id} 标题为空`);
  }

  const pagesByCategory = {
    mingli: categoryDefaultPages('mingli'),
    yang: categoryDefaultPages('yang'),
    yin: categoryDefaultPages('yin'),
  } as Record<ReportCategory, number>;

  (Object.keys(CATEGORY_PAGE_MINIMUMS) as ReportCategory[]).forEach((cat) => {
    if (getSectionsByCategory(cat).length === 0) {
      errors.push(`类别 ${cat} 无任何章节`);
    }
    const min = CATEGORY_PAGE_MINIMUMS[cat];
    if (pagesByCategory[cat] < min) {
      errors.push(`类别 ${cat} 默认页数 ${pagesByCategory[cat]} 未达最低 ${min}`);
    }
  });

  return { ok: errors.length === 0, errors, pagesByCategory };
}
