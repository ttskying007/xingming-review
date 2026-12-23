/**
 * 风水古籍条文数据结构
 * 复用项目已有 sourceVerification 模式
 */
export interface FengshuiPassage {
  id: string;
  text: string;          // 原文
  source: string;        // 古籍名称
  chapter?: string;      // 章节
  sourceUrl?: string;    // 可验证URL
  sourceVerification: 'verified_original' | 'paraphrased' | 'inferred' | 'modern_composition' | 'ocr_imported';
  keywords?: string[];   // 关键词
  school?: string;       // 相关流派
  rule?: PassageRule;    // 从条文中提取的可执行规则
}

// ═══════════════════════════════════════
// 条文驱动规则系统 (Passage-Driven Rules)
// ═══════════════════════════════════════

/** 条文规则：将古籍判断准则编码为可执行的评分因子 */
export interface PassageRule {
  /** 规则适用维度 */
  dimension: 'dragon' | 'sand' | 'water' | 'xue' | 'facing' | 'overall';
  /** 触发条件：基于分析上下文的判断 */
  condition: PassageCondition;
  /** 条件满足时的评分效果 */
  effect: PassageEffect;
  /** 适用场景 */
  applicableTo: ('yin' | 'yang')[];
}

/** 条文规则触发条件 */
export type PassageCondition =
  | { type: 'keyword_present'; keywords: string[] }       // 分析结果中出现关键特征
  | { type: 'score_range'; dimension: string; min?: number; max?: number }  // 某维度分数范围
  | { type: 'feature_match'; features: string[] }         // 地形/环境特征匹配
  | { type: 'direction_match'; directions: string[] }     // 朝向/方位匹配
  | { type: 'negation'; condition: PassageCondition }     // 条件取反
  | { type: 'always' };                                    // 无条件适用（通用准则）

/** 条文规则评分效果 */
export interface PassageEffect {
  scoreDelta: number;         // 加/减分（正=加分，负=扣分），单条上限 ±10
  confidence: number;         // 0-1 置信度
  aspect: string;             // 影响的现代领域描述
  recommendation?: string;    // 附带建议
}
