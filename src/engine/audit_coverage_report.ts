/**
 * 古籍数据覆盖度审计报告
 * 生成日期: 2026-07-25
 * 
 * ⚠️ B388 孤儿模块登记（2026-09-11，零行为改动）：本文件为一次性静态快照
 * （2026-07-25 时点数据），全库零消费零测试；数值已随 B154-B389 系列批次
 * 陆续过时（如 bazi_p0_passages/条文桶计数），**请勿引用其数值做决策**，
 * 覆盖度现状以 docs/三系批算准确性审计报告.md 与 docs/问题发现台账.md 为准。
 * 保留仅作历史快照参考。
 *
 * 本文件为各术数体系的JSON/数据化完整性审计结果。
 * 导出一个结构化的审计摘要，供面板展示或后续自动化补充使用。
 */

export interface SystemAuditEntry {
  system: string;          // 体系名称
  directory: string;       // 目录路径
  fileCount: number;       // 文件数
  totalLines: number;      // 总代码行数（近似数据规模）
  dataFiles: string[];     // 核心数据文件
  estimatedEntries: number; // 估算条文/规则数
  status: 'complete' | 'substantial' | 'partial' | 'stub';
  notes: string;
}

export const AUDIT_RESULTS: SystemAuditEntry[] = [
  {
    system: '阳宅风水 (passages)',
    directory: 'src/engine/fengshui/passages/',
    fileCount: 124,
    totalLines: 28000,
    dataFiles: [
      '36部经典原文（zangshu/hanlongjing/xuexin_fu等）',
      '80+生成条文文件（generated/gen*.ts）',
      'schema/passage_schema.json',
    ],
    estimatedEntries: 3500,
    status: 'complete',
    notes: '覆盖36部风水经典，700+原文条文+2800+生成规则条文。含阴宅/阳宅/择日/水法/砂法等全分类。',
  },
  {
    system: '八字命理 (bazi)',
    directory: 'src/engine/bazi/',
    fileCount: 37,
    totalLines: 24500,
    dataFiles: [
      'bazi_p0_passages.ts (5083行/160KB - 核心命理条文)',
      'bazi_source_passages.ts (4040行/150KB - 典籍原文)',
      'bazi_patterns.ts (1475行 - 格局数据)',
      'bazi_readings.ts (1950行 - 解读文本)',
      'bazi_nayin.ts (513行 - 纳音数据)',
      'bazi_scoring.ts (1228行 - 评分规则)',
    ],
    estimatedEntries: 2000,
    status: 'complete',
    notes: '包含格局识别、十神分布、大运流年、旺衰分析、纳音、空亡、合化、女命专论、时辰敏感度等全套引擎+条文数据。',
  },
  {
    system: '紫微斗数 (ziwei)',
    directory: 'src/engine/ziwei/',
    fileCount: 30,
    totalLines: 13600,
    dataFiles: [
      'ziwei_patterns.ts (1647行 - 星曜格局)',
      'ziwei_readings.ts (1836行 - 宫位解读)',
      'ziwei_taiwei_readings.ts (870行)',
      'ziwei_dayun_report.ts (1096行)',
      'ziwei_combinations.ts (687行 - 星曜组合)',
    ],
    estimatedEntries: 1200,
    status: 'complete',
    notes: '含安星引擎、四化飞星、借星、宫位变化、大运详解、先天后天盘、玉蟾/古髓解读等。',
  },
  {
    system: '铁板神数 (tieban)',
    directory: 'src/engine/tieban/',
    fileCount: 12,
    totalLines: 19600,
    dataFiles: [
      'tieban_clauses_full.ts (17099行/1.49MB - 完整条文库)',
      'tieban_kinship_clauses.ts (327行 - 六亲条文)',
      'tieban_engine.ts (1102行 - 核心引擎)',
    ],
    estimatedEntries: 17000,
    status: 'complete',
    notes: '条文库已含17000+条铁板条文（含皇极天书部分）。六亲/流年/命运全覆盖。引擎含卦数推算+条文匹配。',
  },
  {
    system: '邵子神数 (shaozi)',
    directory: 'src/engine/shaozi/',
    fileCount: 12,
    totalLines: 8700,
    dataFiles: [
      'shaozi_clauses_full.ts (6172行/1.63MB - 完整条文库)',
      'shaozi_clause_index.ts (242行 - 条文索引)',
      'shaozi_qishu_table.ts (273行 - 起数表)',
      'shaozi_sound_table.ts (226行 - 声韵表)',
    ],
    estimatedEntries: 6000,
    status: 'complete',
    notes: '条文库6000+条。含元会运世计算、起数表、声韵匹配、先天/后天/六亲/事类分类。',
  },
  {
    system: '皇极神数 (huangji)',
    directory: 'src/engine/huangji/',
    fileCount: 15,
    totalLines: 6800,
    dataFiles: [
      'huangji_yao_texts.ts (798行 - 384爻辞+彖辞+大象)',
      'huangji_gua_bian.ts (546行 - 卦变规则)',
      'huangji_guaci_daxiang.ts (362行 - 卦辞大象传)',
      'huangji_hexagrams.ts (297行 - 64卦数据)',
    ],
    estimatedEntries: 600,
    status: 'substantial',
    notes: '引擎完整（含卦变/体用/大运/月运/六亲），但爻辞解读只有384条基础数据，缺少扩展分域解读。建议补充各爻的财官事业细化论断。',
  },
  {
    system: '奇门遁甲 (qimen)',
    directory: 'src/engine/qimen/',
    fileCount: 4,
    totalLines: 1600,
    dataFiles: [
      'qimen_engine.ts (996行 - 排盘引擎)',
      'qimen_params.ts (237行 - 九宫/八门/九星/八神)',
      'solar_term_calc.ts (335行)',
    ],
    estimatedEntries: 200,
    status: 'substantial',
    notes: '排盘引擎完整（转盘/飞盘/时家奇门），参数数据完整。缺少：奇门断事条文库、奇门风水叠加规则、十干克应断。建议补充200-500条断事条文。',
  },
  {
    system: '六爻 (liuyao)',
    directory: 'src/engine/liuyao/',
    fileCount: 3,
    totalLines: 980,
    dataFiles: [
      'liuyao_engine.ts (586行 - 排卦/纳甲/六亲)',
      'hexagram_data.ts (366行 - 64卦数据)',
    ],
    estimatedEntries: 100,
    status: 'partial',
    notes: '排卦和纳甲引擎完成，64卦基础数据有。缺少：六爻断事条文库（需500+条）、世应/飞伏/六冲六合详解、分类预测条文（婚姻/求财/疾病/诉讼等）。优先补充。',
  },
  {
    system: '果老星宗 (qizheng)',
    directory: 'src/engine/qizheng/',
    fileCount: 2,
    totalLines: 1230,
    dataFiles: [
      'qizheng_liunian_engine.ts (1101行 - 流年推算)',
      'qizheng_liunian_helpers.ts (131行)',
    ],
    estimatedEntries: 150,
    status: 'partial',
    notes: '流年推算引擎有。缺少：七政四余完整星曜数据（28宿+7政+4余）、度数表、星曜交宫条文库。建议补充星宿数据和200+条断事条文。',
  },
  {
    system: '姓名学 (name)',
    directory: 'src/engine/name/',
    fileCount: 4,
    totalLines: 1140,
    dataFiles: [
      'kangxi_strokes.ts (353行 - 康熙字典笔画)',
      'math81.ts (153行 - 81数理)',
      'sancai.ts (187行 - 三才五格)',
      'name_analysis_engine.ts (445行)',
    ],
    estimatedEntries: 300,
    status: 'substantial',
    notes: '81数理+三才五格+康熙笔画库完整。缺少：汉字五行分类扩展（当前353行不够完整CJK覆盖）、姓名组合吉凶详解条文。',
  },
  {
    system: '合婚 (couple)',
    directory: 'src/engine/couple_engine.ts',
    fileCount: 1,
    totalLines: 305,
    dataFiles: [
      'couple_engine.ts (305行 - 八字合婚引擎)',
      'bazi_hehun.ts (613行 - 八字内的合婚模块)',
    ],
    estimatedEntries: 80,
    status: 'substantial',
    notes: '含天干合/地支合/纳音合/年命合/生肖合多维度评分。缺少：细化的合婚条文解读（补充100+条即可完整）。',
  },
  {
    system: '择日 (date_selection)',
    directory: 'src/engine/fengshui/yang/business_date_selection.ts + passages/generated/',
    fileCount: 3,
    totalLines: 700,
    dataFiles: [
      'business_date_selection.ts (383行 - 开业择日)',
      'genZeriMethod.ts (17行 - 择日法方法论)',
      'genYueJian.ts (297行 - 月建吉凶)',
    ],
    estimatedEntries: 150,
    status: 'substantial',
    notes: '开业择日引擎完成，月建/太岁/三煞/天德月德规则完整。缺少：嫁娶/动土/安葬等分类择日条文库（建议补充200+条）。',
  },
];

