/**
 * 通用"古籍依据"折叠区组件（W5.2）
 *
 * 各术数面板（紫微/奇门/六爻/择日/果老/合婚/姓名）复用，
 * 样式对齐阴宅面板 passageEvidence 折叠区。
 * 数据来自 classic_rule_engine 的 ClassicEvidence[]。
 */

import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { ClassicEvidence } from '../../engine/common/classic_rule_engine';

const VERIFICATION_BADGE: Record<string, string> = {
  verified_original: '✓原文',
  paraphrased: '~释义',
  inferred: '△推断',
  modern_composition: '◇今编',
};

export default function ClassicEvidenceSection({
  evidences,
  title = '古籍依据',
  netAdjustment,
}: {
  evidences: ClassicEvidence[];
  title?: string;
  /** 净评分调整（可选，显示在标题徽标处） */
  netAdjustment?: number;
}) {
  const [open, setOpen] = useState(false);
  if (!evidences || evidences.length === 0) return null;
  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between text-[11px] text-slate-400 cursor-pointer hover:text-slate-300 py-1"
      >
        <span className="flex items-center gap-1">
          <span className="text-amber-400">⚖</span>
          {title} ({evidences.length})
          {netAdjustment !== undefined && netAdjustment !== 0 && (
            <span className={`ml-1 text-[11px] px-1 rounded ${netAdjustment > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
              {netAdjustment > 0 ? '+' : ''}{netAdjustment.toFixed(1)}
            </span>
          )}
        </span>
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>
      {open && (
        <div className="space-y-1">
          {evidences.map((ev, i) => (
            <div key={i} className="bg-[#0d0d1f] rounded border border-[#2a2a4e] p-1.5">
              <div className="flex items-center gap-1 mb-0.5">
                {ev.scoreDelta !== 0 ? (
                  <span className={`text-[11px] font-bold px-1 rounded ${ev.scoreDelta > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                    {ev.scoreDelta > 0 ? '+' : ''}{ev.scoreDelta}
                  </span>
                ) : (
                  <span className="text-[11px] px-1 rounded bg-slate-500/20 text-slate-400">引</span>
                )}
                {ev.dimension !== 'citation' && (
                  <span className="text-[11px] text-slate-500">{ev.dimension}</span>
                )}
                <span className="text-[11px] text-amber-400/60 ml-auto">
                  {VERIFICATION_BADGE[ev.sourceVerification] ?? '△推断'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 italic border-l border-amber-500/40 pl-1.5 mb-0.5">
                "{ev.passageText}"
              </div>
              <div className="text-[11px] text-slate-500">
                —《{ev.source}{ev.chapter ? `·${ev.chapter}` : ''}》
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">{ev.reasoning}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
