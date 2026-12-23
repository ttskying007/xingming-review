/**
 * 多 Agent 命理圆桌会议 — 类型定义
 *
 * 9+ 体系专家（含派别）对用户命盘 + 已知事件进行圆桌讨论：
 *   主持人开场 → 各专家独立分析（立场鲜明）→ 深度模式互相质询 →
 *   主持人逐主题裁决 → 结论高亮展示。
 */

import type { EngineEventWindowEntry } from '../cross_system/report_event_aggregator.ts';

/** 圆桌讨论主题（结论逐项输出） */
export type RoundtableTopic =
  | 'marriage'          // 婚姻（何时结婚/离婚/分手）
  | 'career'            // 事业（升官/晋升）
  | 'wealth'            // 财运（发财/破财）
  | 'education'         // 学业（考学/学历）
  | 'health'            // 健康（病/灾）
  | 'migration'         // 迁移（搬家/出国/换城市）
  | 'legal'             // 官非/诉讼
  | 'relationship-breakup' // 分手/离婚
  | 'job-change'        // 换工作
  | 'overall';          // 综合运势总览

/** 主题中文标签与说明 */
export const ROUNDTABLE_TOPIC_LABELS: Record<RoundtableTopic, string> = {
  marriage: '婚姻',
  career: '事业',
  wealth: '财运',
  education: '学业',
  health: '健康',
  migration: '迁移',
  legal: '官非',
  'relationship-breakup': '分手/离婚',
  'job-change': '换工作',
  overall: '综合运势',
};

/** 专家身份 */
export interface RoundtableExpert {
  /** 唯一 ID（'bazi-ziping' | 'ziwei-fei' …） */
  id: string;
  /** 体系（'八字' | '紫微' …） */
  system: string;
  /** 派别（'子平格局' | '旺衰扶抑' …） */
  school: string;
  /** 显示名（'子平先生' …） */
  title: string;
  /** 大师级角色提示词（方法论/术语/分析框架/立场要求） */
  prompt: string;
}

/** 单专家对单主题的裁决 */
export interface ExpertVerdict {
  expertId: string;
  topic: RoundtableTopic;
  /** 时间窗口（事件触发年份段 + 置信度 + 依据） */
  windows: { startYear: number; endYear: number; confidence: number; reason: string }[];
  /** 明确立场（旗帜鲜明） */
  stance: string;
  /** 论据（引用盘面依据：四柱/星曜/条文） */
  evidence: string;
  /** 与其他派别的冲突点 */
  conflicts?: string[];
}

/** 圆桌讨论回合（聊天窗口分块展示） */
export interface RoundtableTurn {
  /** 发言者（'host' | expertId） */
  speaker: string;
  title: string;
  content: string;
  kind: 'opening' | 'analysis' | 'challenge' | 'rebuttal' | 'verdict' | 'conclusion';
}

/** 圆桌最终结论（逐主题） */
export interface RoundtableConclusion {
  topic: RoundtableTopic;
  /** 共识（多数派一致部分） */
  consensus: string;
  /** 分歧（立场冲突点） */
  disagreement: string;
  /** 主持人裁决（最终结论） */
  verdict: string;
  confidence: number;
  /** 是否高亮（重点结论） */
  highlighted: boolean;
}

/** 圆桌会议结果 */
export interface RoundtableResult {
  turns: RoundtableTurn[];
  conclusions: RoundtableConclusion[];
  mode: 'quick' | 'deep';
  expertsUsed: string[];
  /** 缺席专家（LLM 调用失败降级） */
  absentExperts: string[];
  /**
   * B3736：**部分降级的显式标记**。
   * 以前"有空专家"这件事只能靠调用方自己看 `absentExperts.length`——
   * 客户端不解析就不知道这份结论是残缺的。`degraded: true` 是给 UI 徽标用的。
   */
  degraded?: boolean;
  /**
   * B3736：**全员缺席**（所有专家模型都没返回结论）。
   * 这种情况不该回 200（用户会以为圆桌真的开完了），路由据此回 503 + retryable。
   */
  allExpertsFailed?: boolean;
  durationMs: number;
}

/**
 * 圆桌请求
 */
export interface RoundtableRequest {
  birthInfo: {
    name?: string;
    gender?: string;
    birthDate?: string;
    birthPlace?: string;
  };
  /** 命盘摘要（formatAnalysisForChat 产物） */
  analysisSummary: string;
  /** 已知事件（与命盘对质） */
  knownEvents?: { year: number; month?: number; eventType: string; description: string; importance?: number }[];
  /** 引擎多体系计算的应期事件窗（flattenEngineEventWindows 产物，可选；为专家提供应期参考上下文；复用聚合器条目类型防漂移） */
  engineEventWindows?: EngineEventWindowEntry[];
  mode: 'quick' | 'deep';
  /** 主题（缺省全部 10 项） */
  topics?: RoundtableTopic[];
  /** 指定专家（缺省全部注册专家） */
  experts?: string[];
}
