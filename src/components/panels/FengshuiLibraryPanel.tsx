/**
 * 风水古籍知识库面板
 *
 * 左侧：古籍目录树（按流派/source 分组，展开显示 chapter 列表）
 * 右侧：条文浏览 + 全文搜索 + sourceVerification 标注可视化
 * 分析结果中的古籍引用可跳转到对应条文
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  BookOpen,
  Search,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  X,
  Library,
  Filter,
} from 'lucide-react';
// 阶段2 W4：条文库改动态 import 懒加载（与 W5 鉴权下发共用同一接缝），仅保留类型依赖
import type { FengshuiPassage } from '../../engine/fengshui/passages/types';

// ─── 常量 ────────────────────────────────────────────────────────────────────

const SCHOOL_OPTIONS = [
  { value: '', label: '全部流派' },
  { value: '形势派', label: '形势派（峦头）' },
  { value: '理气派', label: '理气派' },
  { value: '玄空派', label: '玄空派' },
  { value: '八宅派', label: '八宅派' },
  { value: '三合派', label: '三合派' },
  { value: '三元派', label: '三元派' },
];

type VerificationLevel =
  | 'verified_original'
  | 'paraphrased'
  | 'inferred'
  | 'modern_composition'
  | 'ocr_imported';

const VERIFICATION_STYLES: Record<
  VerificationLevel,
  { bg: string; text: string; dot: string; label: string }
> = {
  verified_original: {
    bg: 'bg-emerald-900/40',
    text: 'text-emerald-300',
    dot: 'bg-emerald-400',
    label: '古籍原文',
  },
  paraphrased: {
    bg: 'bg-yellow-900/40',
    text: 'text-yellow-300',
    dot: 'bg-yellow-400',
    label: '现代释义',
  },
  inferred: {
    bg: 'bg-orange-900/40',
    text: 'text-orange-300',
    dot: 'bg-orange-400',
    label: '推演归纳',
  },
  modern_composition: {
    bg: 'bg-red-900/40',
    text: 'text-red-300',
    dot: 'bg-red-400',
    label: '现代创作',
  },
  ocr_imported: {
    bg: 'bg-orange-900/40',
    text: 'text-orange-300',
    dot: 'bg-orange-400',
    label: 'OCR待校（不参与评分）',
  },
};

// ─── 工具函数 ─────────────────────────────────────────────────────────────────

/** 从条文集合中提取某古籍下所有不重复的章节名 */
function getChapters(passages: FengshuiPassage[]): string[] {
  const set = new Set<string>();
  passages.forEach(p => {
    if (p.chapter) set.add(p.chapter);
  });
  return Array.from(set);
}

