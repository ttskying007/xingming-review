/**
 * 事件时间轴组件（P0 统一事件展示）
 *
 * 输入：EventWindow[]（各体系产出）或 FusedEventWindow[]（融合后）
 * 展示：事件卡 + 时间线 + 概率条 + 证据链 + 多系印证标签
 *
 * 复用于：BaziPanel / ZiweiPanel / 综合报告
 */
import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, AlertTriangle, CheckCircle, HelpCircle, Info } from 'lucide-react';
import type { EventWindow, FusedEventWindow, EventType } from '../../engine/types';
import { EVENT_TYPE_LABELS, SYSTEM_LABELS, eventRiskLevel } from '../../engine/cross_system/event_fusion';

interface EventTimelineProps {
  /** 事件窗列表（融合前或融合后均可） */
  events: EventWindow[] | FusedEventWindow[];
  /** 标题（默认「事件时间轴」） */
  title?: string;
  /** 首屏显示条数（渐进加载：超出部分点「显示更多」展开，全量可达） */
  maxItems?: number;
  /** 渐进加载步长（默认 = maxItems） */
  loadStep?: number;
  /** 是否融合后（决定是否显示多系印证标签） */
  fused?: boolean;
  /** 显示门槛（对齐融合出口线 0.45）：B534 方向轴对称口径——强度 |p−0.5| < 0.5−门槛 的事件不展示（凶向窗不再被单侧隐藏；仅显示层过滤，不改引擎出窗） */
  minProbability?: number;
}

const EVENT_COLORS: Record<string, string> = {
  MARRIAGE_FORMATION: '#ef4444', MARRIAGE_CONFLICT: '#dc2626',
  CAREER_RISE: '#22c55e', CAREER_BLOCK: '#f97316',
  WEALTH_GAIN: '#f59e0b', WEALTH_LOSS: '#ef4444',
  HEALTH_EVENT: '#8b5cf6', MIGRATION_EVENT: '#06b6d4',
  PARENT_EVENT: '#a855f7', SIBLING_EVENT: '#64748b',
  LEGAL_CONFLICT: '#dc2626', EXAM_CERTIFICATION: '#6366f1',
  PROPERTY_EVENT: '#14b8a6', PREGNANCY_SIGNAL: '#f472b6',
  BIRTH_SIGNAL: '#f472b6', REPUTATION_EVENT: '#eab308',
  OTHER_EVENT: '#94a3b8',
};

function getEventColor(type: string): string {
  return EVENT_COLORS[type] ?? '#94a3b8';
}

/** 归一化：FusedEventWindow → 内层 EventWindow；EventWindow → 自身 */
function unwrap(e: EventWindow | FusedEventWindow): EventWindow {
  return 'fusedProbability' in e ? (e as FusedEventWindow).eventWindow : (e as EventWindow);
}

function getEventIcon(type: string): string {
  const icons: Record<string, string> = {
    MARRIAGE_FORMATION: '💍', MARRIAGE_CONFLICT: '💔',
    CAREER_RISE: '📈', CAREER_BLOCK: '📉',
    WEALTH_GAIN: '💰', WEALTH_LOSS: '💸',
    HEALTH_EVENT: '🏥', MIGRATION_EVENT: '🚚',
    PARENT_EVENT: '👴', SIBLING_EVENT: '🤝',
    LEGAL_CONFLICT: '⚖️', EXAM_CERTIFICATION: '🎓',
    PROPERTY_EVENT: '🏠', PREGNANCY_SIGNAL: '🤰',
    BIRTH_SIGNAL: '👶', REPUTATION_EVENT: '⭐',
    OTHER_EVENT: '📌',
  };
  return icons[type] ?? '📌';
}

