/**
 * 阳宅结果卡片子组件（阶段2 W4 瘦身：自 FengshuiYangPanel.tsx 原样平移）
 * SchoolVisualCard：学派可视化卡片；ResultCard：通用结果卡片。
 */

import React from 'react';
import { SCHOOL_NAMES } from '../../../engine/fengshui/constants';
import type { FengshuiSchool, SchoolResult } from '../../../engine/fengshui/types';
import { fsKeyLabel } from '../../../utils/fengshui_key_labels'; // B5622：键名中文与导出共用单一真源

export const SchoolVisualCard = React.memo(function SchoolVisualCard({ result, school }: { result?: SchoolResult; school: FengshuiSchool }) {
  if (!result) {
    return (
      <div className="flex items-center justify-center text-slate-500 text-xs w-full min-w-0 h-[200px]">
        {SCHOOL_NAMES[school]} 暂无分析结果
      </div>
    );
  }
  const details = result.details as Record<string, unknown>;
  /**
   * B5622 — **面板「详细数据」不再印英文键名**。
   *
   * 旧实现：`Object.entries(details)` 直接上屏 ⇒ 屏幕上出现 `chart` / `provenanceNote` /
   * `mingGuaProvenance` 这类英文（与 B5621 修的导出侧是同一批 86 个键，但**面板另一条渲染路径**）。
   * 现在键名统一走 `fsKeyLabel`（与导出共用 `fengshui_key_labels.ts`）；
   * `school` 自身的键跳过（卡片标题已经写了流派名）。
   */
  return (
    <div className="w-full min-w-0 max-h-[200px] overflow-y-auto space-y-1.5 text-[12px]">
      <div className="flex items-center justify-between px-1.5 py-1 bg-[#12122a] rounded-lg">
        <span className="text-slate-400">综合评分</span>
        <div className="flex items-center gap-1.5">
          <div className="w-14 h-1 bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${result.score}%`, backgroundColor: result.score >= 70 ? '#4CAF50' : result.score >= 50 ? '#FFD700' : '#F44336' }} />
          </div>
          <span className={`font-bold ${result.score >= 70 ? 'text-green-400' : result.score >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>{result.score}</span>
        </div>
      </div>
      {result.auspicious.length > 0 && (
        <div className="px-1.5">
          <span className="text-[12px] text-emerald-400 font-bold block mb-0.5">吉方:</span>
          <div className="flex flex-wrap gap-0.5">
            {result.auspicious.map((d, i) => <span key={i} className="px-1 py-0.5 bg-green-900/30 text-emerald-400 rounded text-[11px] font-bold">{d}</span>)}
          </div>
        </div>
      )}
      {result.inauspicious.length > 0 && (
        <div className="px-1.5">
          <span className="text-[12px] text-red-400 font-bold block mb-0.5">凶方:</span>
          <div className="flex flex-wrap gap-0.5">
            {result.inauspicious.map((d, i) => <span key={i} className="px-1 py-0.5 bg-red-900/30 text-red-400 rounded text-[11px] font-bold">{d}</span>)}
          </div>
        </div>
      )}
      {!!details[school] && (
        <div className="px-1.5"><span className="text-[12px] text-amber-400 font-medium">{fsKeyLabel(school)}: </span><span className="text-slate-300">{String(details[school])}</span></div>
      )}
      {/* B2465：details 全量泛渲染（原白名单键名与实际 details 键不匹配导致永久空转——
          jinsuo palaces/sandWater24、玄空 guaQiStatus/yiGuaChunQing、大元元 xiantian、翻卦 starDistribution 等全部不可见）。
          规则：标量直接显示；数组取前 6 条 join；对象递归一层展平（限 4 键）；超长截断。 */}
      {(() => {
        const skipKeys = new Set<string>([school]);
        const fmt = (v: unknown): string | null => {
          if (v === null || v === undefined || v === '') return null;
          if (typeof v === 'string') return v.length > 60 ? v.slice(0, 60) + '…' : v;
          if (typeof v === 'number' || typeof v === 'boolean') return String(v);
          if (Array.isArray(v)) {
            const parts = v.slice(0, 6).map((x) => (typeof x === 'object' && x !== null ? JSON.stringify(x).slice(0, 40) : String(x)));
            return parts.join('、') + (v.length > 6 ? ` 等${v.length}项` : '');
          }
          if (typeof v === 'object') {
            const entries = Object.entries(v as Record<string, unknown>).slice(0, 4);
            return entries.map(([kk, vv]) => `${kk}:${typeof vv === 'object' && vv !== null ? JSON.stringify(vv).slice(0, 30) : String(vv)}`).join('；');
          }
          return String(v);
        };
        const rows = Object.entries(details as Record<string, unknown>)
          .filter(([k, v]) => !skipKeys.has(k) && !['error', 'notes'].includes(k))
          .map(([k, v]) => [fsKeyLabel(k), fmt(v)] as const)
          .filter(([, s]) => s !== null);
        if (rows.length === 0) return null;
        return (
          <div className="px-1.5 space-y-0.5">
            <span className="text-[12px] text-slate-400 font-medium block">详细数据:</span>
            {rows.map(([k, s]) => (
              <div key={k} className="text-[11px] text-slate-400 leading-relaxed border-l border-slate-700 pl-1">
                <span className="text-slate-300 font-medium">{k}</span>: {s}
              </div>
            ))}
          </div>
        );
      })()}
      {result.recommendations.length > 0 && (
        <div className="px-1.5">
          <span className="text-[12px] text-amber-400 font-medium block mb-0.5">建议:</span>
          {result.recommendations.slice(0, 2).map((r, i) => <p key={i} className="text-[12px] text-slate-400 leading-relaxed">{r}</p>)}
          {/* B4824：建议只列前 2 条 —— 必须明说还有更多 */}
          {result.recommendations.length > 2 && (
            <p className="text-[11px] text-slate-500 italic mt-0.5" data-testid="yang_recs_more">
              …另有 {result.recommendations.length - 2} 条（共 {result.recommendations.length} 条）
            </p>
          )}
        </div>
      )}
    </div>
  );
});

export const ResultCard = React.memo(function ResultCard({ result }: { result: SchoolResult }) {
  return (
    <div className="glass-card glow-border rounded-xl p-2.5">
      <div className="flex items-center justify-between mb-1.5">
        <h3 className="text-[12px] text-slate-300 font-medium">{result.schoolName}</h3>
        <span className={`text-[12px] font-bold ${result.score >= 70 ? 'text-green-400' : result.score >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>{result.score}分</span>
      </div>
      {result.auspicious.length > 0 && (
        <div className="mb-1.5">
          <span className="text-[12px] text-emerald-400 font-bold">吉方: </span>
          <span className="text-[12px] text-emerald-400 font-bold">{result.auspicious.join('、')}</span>
        </div>
      )}
      {result.inauspicious.length > 0 && (
        <div className="mb-1.5">
          <span className="text-[12px] text-red-400 font-bold">凶方: </span>
          <span className="text-[12px] text-red-400 font-bold">{result.inauspicious.join('、')}</span>
        </div>
      )}
      {result.sourceVerification && (
        <div className="mb-1.5">
          <span className="text-[10px] px-1.5 py-0.5 rounded border ${
            result.sourceVerification === 'verified_original'
              ? 'text-emerald-400 border-emerald-800/40 bg-emerald-950/30'
              : result.sourceVerification === 'paraphrased'
                ? 'text-sky-400 border-sky-800/40 bg-sky-950/30'
                : 'text-slate-400 border-slate-700 bg-slate-800/30'
          }">
            {result.sourceVerification === 'verified_original' ? '古籍原文核验' : result.sourceVerification === 'paraphrased' ? '古籍释义' : result.sourceVerification === 'inferred' ? '推演标注' : '系统注记'}
          </span>
        </div>
      )}
      {result.recommendations.length > 0 && (
        <div>
          <span className="text-[12px] text-amber-400 font-medium">建议: </span>
          <ul className="mt-0.5 space-y-0.5">
            {result.recommendations.map((rec, i) => <li key={i} className="text-[12px] text-slate-400 list-disc list-inside">{rec}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
});