/** 高亮搜索词（不区分大小写） */
function highlightText(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const re = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  const parts = text.split(re);
  return parts.map((part, i) =>
    re.test(part) ? (
      <mark key={i} className="bg-amber-500/30 text-amber-200 rounded-sm px-0.5">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

// ─── 主组件 ───────────────────────────────────────────────────────────────────

export default function FengshuiLibraryPanel() {
  // 条文库懒加载（阶段2 W4）：面板挂载后动态 import，避免静态携带 6900+ 条 chunk
  const [passagesData, setPassagesData] = useState<{
    all: FengshuiPassage[];
    bySource: Record<string, FengshuiPassage[]>;
  } | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    // 统一经 passage_provider 取数：与引擎消费口径一致（含自定义条文注入）
    import('../../engine/fengshui/passages/passage_provider').then(mod => {
      if (cancelled) return;
      setPassagesData({ all: mod.getAllPassages(), bySource: mod.getPassagesBySource() });
    });
    return () => { cancelled = true; };
  }, []);
  const SOURCE_ORDER = useMemo(() => Object.keys(passagesData?.bySource ?? {}), [passagesData]);

  // 搜索 & 筛选
  const [searchQuery, setSearchQuery] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('');
  // 目录树展开状态：key = source, value = 是否展开
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  // 当前选中：source + chapter（可为空表示全部）
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  // 右侧展开详情的条文 ID
  const [expandedPassageId, setExpandedPassageId] = useState<string | null>(null);
  // 高亮跳转目标
  const [jumpTargetId, setJumpTargetId] = useState<string | null>(null);
  // 列表分页：一次最多渲染 100 条，避免 6900+ 条全量渲染长任务
  const PAGE_SIZE = 100;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // ── 过滤后条文 ──
  const filteredPassages = useMemo(() => {
    let result = passagesData?.all ?? [];
    if (selectedSource) {
      result = result.filter(p => p.source === selectedSource);
      if (selectedChapter) {
        result = result.filter(p => p.chapter === selectedChapter);
      }
    }
    if (schoolFilter) {
      result = result.filter(p => p.school === schoolFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        p =>
          p.text.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          (p.chapter && p.chapter.toLowerCase().includes(q)) ||
          (p.keywords && p.keywords.some(k => k.toLowerCase().includes(q))),
      );
    }
    return result;
  }, [passagesData, selectedSource, selectedChapter, schoolFilter, searchQuery]);

  // 筛选条件变化时重置分页（按结果集 id 哈希去重，防引用变化引发无限重置循环）
  const lastFilteredRef = React.useRef<string>('');
  React.useEffect(() => {
    const hash = `${filteredPassages.length}:${filteredPassages[0]?.id ?? ''}:${filteredPassages[filteredPassages.length - 1]?.id ?? ''}`;
    if (lastFilteredRef.current === hash) return;
    lastFilteredRef.current = hash;
    setVisibleCount(PAGE_SIZE);
  }, [filteredPassages]);

  const visiblePassages = useMemo(
    () => filteredPassages.slice(0, visibleCount),
    [filteredPassages, visibleCount],
  );

  // ── 目录树 toggle ──
  const toggleSource = useCallback((source: string) => {
    setExpandedSources(prev => ({ ...prev, [source]: !prev[source] }));
  }, []);

  const handleSourceClick = useCallback((source: string) => {
    setSelectedSource(prev => (prev === source ? null : source));
    setSelectedChapter(null);
    setExpandedPassageId(null);
  }, []);

  const handleChapterClick = useCallback((source: string, chapter: string) => {
    setSelectedSource(source);
    setSelectedChapter(prev => (prev === chapter ? null : chapter));
    setExpandedPassageId(null);
  }, []);

  /** 外部跳转到指定条文（供分析面板调用，暴露为 window 事件） */
  const handleJumpToPassage = useCallback((passageId: string) => {
    setJumpTargetId(passageId);
    setExpandedPassageId(passageId);
    // 目标不在已渲染分页内时扩大分页，保证 DOM 定位可达
    const idx = filteredPassages.findIndex(p => p.id === passageId);
    if (idx >= 0) setVisibleCount(c => (idx >= c ? idx + PAGE_SIZE : c));
    // 清除高亮 2 秒后
    setTimeout(() => setJumpTargetId(null), 2500);
  }, [filteredPassages]);

  // 全局事件监听（供其他面板触发跳转）
  React.useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.passageId) handleJumpToPassage(detail.passageId);
    };
    window.addEventListener('fengshui:jumpToPassage', handler);
    return () => window.removeEventListener('fengshui:jumpToPassage', handler);
  }, [handleJumpToPassage]);

  // ── 统计 ──
  const totalCount = passagesData?.all.length ?? 0;
  const filteredCount = filteredPassages.length;

  return (
    <div className="flex flex-col gap-4">
      {/* 顶部标题 + 搜索 + 筛选 */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Library className="w-5 h-5 text-amber-400" />
          <h2 className="text-base font-bold text-slate-200">风水古籍知识库</h2>
          <span className="text-[10px] text-slate-500 font-mono ml-2">
            {passagesData ? `共 ${totalCount} 条 · 当前 ${filteredCount} 条` : '条文库加载中…'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          {/* 搜索框 */}
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
            <input
              type="text"
              placeholder="搜索条文内容、编号、关键词…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-[#1a1a2e] border border-[#2a2a4e] rounded-lg pl-8 pr-8 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-amber-500/50 outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 流派筛选 */}
          <div className="relative">
            <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
            <select
              value={schoolFilter}
              onChange={e => setSchoolFilter(e.target.value)}
              className="bg-[#1a1a2e] border border-[#2a2a4e] rounded-lg pl-8 pr-4 py-2 text-xs text-slate-200 focus:border-amber-500/50 outline-none appearance-none cursor-pointer min-w-[140px]"
            >
              {SCHOOL_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 主体：左侧目录 + 右侧条文 */}
      <div className="flex flex-col md:flex-row gap-4">
        {/* ── 左侧：古籍目录树 ── */}
        <div className="w-full md:w-[30%] min-w-0">
          <div className="glass-card glow-border rounded-xl p-3 sticky top-4 max-h-[calc(100vh-220px)] overflow-y-auto custom-scrollbar">
            <div className="flex items-center gap-1.5 mb-3 pb-2 border-b border-[#1a1a3e]">
              <BookOpen className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-[11px] font-semibold text-slate-300">古籍目录</span>
              <button
                onClick={() => { setSelectedSource(null); setSelectedChapter(null); }}
                className={`ml-auto text-[10px] px-2 py-0.5 rounded-full cursor-pointer transition-colors ${
                  !selectedSource
                    ? 'bg-amber-600/30 text-amber-300'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                全部
              </button>
            </div>

            <ul className="flex flex-col gap-0.5">
              {SOURCE_ORDER.map(source => {
                const passages = passagesData!.bySource[source];
                const chapters = getChapters(passages);
                const isExpanded = expandedSources[source] ?? false;
                const isActive = selectedSource === source;
                const sourceCount = passages.length;

                return (
                  <li key={source}>
                    {/* 古籍名称行 */}
                    <div
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-colors text-xs ${
                        isActive
                          ? 'bg-amber-600/20 text-amber-200'
                          : 'text-slate-400 hover:bg-[#15152a] hover:text-slate-300'
                      }`}
                    >
                      <button
                        onClick={() => toggleSource(source)}
                        className="p-0.5 rounded hover:bg-[#2a2a4e] transition-colors shrink-0 cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3 h-3" />
                        ) : (
                          <ChevronRight className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        onClick={() => handleSourceClick(source)}
                        className="flex-1 text-left truncate cursor-pointer"
                      >
                        {source}
                      </button>
                      <span className="text-[11px] text-slate-600 font-mono shrink-0">
                        {sourceCount}
                      </span>
                    </div>

                    {/* 章节子列表 */}
                    {isExpanded && chapters.length > 0 && (
                      <ul className="ml-5 mt-0.5 flex flex-col gap-0.5 border-l border-[#1a1a3e] pl-2">
                        {chapters.map(ch => (
                          <li key={ch}>
                            <button
                              onClick={() => handleChapterClick(source, ch)}
                              className={`w-full text-left text-[11px] px-2 py-1 rounded-md cursor-pointer transition-colors truncate ${
                                selectedChapter === ch && selectedSource === source
                                  ? 'bg-amber-600/20 text-amber-300'
                                  : 'text-slate-500 hover:bg-[#15152a] hover:text-slate-300'
                              }`}
                            >
                              {ch}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* ── 右侧：条文列表 ── */}
        <div className="flex-1 min-w-0">
          {filteredPassages.length === 0 ? (
            <div className="glass-card glow-border rounded-xl p-10 text-center text-slate-500 text-sm">
              <BookOpen className="w-8 h-8 mx-auto mb-3 text-slate-600" />
              未找到匹配的条文，请调整搜索词或筛选条件。
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {visiblePassages.map(passage => {
                const isExpanded = expandedPassageId === passage.id;
                const isJumpTarget = jumpTargetId === passage.id;
                const vStyle = VERIFICATION_STYLES[passage.sourceVerification] ?? VERIFICATION_STYLES.inferred;

                return (
                  <div
                    key={passage.id}
                    id={`passage-${passage.id}`}
                    className={`glass-card rounded-xl transition-all ${
                      isJumpTarget
                        ? 'ring-2 ring-amber-400/70 glow-border'
                        : 'glow-border'
                    }`}
                  >
                    {/* 条文头部 */}
                    <button
                      onClick={() =>
                        setExpandedPassageId(prev =>
                          prev === passage.id ? null : passage.id,
                        )
                      }
                      className="w-full text-left p-3 cursor-pointer"
                    >
                      <div className="flex items-start gap-2">
                        {/* 编号 */}
                        <span className="text-[10px] font-mono text-slate-600 bg-[#0f0f23] px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                          {passage.id}
                        </span>

                        {/* 原文 */}
                        <p className="flex-1 text-xs text-slate-200 leading-relaxed line-clamp-3">
                          {highlightText(passage.text, searchQuery)}
                        </p>

                        {/* sourceVerification 标签 */}
                        <span
                          className={`shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${vStyle.bg} ${vStyle.text}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${vStyle.dot}`} />
                          {vStyle.label}
                        </span>
                      </div>

                      {/* 来源信息 */}
                      <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-500">
                        <span className="text-amber-400/70 font-medium">{passage.source}</span>
                        {passage.chapter && (
                          <span className="text-slate-600">· {passage.chapter}</span>
                        )}
                        {passage.school && (
                          <span className="bg-[#1a1a2e] px-1.5 py-0.5 rounded text-slate-500">
                            {passage.school}
                          </span>
                        )}
                        <span className="ml-auto">
                          {isExpanded ? (
                            <ChevronDown className="w-3 h-3 text-slate-600" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-slate-600" />
                          )}
                        </span>
                      </div>
                    </button>

                    {/* 展开详情 */}
                    {isExpanded && (
                      <div className="border-t border-[#1a1a3e] px-3 py-3 bg-[#0f0f23]/50">
                        {/* 完整原文 */}
                        <div className="mb-3">
                          <label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">
                            完整原文
                          </label>
                          <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                            {passage.text}
                          </p>
                        </div>

                        {/* 关键词 */}
                        {passage.keywords && passage.keywords.length > 0 && (
                          <div className="mb-3">
                            <label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">
                              关键词
                            </label>
                            <div className="flex flex-wrap gap-1">
                              {passage.keywords.map(kw => (
                                <button
                                  key={kw}
                                  onClick={() => setSearchQuery(kw)}
                                  className="px-2 py-0.5 bg-indigo-900/40 text-indigo-300 rounded-full text-[10px] hover:bg-indigo-800/50 cursor-pointer transition-colors"
                                >
                                  {kw}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* 元数据行 */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
                          <span>
                            来源：<span className="text-slate-300">{passage.source}</span>
                          </span>
                          {passage.chapter && (
                            <span>
                              章节：<span className="text-slate-300">{passage.chapter}</span>
                            </span>
                          )}
                          {passage.school && (
                            <span>
                              流派：<span className="text-slate-300">{passage.school}</span>
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            验证：
                            <span className={`${vStyle.text} font-medium`}>
                              {vStyle.label}
                            </span>
                            <span className={`w-1.5 h-1.5 rounded-full ${vStyle.dot}`} />
                          </span>
                        </div>

                        {/* 来源链接 */}
                        {passage.sourceUrl && (
                          <a
                            href={passage.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-[10px] text-indigo-400 hover:text-indigo-300 transition-colors"
                          >
                            <ExternalLink className="w-3 h-3" />
                            查看原文出处
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {filteredPassages.length > visibleCount && (
                <button
                  onClick={() => setVisibleCount(c => c + PAGE_SIZE * 2)}
                  className="glass-card glow-border rounded-xl p-3 text-center text-xs text-indigo-300 hover:text-indigo-200 cursor-pointer transition-colors"
                >
                  加载更多（已显示 {visibleCount} / {filteredPassages.length} 条）
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 底部图例 */}
      <div className="glass-card glow-border rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-4 text-[10px]">
          <span className="text-slate-400 font-medium">sourceVerification 标注说明：</span>
          {Object.entries(VERIFICATION_STYLES).map(([key, style]) => (
            <span key={key} className="flex items-center gap-1">
              <span className={`w-2 h-2 rounded-full ${style.dot}`} />
              <span className={style.text}>{style.label}</span>
              <span className="text-slate-600">({key})</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