/** 单条事件卡片 */
const EventCard: React.FC<{ event: EventWindow | FusedEventWindow; fused?: boolean }> = ({ event, fused }) => {
  const [expanded, setExpanded] = useState(false);
  const [showEvidence, setShowEvidence] = useState(false);
  // 兼容 FusedEventWindow 与 EventWindow
  const isFused = fused && 'fusedProbability' in event;
  const e = isFused ? (event as FusedEventWindow).eventWindow : (event as EventWindow);
  const prob = isFused ? (event as FusedEventWindow).fusedProbability : e.probability;
  const cv = isFused ? (event as FusedEventWindow).crossValidation : undefined;
  const vn = isFused ? (event as FusedEventWindow).validationNote : undefined;
  const risk = eventRiskLevel(prob);
  const color = getEventColor(e.eventType);
  const icon = getEventIcon(e.eventType);

  return (
    <div className="rounded-lg border border-theme bg-theme-inset/40 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center gap-2 px-2 py-1.5 hover:bg-white/5 transition-colors cursor-pointer text-left"
      >
        <span className="text-sm">{icon}</span>
        <span className="text-[11px] font-semibold text-slate-200 flex-1 truncate">
          {EVENT_TYPE_LABELS[e.eventType] ?? e.eventType}
        </span>
        <span className="text-[10px] text-slate-500">{e.year}{e.month ? `/${String(e.month).padStart(2,'0')}` : ''}{e.monthDay ? `-${String(e.monthDay).padStart(2,'0')}` : ''}</span>
        {/* 概率条 */}
        <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden shrink-0">
          <div className="h-full rounded-full transition-all" style={{ width: `${prob * 100}%`, backgroundColor: color }} />
        </div>
        <span className={`text-[10px] font-bold w-8 text-right ${
          risk === 'high' ? 'text-red-400' : risk === 'medium' ? 'text-amber-300' : 'text-slate-400'
        }`}>{Math.round(prob * 100)}%</span>
        {/* 显现档位徽标：关键=金色 / 引动=紫色；旧数据无 tier 按引动处理 */}
        {e.tier === 'key'
          ? <span className="text-[11px] px-1 rounded bg-amber-900/50 text-amber-400 border border-amber-700/60">关键</span>
          : <span className="text-[11px] px-1 rounded bg-indigo-900/40 text-indigo-300 border border-indigo-700/50">引动</span>}
        {cv && cv === 'multiple' && <span className="text-[11px] px-1 rounded bg-emerald-900/40 text-emerald-300">多系印证</span>}
        {cv && cv === 'conflict' && <span className="text-[11px] px-1 rounded bg-orange-900/40 text-orange-300">相抵</span>}
        {/* B1112：长驻星标注徽标（B1111 recurringStar——流年驻宫月度采样，非月度独立引动） */}
        {e.recurringStar && (
          <span className="text-[11px] px-1 rounded bg-teal-900/40 text-teal-300 border border-teal-800/60" title="主曜本年长驻同宫（流年级状态月度采样，果老「镇星二十八月一宫」）">
            长驻
          </span>
        )}
        {expanded ? <ChevronUp className="w-3 h-3 text-slate-500" /> : <ChevronDown className="w-3 h-3 text-slate-500" />}
      </button>
      {expanded && (
        <div className="px-2 pb-2 space-y-1.5 border-t border-theme/60 pt-1.5">
          {/* 条件说明 */}
          <div className="text-[10px] text-slate-300 leading-relaxed">{e.condition}</div>
          {vn && <div className="text-[10px] text-sky-300">{vn}</div>}
          {/* 体系来源徽标 */}
          <div className="flex flex-wrap gap-1">
            {e.sourceSystems.map(s => (
              <span key={s} className="text-[11px] px-1 rounded bg-slate-800 text-slate-300">{SYSTEM_LABELS[s] ?? '相关体系'}</span>
            ))}
          </div>
          {/* 证据链 */}
          <button
            type="button"
            onClick={() => setShowEvidence(v => !v)}
            className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <Info className="w-3 h-3" /> {showEvidence ? '收起' : '展开'}证据链（{e.evidence.length} 条）
          </button>
          {showEvidence && (
            <div className="max-h-32 overflow-y-auto space-y-0.5">
              {e.evidence.map((ev, i) => (
                <div key={i} className="text-[11px] text-slate-400 leading-relaxed">• {ev}</div>
              ))}
              {e.systemDetails?.map((sd, i) => (
                <div key={i} className="text-[11px] text-slate-500 mt-1">[{sd.system}] {sd.detail}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/** 事件筛选分类 → 明确事件类型集合（替代标签子串匹配，避免 官/病/学 永远为空） */
const EVENT_FILTER_CATEGORIES: Record<string, EventType[]> = {
  '婚': ['MARRIAGE_FORMATION', 'MARRIAGE_CONFLICT'],
  '财': ['WEALTH_GAIN', 'WEALTH_LOSS', 'PROPERTY_EVENT'],
  '官': ['CAREER_RISE', 'CAREER_BLOCK', 'REPUTATION_EVENT'],
  '病': ['HEALTH_EVENT', 'PREGNANCY_SIGNAL', 'PREGNANCY_STABILITY', 'PREGNANCY_LOSS', 'BIOCHEMICAL_PREGNANCY', 'BIRTH_SIGNAL', 'CHILD_RISK'],
  '迁': ['MIGRATION_EVENT', 'PROPERTY_EVENT'],
  '学': ['EXAM_CERTIFICATION'],
};

/** 事件时间轴主组件 */
export default function EventTimeline({ events, title, maxItems = 50, loadStep, fused = false, minProbability }: EventTimelineProps) {
  const [filter, setFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'prob' | 'year'>('prob');
  // 渐进加载：初始 maxItems 条，「显示更多」每次追加 loadStep（默认 maxItems）条，直至全量
  const step = loadStep ?? maxItems;
  const [visibleCount, setVisibleCount] = useState(maxItems);
  // events 换盘时重置渐进加载游标
  useEffect(() => { setVisibleCount(maxItems); }, [events, maxItems]);

  const filtered = events.filter(e => {
    const et = unwrap(e).eventType;
    if (filter === 'all') return true;
    const cat = EVENT_FILTER_CATEGORIES[filter];
    return cat ? cat.includes(et) : false;
  }).filter(e => {
    if (minProbability == null || minProbability <= 0) return true;
    const p = 'fusedProbability' in e ? (e as FusedEventWindow).fusedProbability : e.probability;
    // B534：方向轴对称显示门槛（0.45 ⟺ 强度 |p−0.5|≥0.05；凶向窗不再被单侧隐藏）
    return Math.abs(p - 0.5) >= 0.5 - minProbability;
  });

  // 修复 RC8 bug：先排序后截断（原实现先 slice 后 sort，晚年高概率事件被截）
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'prob') {
      const pa = 'fusedProbability' in a ? (a as FusedEventWindow).fusedProbability : a.probability;
      const pb = 'fusedProbability' in b ? (b as FusedEventWindow).fusedProbability : b.probability;
      return pb - pa;
    }
    const ay = unwrap(a).year, am = unwrap(a).month ?? 0;
    const by = unwrap(b).year, bm = unwrap(b).month ?? 0;
    return by - ay || bm - am;
  });

  // 渲染上限（非数量配额，仅防长列表渲染卡顿）
  // 域多样性配额（developer_note）：纯概率降序会让单一优势域（如八字婚恋窗）
  // 占满 maxItems，其它域（含婚恋在其它系）被挤到不可见（用户反馈「婚恋基本全空」）。
  // 同一事项域最多 3 席，超配额跳过；配额后不足 maxItems 再按序回填被挤掉的高概率条目。
  const DOMAIN_QUOTA = 3;
  const quotaKept: typeof sorted = [];
  const quotaDropped: typeof sorted = [];
  const domainCount = new Map<EventType, number>();
  for (const e of sorted) {
    const et = unwrap(e).eventType;
    const n = domainCount.get(et) ?? 0;
    if (n < DOMAIN_QUOTA) {
      domainCount.set(et, n + 1);
      quotaKept.push(e);
    } else {
      quotaDropped.push(e);
    }
  }
  // 渐进加载：配额保持全量列表（配额内先出、配额外回填在后，不在此截断），
  // 由 visibleCount 控制首屏展示量，「显示更多」逐步展开至全量
  const display = [...quotaKept, ...quotaDropped];

  // 渐进加载截取（在配额之后：先保证域多样性的 top-N 可见，剩余点击展开）
  const visible = display.slice(0, visibleCount);
  const hiddenCount = display.length - visible.length;

  // 按年分组（sortBy='year' 时）：组头显式标注公历年份，满足「明确标识每一年份」要求
  const yearGroups = sortBy === 'year'
    ? (() => {
        const g = new Map<number, typeof visible>();
        for (const e of visible) {
          const y = unwrap(e).year;
          if (!g.has(y)) g.set(y, []);
          g.get(y)!.push(e);
        }
        return [...g.entries()].sort((a, b) => b[0] - a[0]);
      })()
    : null;

  if (events.length === 0 || display.length === 0) {
    return (
      <div className="glass-card rounded-xl p-3">
        <div className="text-[11px] text-slate-500 text-center py-4">暂无事件触发</div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl p-2">
      <div className="flex items-center justify-between px-1 mb-1.5">
        <span className="text-xs font-semibold text-slate-200">{title ?? '📅 事件时间轴'}</span>
        <span className="text-[10px] text-slate-500">{events.length} 条</span>
      </div>
      {/* 筛选/排序 */}
      <div className="flex items-center gap-2 mb-1.5 px-1">
        <select
          value={filter}
          onChange={e => setFilter(e.target.value)}
          className="bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1.5 py-0.5 text-[10px] text-slate-300 outline-none"
        >
          <option value="all">全部事件</option>
          <option value="婚">💍 婚恋</option>
          <option value="财">💰 财运</option>
          <option value="官">📈 事业</option>
          <option value="病">🏥 健康</option>
          <option value="迁">🚚 迁移</option>
          <option value="学">🎓 学业</option>
        </select>
        <button
          type="button"
          onClick={() => setSortBy(s => s === 'prob' ? 'year' : 'prob')}
          className="text-[10px] px-1.5 py-0.5 rounded border border-[#2a2a4e] text-slate-400 hover:text-slate-200 cursor-pointer"
        >
          {sortBy === 'prob' ? '按概率' : '按年份'}
        </button>
        {sorted.length !== display.length && (
          <span className="text-[11px] text-slate-500">（筛选后 {display.length} 条 / 原始 {sorted.length} 条）</span>
        )}
      </div>
      {/* 事件列表：按年分组 或 平铺（渐进加载） */}
      <div className="space-y-1 max-h-96 overflow-y-auto">
        {yearGroups ? (
          yearGroups.map(([year, items]) => (
            <div key={year} className="space-y-1">
              <div className="sticky top-0 z-10 flex items-center gap-1.5 px-1 py-0.5 bg-[#0a0e1e]/95 backdrop-blur-sm border-b border-[#2a2a4e]/60">
                <span className="text-[11px] font-bold font-mono text-amber-300/90">{year}年</span>
                <span className="text-[11px] text-slate-500">{items.length} 条</span>
              </div>
              {items.map((ev, i) => <EventCard key={`${year}-${i}`} event={ev} fused={fused} />)}
            </div>
          ))
        ) : (
          visible.map((ev, i) => <EventCard key={i} event={ev} fused={fused} />)
        )}
      </div>
      {/* 渐进加载（平铺视图） */}
      {hiddenCount > 0 && !yearGroups && (
        <button
          type="button"
          onClick={() => setVisibleCount(c => c + step)}
          className="w-full mt-1.5 py-1.5 text-[10px] rounded border border-[#2a2a4e] text-indigo-300 hover:bg-indigo-950/40 cursor-pointer transition-colors"
        >
          显示更多（还有 {hiddenCount} 条，当前显示 {visible.length}/{display.length}）
        </button>
      )}
      {hiddenCount > 0 && yearGroups && (
        <button
          type="button"
          onClick={() => setVisibleCount(c => c + step)}
          className="w-full mt-1.5 py-1.5 text-[10px] rounded border border-[#2a2a4e] text-indigo-300 hover:bg-indigo-950/40 cursor-pointer transition-colors"
        >
          显示更多（还有 {hiddenCount} 条未展开）
        </button>
      )}
    </div>
  );
}