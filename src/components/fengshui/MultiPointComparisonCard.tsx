/**
 * 多点选址对比卡片（需求22）
 *
 * 消费 multi_point_suggestion 引擎：候选点管理 + Top-K 加权评分排序表。
 * 用法：在地图上点选/输入坐标后，点击"加入候选"收集多个候选点，再批量评估。
 * 网络失败时引擎在单点结果上带 warning 字段，此处降级展示而非报错。
 */

import React, { useState, useCallback } from 'react';
import { MapPin, Plus, Trash2, TrendingUp } from 'lucide-react';
import {
  recommendMultiPointLocations,
  DEFAULT_COMMERCIAL_CONFIG,
  type MultiPointSuggestionResult,
  type CandidatePointResult,
} from '../../engine/fengshui/multi_point_suggestion';
import { softErrorMessage } from '../../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹

const DIM_LABELS: Array<{ key: keyof CandidatePointResult['componentScores']; label: string }> = [
  { key: 'fengshui', label: '风水' },
  { key: 'environment', label: '环境' },
  { key: 'risk', label: '安全' },
  { key: 'accessibility', label: '通达' },
  { key: 'terrain', label: '地形' },
];

function scoreColor(v: number): string {
  if (v >= 75) return 'text-emerald-300';
  if (v >= 55) return 'text-amber-300';
  return 'text-red-300';
}

export default function MultiPointComparisonCard({ currentLat, currentLng }: { currentLat: number; currentLng: number }) {
  const [candidates, setCandidates] = useState<Array<[number, number]>>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<MultiPointSuggestionResult | null>(null);
  const [error, setError] = useState('');

  const hasCurrent = Number.isFinite(currentLat) && Number.isFinite(currentLng) && (currentLat !== 0 || currentLng !== 0);
  const alreadyAdded = candidates.some(([la, ln]) => la === currentLat && ln === currentLng);

  const addCurrent = useCallback(() => {
    if (!hasCurrent || alreadyAdded) return;
    setCandidates(prev => [...prev, [currentLat, currentLng]]);
  }, [hasCurrent, alreadyAdded, currentLat, currentLng]);

  const runCompare = useCallback(async () => {
    if (candidates.length < 2 || running) return;
    setRunning(true);
    setError('');
    setResult(null);
    setProgress({ done: 0, total: candidates.length });
    try {
      const res = await recommendMultiPointLocations(
        candidates,
        DEFAULT_COMMERCIAL_CONFIG,
        (done, total) => setProgress({ done, total }),
      );
      setResult(res);
    } catch (err: any) {
      setError(softErrorMessage('多点评估', err));
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }, [candidates, running]);

  return (
    <div className="glass-card rounded-xl p-3">
      <h3 className="text-xs font-bold text-slate-200 mb-2 flex items-center gap-1.5">
        <TrendingUp className="w-3.5 h-3.5 text-purple-400" />
        多点选址对比
      </h3>
      <p className="text-[11px] text-slate-500 mb-2">在地图点选（或输入坐标）后加入候选，收集≥2个候选点后批量评分排序</p>

      {/* 候选点管理 */}
      <button
        onClick={addCurrent}
        disabled={!hasCurrent || alreadyAdded || running}
        className="w-full flex items-center justify-center gap-1 py-1.5 rounded-lg border border-purple-500/30 text-purple-300 text-[11px] hover:bg-purple-600/10 disabled:opacity-40 cursor-pointer transition-colors"
      >
        <Plus className="w-3 h-3" />
        {alreadyAdded ? '当前坐标已在候选中' : `将当前坐标加入候选 (${currentLat.toFixed(3)}, ${currentLng.toFixed(3)})`}
      </button>
      {candidates.length > 0 && (
        <div className="mt-1.5 space-y-0.5">
          {candidates.map(([la, ln], i) => (
            <div key={`${la}_${ln}_${i}`} className="flex items-center justify-between text-[10px] text-slate-400 px-1.5 py-0.5 rounded bg-[#12122a] border border-[#2a2a4e]">
              <span className="flex items-center gap-1">
                <MapPin className="w-2.5 h-2.5 text-slate-500" />
                #{i + 1} ({la.toFixed(4)}, {ln.toFixed(4)})
              </span>
              <button
                onClick={() => setCandidates(prev => prev.filter((_, j) => j !== i))}
                disabled={running}
                className="text-red-500/60 hover:text-red-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title="移除候选点"
              >
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={runCompare}
        disabled={candidates.length < 2 || running}
        className="mt-2 w-full py-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-bold hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 cursor-pointer transition-all"
      >
        {running
          ? `⏳ 评估中 ${progress ? `${progress.done}/${progress.total}` : ''}…`
          : `📊 对比评估 ${candidates.length} 个候选点`}
      </button>
      {error && <p className="mt-1.5 text-[11px] text-red-400/90">{error}</p>}

      {/* Top-K 排序结果 */}
      {result && (
        <div className="mt-2 space-y-1.5">
          {result.recommendationSummary.decisionNotes.map((note, i) => (
            <p key={i} className="text-[11px] text-slate-400 leading-snug">• {note}</p>
          ))}
          {result.candidatePoints.map((p, rank) => (
            <div
              key={p.index}
              className={`border rounded-lg p-2 ${rank === 0 ? 'border-emerald-500/40 bg-emerald-900/15' : 'border-[#2a2a4e] bg-[#0a0a1a]/50'}`}
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className={rank === 0 ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
                  {rank === 0 ? '🏆 ' : `${rank + 1}. `}候选 #{p.index + 1}
                  <span className="text-slate-500 ml-1">({p.coordinates[0].toFixed(4)}, {p.coordinates[1].toFixed(4)})</span>
                </span>
                <span className={`font-bold ${scoreColor(p.overallScore)}`}>{p.overallScore} 分</span>
              </div>
              {/* 五维分项 */}
              <div className="grid grid-cols-5 gap-1 mt-1">
                {DIM_LABELS.map(d => (
                  <div key={d.key} className="text-center">
                    <div className="text-[11px] text-slate-500">{d.label}</div>
                    <div className={`text-[10px] ${scoreColor(p.componentScores[d.key])}`}>{Math.round(p.componentScores[d.key])}</div>
                  </div>
                ))}
              </div>
              {p.pros.length > 0 && (
                <p className="text-[11px] text-emerald-400/80 mt-1">✓ {p.pros.slice(0, 3).join('；')}</p>
              )}
              {p.cons.length > 0 && (
                <p className="text-[11px] text-red-400/70 mt-0.5">✗ {p.cons.slice(0, 3).join('；')}</p>
              )}
              {p.warning && (
                <p className="text-[11px] text-amber-400/80 mt-0.5">⚠ {p.warning}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
