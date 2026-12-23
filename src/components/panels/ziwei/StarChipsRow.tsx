/**
 * B4799 —— 星曜 chip 行（**超出 cap 必须「+N」自曝**）。
 *
 * 为什么要抽成组件：`ZiweiPanel` 里三处 chip（本命煞星 / 小限辅星 / 小限煞星）原本各自写
 * `slice(0, N).map(...)`，超出部分**没有任何提示** —— 用户看到宫内「擎羊」就以为只有一颗煞星。
 * 抽出来后：①三处共用同一口径；②可以用 jsdom 直接渲染验证「+N 出现 / 全量在 title 里」，
 * 不必把整个紫微面板挂起来（B4235「数据到了 ≠ 用户看见」）。
 */
import React from 'react';
import { starChips } from './star_chips';

export type ChipTone = 'sky' | 'rose' | 'amber' | 'slate';

const TONE: Record<ChipTone, { chip: string; more: string }> = {
  sky: {
    chip: 'bg-sky-500/10 border border-sky-500/30 text-sky-300',
    more: 'bg-sky-500/10 border border-sky-500/30 text-sky-400/80',
  },
  rose: {
    chip: 'bg-rose-500/10 border border-rose-500/30 text-rose-300',
    more: 'bg-rose-500/10 border border-rose-500/30 text-rose-400/80',
  },
  amber: {
    chip: 'bg-amber-500/10 border border-amber-500/30 text-amber-300',
    more: 'bg-amber-500/10 border border-amber-500/30 text-amber-400/80',
  },
  slate: {
    chip: 'bg-slate-500/10 border border-slate-500/30 text-slate-300',
    more: 'bg-slate-500/10 border border-slate-500/30 text-slate-400/80',
  },
};

export interface StarChipsRowProps {
  list: readonly (string | null | undefined)[] | null | undefined;
  /** 默认显示几个（不是"一共几个"—— 超出部分以 +N 显示） */
  cap: number;
  tone?: ChipTone;
  /** 给「+N」徽标挂的 `data-testid`（探针/锁用） */
  testId?: string;
  className?: string;
}

export function StarChipsRow({ list, cap, tone = 'slate', testId, className }: StarChipsRowProps) {
  const chips = starChips(list, cap);
  if (chips.all.length === 0) return null;
  const t = TONE[tone];
  return (
    <>
      {chips.shown.map((s) => (
        <span key={s} className={`text-[11px] px-1.5 py-0.5 rounded ${t.chip} ${className ?? ''}`}>{s}</span>
      ))}
      {chips.hasMore && (
        <span
          data-testid={testId}
          title={chips.title}
          className={`text-[11px] px-1.5 py-0.5 rounded ${t.more} ${className ?? ''}`}
        >
          +{chips.rest.length}
        </span>
      )}
    </>
  );
}
