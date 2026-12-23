/**
 * 圆桌会议讨论视图（RoundtableView）
 *
 * 分块展示完整讨论记录（主持人开场 → 各专家卡片 → 辩论 → 主持人总结）
 * + 结论高亮卡片（共识✓ / 分歧⚡ / 裁决🏛 / 置信度）
 */
import React from 'react';
import { Users, Gavel, MessageSquare, AlertTriangle, CheckCircle2, Sparkles, Loader2 } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { ROUNDTABLE_TOPIC_LABELS, type RoundtableResult, type RoundtableTurn, type RoundtableTopic } from '../../engine/roundtable/types';

/** 专家名（按 id 映射简短显示） */
const EXPERT_SHORT: Record<string, string> = {
  host: '主持人',
  'bazi-ziping': '子平', 'bazi-wangshuai': '旺衰', 'bazi-mangpai': '盲派',
  'ziwei-sanhe': '三合', 'ziwei-fei': '飞星', 'ziwei-sihua': '四化',
  'qizheng-guolao': '果老', 'qizheng-qintang': '琴堂',
  tieban: '铁板', shaozi: '邵子', huangji: '皇极', dading: '大定',
  qimen: '奇门', 'qimen-feipan': '飞盘', liuyao: '六爻',
};

export interface RoundtableViewProps {
  result: RoundtableResult | null;
  loading: boolean;
  error: string | null;
  onStart: () => void;
  mode: 'quick' | 'deep';
  setMode: (m: 'quick' | 'deep') => void;
  topics: RoundtableTopic[];
  onToggleTopic: (t: RoundtableTopic) => void;
  canStart: boolean;
}

/** 发言者徽标颜色 */
function speakerColor(turn: RoundtableTurn): string {
  if (turn.speaker === 'host') return 'text-amber-300 border-amber-500/40 bg-amber-500/10';
  return 'text-sky-300 border-sky-500/40 bg-sky-500/10';
}

