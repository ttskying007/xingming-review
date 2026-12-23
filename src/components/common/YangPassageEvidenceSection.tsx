import { useState } from 'react';
import { ChevronDown, ChevronUp, BookOpen } from 'lucide-react';
import type { PassageEvidence } from '../../engine/fengshui/passage_rule_engine';

/**
 * B1568：阳宅布局面板「古籍判据」共享区块。
 * 背景：designResidentialLayout / designShopLayout 产出 passageEvidence +
 * passageScoreAdjustment（residential_layout_engine.ts L67-69 / shop_layout_engine.ts L57-59，
 * 注释明示「供面板展示引文」），但 FengshuiHomeLayoutPanel / FengshuiStoreLayoutPanel
 * 均未消费——条文规则触发的证据链在布局面板不可见（显示遗漏）。
 * 本组件补齐：折叠列表展示每条触发条文的分值/来源/原文/推理/验证等级徽标。
 */
export function YangPassageEvidenceSection({
  evidence,
  scoreAdjustment,
}: {
  evidence?: PassageEvidence[];
  scoreAdjustment?: number;
}) {
  const [open, setOpen] = useState(false);
  if (!evidence || evidence.length === 0) return null;
  return (
    <div className="glass-card glow-border rounded-xl mt-2">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-2 cursor-pointer text-[12px] text-slate-300 hover:text-slate-200"
      >
        <span className="flex items-center gap-1">
          <BookOpen className="w-3 h-3 text-amber-400" />
          <span className="text-amber-400">古籍判据</span> ({evidence.length})
          {scoreAdjustment !== undefined && scoreAdjustment !== 0 && (
            <span className={`ml-1 text-[10px] px-1.5 py-0.5 rounded ${scoreAdjustment > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
              {scoreAdjustment > 0 ? '+' : ''}{scoreAdjustment.toFixed(1)}分
            </span>
          )}
        </span>
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>
      {open && (
        <div className="px-2 pb-2 space-y-1.5">
          {evidence.map((ev, i) => (
            <div key={`${ev.passageId}-${i}`} className="bg-theme-card rounded-lg border border-theme p-2">
              <div className="flex items-center gap-1.5 mb-1">
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${ev.scoreDelta > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                  {ev.scoreDelta > 0 ? '+' : ''}{ev.scoreDelta}
                </span>
                <span className="text-[10px] text-slate-400">{ev.dimension}</span>
                <span className="text-[10px] text-amber-400/60 ml-auto">
                  {ev.sourceVerification === 'verified_original' ? '✓原文' : ev.sourceVerification === 'paraphrased' ? '~释义' : '△推断'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 italic border-l-2 border-amber-500/40 pl-2 mb-1">
                "{ev.passageText}"
              </div>
              <div className="text-[10px] text-slate-500">
                —《{ev.source}{ev.chapter ? `·${ev.chapter}` : ''}》
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">{ev.reasoning}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
