/**
 * 通用古籍条文模式（G24）
 *
 * 全术数体系（八字/紫微/奇门/六爻/择日/果老/合婚/姓名学/风水/铁板/邵子/皇极）
 * 共用的条文数据结构。风水 FengshuiPassage 保持独立兼容（字段超集关系），
 * 可经 fromFengshuiPassage 无损转换。
 *
 * sourceVerification 四级模式（与 FengshuiPassage 一致）：
 * - verified_original  ：已核对古籍原文
 * - paraphrased        ：古籍义理转述
 * - inferred           ：由古法推断整理
 * - modern_composition ：现代编撰（明示非古籍原文）
 */

export type SourceVerification =
  | 'verified_original'
  | 'paraphrased'
  | 'inferred'
  | 'modern_composition'
  | 'ocr_imported';

/** 术数体系标识 */
export type ClassicSystem =
  | 'bazi'      // 八字子平
  | 'ziwei'     // 紫微斗数
  | 'qimen'     // 奇门遁甲
  | 'liuyao'    // 六爻纳甲
  | 'zeri'      // 择日择吉
  | 'guolao'    // 果老星宗
  | 'hehun'     // 合婚
  | 'xingming'  // 姓名学
  | 'fengshui'  // 风水堪舆
  | 'tieban'    // 铁板神数
  | 'shaozi'    // 邵子神数
  | 'huangji';  // 皇极经世

/** 内联可执行规则（简化版：关键词触发 + 定向评分贡献，由 classic_rule_engine 限幅执行） */
export interface ClassicRule {
  /** 触发关键词：分析产出的特征标签任一命中即触发 */
  triggers: string[];
  /** 影响维度（各系统自行定义，如 '命宫'/'婚酌'/'用神'） */
  dimension: string;
  /** 基础评分贡献（正吉负凶，执行时受 ±10 单条限幅） */
  scoreDelta: number;
  /** 断语方面（人读描述，如"禄马交驰主贵"） */
  aspect: string;
  /** 基础置信度 0-1（最终置信度 = 此值 × 来源验证乘数） */
  confidence: number;
  /** B447：精确匹配开关——为 true 时特征标签必须与触发词完全相等（避免「天德」误命中「天德合」类前缀碰撞） */
  exact?: boolean;
}

export interface ClassicPassage {
  /** 全局唯一 id，约定前缀为系统名（如 zw_gsf_001） */
  id: string;
  /** 所属术数体系 */
  system: ClassicSystem;
  /** 条文正文 */
  text: string;
  /** 古籍名称 */
  source: string;
  /** 章节/篇名 */
  chapter?: string;
  /** 可验证 URL */
  sourceUrl?: string;
  /** 原文核实等级（四级） */
  sourceVerification: SourceVerification;
  /** 检索关键词 */
  keywords?: string[];
  /** 相关流派 */
  school?: string;
  /** 可执行规则引用 id（由各系统引擎自行解释，如风水 PassageRule） */
  ruleRef?: string;
  /** 内联可执行规则（classics 八系统接线用，见 classic_rule_engine） */
  rule?: ClassicRule;
  /** 白话释义（可选） */
  interpretation?: string;
  /** PDF 第二阶段导入预留：源文档标识 */
  sourceDocument?: string;
  /** PDF 第二阶段导入预留：页码引用 */
  pageRef?: string;
}

/** 风水 FengshuiPassage 兼容转换（结构子集 → ClassicPassage） */
export function fromFengshuiPassage(p: {
  id: string;
  text: string;
  source: string;
  chapter?: string;
  sourceUrl?: string;
  sourceVerification: SourceVerification;
  keywords?: string[];
  school?: string;
}): ClassicPassage {
  return {
    id: p.id,
    system: 'fengshui',
    text: p.text,
    source: p.source,
    chapter: p.chapter,
    sourceUrl: p.sourceUrl,
    sourceVerification: p.sourceVerification,
    keywords: p.keywords,
    school: p.school,
  };
}

/** 按关键词过滤条文（text/chapter/keywords 任一命中即入选） */
export function filterPassagesByKeywords(
  passages: ClassicPassage[],
  keywords: string[],
  limit = 10
): ClassicPassage[] {
  if (!keywords.length) return passages.slice(0, limit);
  const hits = passages.filter(p =>
    keywords.some(
      kw =>
        p.text.includes(kw) ||
        (p.chapter ?? '').includes(kw) ||
        (p.keywords ?? []).some(k => k.includes(kw))
    )
  );
  return hits.slice(0, limit);
}

/** 条文库统计（供覆盖审计使用） */
export interface PassageLibraryStats {
  system: ClassicSystem;
  total: number;
  bySource: Record<string, number>;
  byVerification: Record<SourceVerification, number>;
}

export function computeLibraryStats(system: ClassicSystem, passages: ClassicPassage[]): PassageLibraryStats {
  const bySource: Record<string, number> = {};
  const byVerification: Record<SourceVerification, number> = {
    verified_original: 0,
    paraphrased: 0,
    inferred: 0,
    modern_composition: 0,
    ocr_imported: 0,
  };
  for (const p of passages) {
    bySource[p.source] = (bySource[p.source] ?? 0) + 1;
    byVerification[p.sourceVerification] += 1;
  }
  return { system, total: passages.length, bySource, byVerification };
}