const RoundtableView: React.FC<RoundtableViewProps> = ({
  result, loading, error, onStart, mode, setMode, topics, onToggleTopic, canStart,
}) => {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-8 gap-2 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
        <div className="text-xs">各位大师正在研讨你的命盘…（{mode === 'deep' ? '深度模式：专家互相质询' : '快速模式：专家独立分析'}）</div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* 控制区 */}
      <div className="bg-[#0d1326] border border-[#2a2a4e] rounded-lg p-3">
        <div className="flex items-center gap-2 mb-2">
          <Users className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-semibold text-slate-200">命理圆桌会议</span>
          <span className="text-[10px] text-slate-500 ml-auto">9 体系 15 位大师</span>
        </div>
        {/* 深度档 */}
        <div className="grid grid-cols-2 gap-1 mb-2">
          {([['quick', '⚡ 快速模式', '独立分析→裁决（~30s）'], ['deep', '🔥 深度模式', '专家互相质询辩论（~1min）']] as const).map(([val, label, tip]) => (
            <Button
              key={val}
              onClick={() => setMode(val)}
              variant="outline"
              title={tip}
              className={`px-1 py-1.5 h-auto rounded-lg text-[11px] ${
                mode === val ? 'bg-amber-600/30 text-amber-300 border-amber-500/40' : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e]'
              }`}
            >
              {label}
            </Button>
          ))}
        </div>
        {/* 主题选择 */}
        <div className="flex flex-wrap gap-1 mb-2">
          {(Object.keys(ROUNDTABLE_TOPIC_LABELS) as RoundtableTopic[]).map(t => (
            <button
              key={t}
              onClick={() => onToggleTopic(t)}
              className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
                topics.includes(t)
                  ? 'border-amber-500/40 text-amber-300 bg-amber-500/10'
                  : 'border-[#2a2a4e] text-slate-500 hover:text-slate-300'
              }`}
            >
              {ROUNDTABLE_TOPIC_LABELS[t]}
            </button>
          ))}
        </div>
        <Button
          onClick={onStart}
          disabled={!canStart}
          className="w-full bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-black text-xs font-bold py-1.5 h-auto"
        >
          <Gavel className="w-3.5 h-3.5 mr-1" />
          开始圆桌会议
        </Button>
        {error && <div className="text-[11px] text-red-400 mt-2">{error}</div>}
      </div>

      {/* 讨论记录 */}
      {/* B3737：**部分降级要明说**。B3736 起编排层会带 `degraded` / `absentExperts`，
          以前界面完全不显示 → 用户读到的是一份"看着完整"的圆桌纪要，实际少了几位专家。 */}
      {result?.degraded && (
        <div className="rounded-lg px-2.5 py-2 bg-amber-950/40 border border-amber-700/50 text-[10px] text-amber-200">
          本次圆桌有 <b>{result.absentExperts?.length ?? 0}</b> 位专家未给出结论（上游模型未返回），
          以下纪要仅含 {result.expertsUsed?.length ?? 0} 位专家 + 主持人。
          {result.absentExperts?.length ? `（缺席：${result.absentExperts.join('、')}）` : ''}
        </div>
      )}
      {result && (
        <>
          {result.turns.map((turn, i) => (
            <div key={i} className="bg-[#0d1326] border border-[#2a2a4e] rounded-lg p-2.5">
              <div className="flex items-center gap-1.5 mb-1">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${speakerColor(turn)}`}>
                  {turn.speaker === 'host' ? '👑 主持人' : `${EXPERT_SHORT[turn.speaker] ?? turn.speaker}·${turn.title.split('（')[0]}`}
                </span>
                <span className="text-[10px] text-slate-500">
                  {turn.kind === 'opening' ? '开场' : turn.kind === 'analysis' ? '独立分析' : turn.kind === 'challenge' ? '质询' : turn.kind === 'rebuttal' ? '回应' : turn.kind === 'conclusion' ? '总结' : '发言'}
                </span>
              </div>
              <div className="text-[11px] text-slate-300 whitespace-pre-wrap leading-relaxed">{turn.content}</div>
            </div>
          ))}

          {/* 结论高亮 */}
          <div className="bg-gradient-to-br from-amber-500/10 to-sky-500/5 border border-amber-500/30 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold text-amber-300">主持人最终裁决</span>
              <span className="text-[10px] text-slate-500 ml-auto">{result.mode === 'deep' ? '深度模式' : '快速模式'} · {result.expertsUsed.length} 位专家 · {Math.round(result.durationMs / 1000)}s</span>
            </div>
            {result.conclusions.length === 0 ? (
              <div className="text-[11px] text-slate-500">（本次未产出结构化结论，请查看上方讨论记录）</div>
            ) : (
              <div className="space-y-2">
                {result.conclusions.map((c, i) => (
                  <div key={i} className={`rounded-lg p-2.5 border ${c.highlighted ? 'border-amber-400/50 bg-amber-500/10' : 'border-[#2a2a4e] bg-[#0d1326]'}`}>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-[11px] font-bold text-slate-200">{ROUNDTABLE_TOPIC_LABELS[c.topic] ?? c.topic}</span>
                      <span className="text-[10px] text-slate-500 ml-auto">置信度 {Math.round(c.confidence * 100)}%{c.highlighted ? ' · ⭐ 高亮' : ''}</span>
                    </div>
                    <div className="text-[11px] space-y-1">
                      {c.consensus && (
                        <div className="flex gap-1.5 text-emerald-300/90">
                          <CheckCircle2 className="w-3 h-3 shrink-0 mt-0.5" />
                          <span><b className="text-emerald-300">共识：</b>{c.consensus}</span>
                        </div>
                      )}
                      {c.disagreement && (
                        <div className="flex gap-1.5 text-orange-300/90">
                          <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                          <span><b className="text-orange-300">分歧：</b>{c.disagreement}</span>
                        </div>
                      )}
                      <div className="flex gap-1.5 text-amber-100">
                        <Gavel className="w-3 h-3 shrink-0 mt-0.5 text-amber-400" />
                        <span><b className="text-amber-300">裁决：</b>{c.verdict}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {result.absentExperts.length > 0 && (
            <div className="text-[10px] text-slate-500">
              本次缺席专家（LLM 调用失败降级）：{result.absentExperts.join('、')}
            </div>
          )}
          <div className="text-[10px] text-slate-600 flex items-center gap-1">
            <MessageSquare className="w-3 h-3" />
            命理结论仅供参考，重大人生决策请结合现实情况理性判断。
          </div>
        </>
      )}
    </div>
  );
};

export default RoundtableView;