/**
 * 四指标覆盖矩阵（W5.1 基线，2026-02 实测）
 *
 * 指标定义：
 * - passageCount          ：条文库条目数（classics/*_passages.ts 为精确计数；其余为估算）
 * - ruleCount             ：条文含可执行 rule/ruleRef 的条目数
 * - engineImportCount     ：条文库被引擎（非自身 index/loader）import 的处数
 * - visualizationRefCount ：面板/可视化组件展示该条文库内容的处数
 *
 * 注：紫微面板的"古籍依据"来自 ziwei_taiwei_readings.ts 自有引文（83 条，B144 已全部标注白话转述·非原文），
 * 与 classics/ziwei_passages.ts（87条）互不相通——后者仍属零接线。
 */
export interface CoverageMatrixEntry {
  system: string;            // 体系标识（与 ClassicSystem 对齐）
  library: string;           // 条文库文件/目录
  passageCount: number;      // 条文数
  ruleCount: number;         // 含 rule 数
  engineImportCount: number; // 被引擎 import 数
  visualizationRefCount: number; // 可视化引用数
  wired: boolean;            // 是否已接入评分/证据链
  gap: string;               // 差距说明
}

export const COVERAGE_MATRIX: CoverageMatrixEntry[] = [
  {
    system: 'fengshui',
    library: 'src/engine/fengshui/passages/（124文件）',
    passageCount: 3500,
    ruleCount: 2800,
    engineImportCount: 1, // passage_rule_engine → yang/scoring.ts（±10/±20 限幅管道）
    visualizationRefCount: 2, // FengshuiYinPanel/FengshuiYangPanel passageEvidence 折叠区
    wired: true,
    gap: '无——评分管道+证据链+面板展示全通',
  },
  {
    system: 'bazi',
    library: 'bazi_source_passages.ts + bazi_p0_passages.ts',
    passageCount: 2000,
    ruleCount: 0, // 无独立 rule 字段，经 findRelevantPassages 关键词匹配注入解读
    engineImportCount: 2, // bazi_readings.ts、bazi_dayun_full_report.ts（ClassicalCitation）
    visualizationRefCount: 1, // 大运/流年报告内嵌 classicalCitations
    wired: true,
    gap: '条文无结构化 rule，仅关键词匹配；不影响使用',
  },
  {
    system: 'ziwei',
    library: 'src/engine/classics/ziwei_passages.ts',
    passageCount: 87,
    ruleCount: 0,
    engineImportCount: 0, // 仅 classics/index.ts 动态 loader 引用
    visualizationRefCount: 0, // 面板古籍依据用的是 ziwei_taiwei_readings 自有引文
    wired: false,
    gap: '87条赋文未进 ziwei 引擎评分/证据链；面板引文另有来源',
  },
  {
    system: 'tieban',
    library: 'tieban_clauses_full.ts',
    passageCount: 17000,
    ruleCount: 0, // 条文经卦数索引匹配，非 rule 制
    engineImportCount: 2, // tieban_clause_index.ts、tieban/index.ts
    visualizationRefCount: 1, // 铁板面板条文列表
    wired: true,
    gap: '无',
  },
  {
    system: 'shaozi',
    library: 'shaozi_clauses_full.ts',
    passageCount: 6000,
    ruleCount: 0,
    engineImportCount: 1, // shaozi_clause_index.ts
    visualizationRefCount: 1,
    wired: true,
    gap: '无',
  },
  {
    system: 'huangji',
    library: 'huangji_yao_texts.ts',
    passageCount: 600,
    ruleCount: 0,
    engineImportCount: 2, // huangji_engine.ts、huangji/index.ts
    visualizationRefCount: 1, // HexagramVisualization.tsx
    wired: true,
    gap: '爻辞分域解读待扩展（非接线问题）',
  },
  {
    system: 'qimen',
    library: 'src/engine/classics/qimen_passages.ts',
    passageCount: 46,
    ruleCount: 0,
    engineImportCount: 0,
    visualizationRefCount: 0,
    wired: false,
    gap: '需扩至≥50条并接线 qimen_engine + 面板古籍依据区',
  },
  {
    system: 'liuyao',
    library: 'src/engine/classics/liuyao_passages.ts',
    passageCount: 50,
    ruleCount: 0,
    engineImportCount: 0,
    visualizationRefCount: 0,
    wired: false,
    gap: '条数达标但零接线；需接 liuyao_engine + 面板（HIGH）',
  },
  {
    system: 'zeri',
    library: 'src/engine/classics/zeri_passages.ts',
    passageCount: 39,
    ruleCount: 0,
    engineImportCount: 0,
    visualizationRefCount: 0,
    wired: false,
    gap: '需扩至≥50条并接线 business_date_selection + 面板',
  },
  {
    system: 'guolao',
    library: 'src/engine/classics/guolao_passages.ts',
    passageCount: 33,
    ruleCount: 0,
    engineImportCount: 0,
    visualizationRefCount: 0,
    wired: false,
    gap: '需扩至≥50条并接线 qizheng_liunian_engine + 面板（HIGH）',
  },
  {
    system: 'hehun',
    library: 'src/engine/classics/hehun_passages.ts',
    passageCount: 28,
    ruleCount: 0,
    engineImportCount: 0,
    visualizationRefCount: 0,
    wired: false,
    gap: '需扩至≥50条并接线 couple_engine + 面板',
  },
  {
    system: 'xingming',
    library: 'src/engine/classics/xingming_passages.ts',
    passageCount: 36,
    ruleCount: 0,
    engineImportCount: 0,
    visualizationRefCount: 0,
    wired: false,
    gap: '需扩至≥50条并接线 name_analysis_engine + 面板',
  },
];

/** 未接线系统清单（W5.2 批次顺序：HIGH 优先，条数缺口大者先扩容） */
export const UNWIRED_SYSTEMS = COVERAGE_MATRIX.filter(e => !e.wired).map(e => e.system);

/** 审计摘要统计 */
export const AUDIT_SUMMARY = {
  totalSystems: 12,
  completeSystems: 5,     // 八字、紫微、铁板、邵子、阳宅风水
  substantialSystems: 5,  // 皇极、奇门、姓名学、合婚、择日
  partialSystems: 2,      // 六爻、果老星宗
  stubSystems: 0,
  totalEstimatedEntries: 31280,
  priorityFillList: [
    { system: '六爻', needed: '500+条断事条文', priority: 'HIGH' },
    { system: '果老星宗', needed: '七政四余星曜数据+200条条文', priority: 'HIGH' },
    { system: '奇门遁甲', needed: '断事条文库200-500条', priority: 'MEDIUM' },
    { system: '皇极神数', needed: '爻辞分域详解扩展', priority: 'MEDIUM' },
    { system: '合婚', needed: '条文解读100+条', priority: 'LOW' },
    { system: '择日', needed: '分类择日条文200+条', priority: 'LOW' },
  ],
};
