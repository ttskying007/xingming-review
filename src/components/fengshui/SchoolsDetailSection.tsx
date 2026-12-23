/**
 * 流派详批区块（用户反馈：门店风水/住宅布局只有八宅和紫白，其它门派没有推算）
 *
 * 复用 analyzeYangHouse 的 22 流派插件体系（bazhai/xuankong/qimen/heluo/sanhe/
 * fangua/jinsuo/luantou/mingli/xingxiang/xingfa/dayuanyuan/yanggong/jiangxuankong/
 * zhengwuxing/jiuxingfeipo/nianshantou/xingxiu/xinsanhe/xuankongdagua/bagua/
 * yangzhai_sanyao_pai），按坐向懒计算，展开后逐流派卡片展示 评分/吉位/凶位/建议。
 */
import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, GraduationCap, Loader2 } from 'lucide-react';
import { analyzeYangHouse } from '../../engine/fengshui/yang/index';
import type { SchoolResult } from '../../engine/fengshui/types';

export interface SchoolsDetailSectionProps {
  sitting: string;
  facing: string;
  moveInYear?: number;
  ownerBirthYear?: number;
  /** 宅主生日/时辰（命盘联动：全量传给 analyzeYangHouse → mingli 等八字消费型流派） */
  ownerBirthMonth?: number;
  ownerBirthDay?: number;
  ownerBirthHour?: number;
  gender?: 'male' | 'female';
  floor?: number;
  /** 折叠区标题（默认「流派详批（22 门派合参）」） */
  title?: string;
}

function scoreColor(score: number): string {
  if (score >= 80) return 'text-emerald-400';
  if (score >= 60) return 'text-amber-300';
  if (score > 0) return 'text-orange-400';
  return 'text-slate-500';
}

/** B938：通用 details 格式化（用户指令③——凡引擎产出即显示） */
function formatDetailValue(v: unknown): string {
  if (v === null) return 'null';
  if (v === undefined) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(2);
  if (typeof v === 'boolean') return v ? '是' : '否';
  if (Array.isArray(v)) {
    const parts = v.map((x) => {
      if (x === null || x === undefined) return '';
      if (typeof x === 'object') {
        return Object.entries(x as Record<string, unknown>)
          .filter(([, v2]) => v2 !== null && v2 !== undefined)
          .map(([k2, v2]) => `${k2}=${typeof v2 === 'object' ? JSON.stringify(v2) : String(v2)}`)
          .join(' ');
      }
      return String(x);
    }).filter((s) => s !== '');
    return parts.slice(0, 6).join('；') + (parts.length > 6 ? ` …（共 ${parts.length} 项）` : '');
  }
  if (typeof v === 'object') {
    return Object.entries(v as Record<string, unknown>)
      .filter(([, v2]) => v2 !== null && v2 !== undefined)
      .map(([k2, v2]) => `${k2}=${typeof v2 === 'object' ? JSON.stringify(v2) : String(v2)}`)
      .join(' · ');
  }
  return String(v);
}

function formatDetailRows(details: Record<string, unknown> | undefined): Array<[string, string]> {
  if (!details || typeof details !== 'object') return [];
  return Object.entries(details)
    .map(([k, v]) => [k, formatDetailValue(v)] as [string, string])
    .filter(([, s]) => s !== '');
}

