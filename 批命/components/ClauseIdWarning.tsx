/**
 * 条文区间警告条（B4275）
 *
 * 从 `AnalysisPanel` 里抽出的**纯展示组件**：输入命书正文，越界则渲染琥珀色提示，否则不渲染。
 * 抽出的两个理由：
 *  1. 展示逻辑可被 jsdom 渲染测试直接验证（不必真调一次 LLM 才有正文）；
 *  2. `AnalysisPanel` 只留一行使用，避免再被塞进别的内联 IIFE 里。
 *
 * 诚实边界：只校验**区间**（`auditClauseIds`），不校验条文内容是否存在。
 */
import type { ReactElement } from 'react';
import { auditClauseIds } from '../utils/clause_id_guard';

export interface ClauseIdWarningProps {
  /** 命书正文（markdown） */
  text: string;
  /** 最多列出几个越界片段（默认 3） */
  maxListed?: number;
}

export default function ClauseIdWarning({ text, maxListed = 3 }: ClauseIdWarningProps): ReactElement | null {
  const audit = auditClauseIds(text);
  if (!audit.invalid.length) return null;
  const head = audit.invalid.slice(0, maxListed).map((x) => x.raw).join('、');
  return (
    <div className="mb-4 p-3 rounded border border-amber-500/40 bg-amber-500/10 text-[11px] text-amber-400 font-sans">
      ⚠ 条文区间校验：正文共 {audit.total} 条条文 ID，其中 {audit.invalid.length} 条不在合法区间（{head}
      {audit.invalid.length > maxListed ? ' 等' : ''}）——可能是模型自行编造，请以引擎盘面为准。
    </div>
  );
}
