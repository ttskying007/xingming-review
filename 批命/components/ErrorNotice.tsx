/**
 * 推演失败提示条（B4278）
 *
 * 抽成纯展示组件：①可在 jsdom 里直接渲染验证；②`AnalysisPanel` 只留一行使用。
 * ERROR 状态下原本**什么都不渲染**（空白页），本组件补上"原因 + 可做动作 + 重试"。
 */
import type { ReactElement } from 'react';

export interface ErrorNoticeProps {
  title: string;
  hint: string;
  retryable?: boolean;
  onRetry?: () => void;
}

export default function ErrorNotice({ title, hint, retryable, onRetry }: ErrorNoticeProps): ReactElement {
  return (
    <div className="mb-4 p-4 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 font-sans">
      <div className="text-[12px] font-bold">✕ {title}</div>
      <div className="mt-1 text-[11px] text-red-300/90 leading-relaxed">{hint}</div>
      {retryable && onRetry ? (
        <button
          onClick={onRetry}
          className="mt-3 px-3 py-1 rounded text-[11px] font-bold bg-red-500/20 border border-red-500/40 hover:bg-red-500/30 transition-colors"
        >
          重试
        </button>
      ) : null}
    </div>
  );
}