/** 单流派卡片 */
const SchoolCard: React.FC<{ r: SchoolResult }> = ({ r }) => {
  const [open, setOpen] = useState(false);
  const hasError = typeof r.details?.error === 'string';
  const detailRows = useMemo(() => formatDetailRows(r.details as Record<string, unknown> | undefined), [r.details]);
  return (
    <div className="rounded-lg border border-theme bg-theme-inset/40 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-2 px-2 py-1.5 hover:bg-white/5 transition-colors cursor-pointer text-left"
      >
        <span className="text-[11px] font-semibold text-slate-200 flex-1 truncate">{r.schoolName}</span>
        <span className={`text-[12px] font-bold ${scoreColor(r.score)}`}>{r.score > 0 ? r.score : '—'}</span>
        {hasError && <span className="text-[11px] px-1 rounded bg-red-900/50 text-red-300">出错</span>}
        {!hasError && r.inauspicious.length > 0 && (
          <span className="text-[11px] px-1 rounded bg-orange-900/40 text-orange-300">{r.inauspicious.length} 凶</span>
        )}
        {!hasError && r.auspicious.length > 0 && (
          <span className="text-[11px] px-1 rounded bg-emerald-900/40 text-emerald-300">{r.auspicious.length} 吉</span>
        )}
        {open ? <ChevronUp className="w-3 h-3 text-slate-500" /> : <ChevronDown className="w-3 h-3 text-slate-500" />}
      </button>
      {open && (
        <div className="px-2 pb-2 space-y-1.5 border-t border-theme/60 pt-1.5">
          {r.auspicious.length > 0 && (
            <div>
              <div className="text-[10px] text-emerald-400 font-semibold mb-0.5">吉</div>
              {r.auspicious.slice(0, 5).map((t, i) => (
                <div key={i} className="text-[10px] text-slate-300 leading-relaxed">• {t}</div>
              ))}
            </div>
          )}
          {r.inauspicious.length > 0 && (
            <div>
              <div className="text-[10px] text-orange-400 font-semibold mb-0.5">凶</div>
              {r.inauspicious.slice(0, 5).map((t, i) => (
                <div key={i} className="text-[10px] text-slate-300 leading-relaxed">• {t}</div>
              ))}
            </div>
          )}
          {r.recommendations.length > 0 && (
            <div>
              <div className="text-[10px] text-sky-400 font-semibold mb-0.5">建议</div>
              {r.recommendations.slice(0, 4).map((t, i) => (
                <div key={i} className="text-[10px] text-slate-300 leading-relaxed">• {t}</div>
              ))}
            </div>
          )}
          {/* B812 定向 details 渲染：引擎已产出但不在吉凶通道的判定结果（阳宅显示迭代） */}
          {r.school === 'yanggong' && (r.details as any)?.facingResult?.notes?.length ? (
            <div>
              <div className="text-[10px] text-amber-400 font-semibold mb-0.5">向法判定</div>
              {(r.details as any).facingResult.notes.slice(0, 4).map((t: string, i: number) => (
                <div key={i} className="text-[10px] text-slate-300 leading-relaxed">• {t}</div>
              ))}
            </div>
          ) : null}
          {r.school === 'xingfa' && (r.details as any)?.fourSymbols ? (
            <div>
              <div className="text-[10px] text-amber-400 font-semibold mb-0.5">四兽得分</div>
              <div className="text-[10px] text-slate-300">
                {Object.entries((r.details as any).fourSymbols as Record<string, unknown>).slice(0, 4).map(([k, v]) => (
                  <span key={k} className="mr-2">{k} {typeof v === 'number' ? v : String(v)}</span>
                ))}
              </div>
            </div>
          ) : null}
          {r.auspicious.length === 0 && r.inauspicious.length === 0 && !hasError && (
            <div className="text-[10px] text-slate-500">该流派在此坐向下无显著吉凶输出</div>
          )}
          {/* B938 通用 details 渲染（用户指令③）：凡引擎产出即显示。
              此前 22 流派中仅 yanggong/xingfa 两个 details 子键被定向渲染，
              其余派别（河洛/新三合/三合/形法/命理风水/蒋玄空/玄空大卦/峦头…）
              已算出的参数全部不可见。此处统一按键值展开（数组截 6 项、对象展一层）。 */}
          {detailRows.length > 0 && (
            <details className="pt-0.5">
              <summary className="text-[10px] text-purple-400 font-semibold cursor-pointer hover:text-purple-300">
                推算参数（{detailRows.length}）
              </summary>
              <div className="mt-1 flex flex-col gap-0.5">
                {detailRows.map(([k, v]) => (
                  <div key={k} className="flex gap-1.5 text-[10px] leading-relaxed">
                    <span className="text-slate-500 shrink-0 font-mono">{k}</span>
                    <span className="text-slate-300 break-all">{v}</span>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
};

export default function SchoolsDetailSection({ sitting, facing, moveInYear, ownerBirthYear, ownerBirthMonth, ownerBirthDay, ownerBirthHour, gender, floor, title }: SchoolsDetailSectionProps) {
  const [expanded, setExpanded] = useState(false);
  // 懒计算：首次展开才跑 22 流派全量分析（同步纯函数，按坐向+参数缓存）
  const results = useMemo<SchoolResult[] | null>(() => {
    if (!expanded || !sitting || !facing) return null;
    try {
      const report = analyzeYangHouse({
        sitting,
        facing,
        ...(moveInYear ? { moveInYear } : {}),
        ...(ownerBirthYear ? { ownerBirthYear } : {}),
        ...(ownerBirthMonth ? { ownerBirthMonth } : {}),
        ...(ownerBirthDay ? { ownerBirthDay } : {}),
        ...(ownerBirthHour !== undefined ? { ownerBirthHour } : {}),
        ...(gender ? { gender } : {}),
        ...(floor ? { floor } : {}),
      });
      return report.results ?? [];
    } catch {
      return [];
    }
  }, [expanded, sitting, facing, moveInYear, ownerBirthYear, ownerBirthMonth, ownerBirthDay, ownerBirthHour, gender, floor]);

  const avg = results && results.length > 0
    ? Math.round(results.filter(r => r.score > 0).reduce((s, r) => s + r.score, 0) / Math.max(1, results.filter(r => r.score > 0).length))
    : 0;

  return (
    <div className="glass-card rounded-xl p-2">
      <button
        type="button"
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center gap-1.5 text-left cursor-pointer"
      >
        <GraduationCap className="w-3.5 h-3.5 text-purple-400" />
        <span className="text-xs font-semibold text-slate-200 flex-1">
          {title ?? '流派详批（22 门派合参）'}
        </span>
        {results && results.length > 0 && (
          <span className={`text-[11px] font-bold ${scoreColor(avg)}`}>均分 {avg}</span>
        )}
        {expanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-500" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />}
      </button>
      {expanded && (
        <div className="mt-2">
          {!sitting || !facing ? (
            <div className="text-[11px] text-slate-500">请先设置坐向</div>
          ) : results === null ? (
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500"><Loader2 className="w-3 h-3 animate-spin" /> 推算中…</div>
          ) : results.length === 0 ? (
            <div className="text-[11px] text-slate-500">无流派结果</div>
          ) : (
            <div className="space-y-1.5 max-h-[480px] overflow-y-auto pr-1">
              {results.map(r => <SchoolCard key={r.school} r={r} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
