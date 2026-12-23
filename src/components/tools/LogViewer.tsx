/**
 * 日志查看器 — 浮动面板
 *
 * 功能：
 * - 按 4 个级别（DEBUG/INFO/WARN/ERROR）过滤查看
 * - 关键字搜索
 * - 实时刷新（订阅 logger）
 * - 导出为 .log 文本文件 / 清空
 *
 * 架构位置：src/components/tools/LogViewer.tsx
 */

import { useState, useEffect, useMemo, useRef } from 'react';
import { X, Download, Trash2, ScrollText } from 'lucide-react';
import { logger, LogLevel, LOG_LEVEL_NAMES, type LogEntry } from '../../utils/logger';
import { localFileStamp } from '../../utils/local_time';   // B5100

const LEVEL_STYLE: Record<LogLevel, { label: string; text: string; bg: string; dot: string }> = {
  [LogLevel.DEBUG]: { label: '调试', text: 'text-slate-400', bg: 'bg-slate-700/50', dot: '#94a3b8' },
  [LogLevel.INFO]: { label: '信息', text: 'text-sky-300', bg: 'bg-sky-900/40', dot: '#38bdf8' },
  [LogLevel.WARN]: { label: '警告', text: 'text-amber-300', bg: 'bg-amber-900/40', dot: '#fbbf24' },
  [LogLevel.ERROR]: { label: '错误', text: 'text-red-400', bg: 'bg-red-900/40', dot: '#f87171' },
};

const ALL_LEVELS = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARN, LogLevel.ERROR];

export default function LogViewer({ onClose }: { onClose: () => void }) {
  const [activeLevels, setActiveLevels] = useState<Set<LogLevel>>(new Set(ALL_LEVELS));
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0); // 触发重渲染
  const listRef = useRef<HTMLDivElement>(null);
  const autoScrollRef = useRef(true);

  // 订阅日志更新
  useEffect(() => {
    const unsub = logger.subscribe(() => setVersion(v => v + 1));
    return unsub;
  }, []);

  const counts = useMemo(() => logger.getCounts(), [version]);
  const logs = useMemo<LogEntry[]>(
    () => logger.getLogs({ levels: [...activeLevels], module: keyword || undefined, limit: 400 }),
    [activeLevels, keyword, version],
  );

  // 新日志到达时自动滚到底部
  useEffect(() => {
    if (autoScrollRef.current && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [logs.length]);

  const toggleLevel = (lv: LogLevel) => {
    setActiveLevels(prev => {
      const next = new Set(prev);
      if (next.has(lv)) next.delete(lv); else next.add(lv);
      return next;
    });
  };

  const handleExport = () => {
    const blob = new Blob([logger.exportText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xmsy_logs_${localFileStamp()}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-[min(760px,92vw)] h-[min(560px,85vh)] bg-[#12122a] border border-[#2a2a4e] rounded-xl shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* 标题栏 */}
        <div className="flex items-center gap-2 px-3 py-2 border-b border-[#2a2a4e] shrink-0">
          <ScrollText className="w-4 h-4 text-amber-400" />
          <span className="text-sm font-bold text-slate-200">系统日志</span>
          <span className="text-[10px] text-slate-500">共 {logs.length} 条（存储上限 800）</span>
          <div className="ml-auto flex items-center gap-1.5">
            <button
              onClick={handleExport}
              className="flex items-center gap-1 px-2 py-1 rounded text-[10px] text-slate-300 hover:bg-slate-700/60 border border-[#2a2a4e]"
              title="导出日志文件"
            >
              <Download className="w-3 h-3" /> 导出
            </button>
            <button
              onClick={() => logger.clear()}
              className="flex items-center gap-1 px-2 py-1 rounded text-[10px] text-red-400 hover:bg-red-900/40 border border-[#2a2a4e]"
              title="清空全部日志"
            >
              <Trash2 className="w-3 h-3" /> 清空
            </button>
            <button onClick={onClose} className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-700/60">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 过滤栏：4 级别 + 关键字 */}
        <div className="flex items-center gap-1.5 px-3 py-2 border-b border-[#2a2a4e] shrink-0 flex-wrap">
          {ALL_LEVELS.map(lv => {
            const st = LEVEL_STYLE[lv];
            const on = activeLevels.has(lv);
            return (
              <button
                key={lv}
                onClick={() => toggleLevel(lv)}
                className={`flex items-center gap-1 px-2 py-1 rounded-full text-[10px] border transition-colors ${
                  on ? `${st.bg} ${st.text} border-current/40` : 'text-slate-600 border-[#2a2a4e] hover:text-slate-400'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: on ? st.dot : '#475569' }} />
                {st.label} {LOG_LEVEL_NAMES[lv]}
                <span className="opacity-70">({counts[lv]})</span>
              </button>
            );
          })}
          <input
            value={keyword}
            onChange={e => setKeyword(e.target.value)}
            placeholder="搜索模块/内容…"
            className="ml-auto w-40 bg-slate-900/60 border border-[#2a2a4e] rounded px-2 py-1 text-[10px] text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
          />
        </div>

        {/* 日志列表 */}
        <div
          ref={listRef}
          className="flex-1 overflow-y-auto px-2 py-1.5 font-mono text-[10px] leading-relaxed"
          onScroll={e => {
            const el = e.currentTarget;
            autoScrollRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          }}
        >
          {logs.length === 0 ? (
            <div className="flex items-center justify-center h-full text-slate-600 text-xs">暂无日志</div>
          ) : (
            logs.map(e => {
              const st = LEVEL_STYLE[e.level];
              const t = new Date(e.time).toLocaleTimeString('zh-CN', { hour12: false });
              return (
                <div key={e.id} className="flex gap-1.5 px-1.5 py-0.5 rounded hover:bg-slate-800/50 items-baseline">
                  <span className="text-slate-600 shrink-0">{t}</span>
                  <span className={`shrink-0 w-11 text-center rounded ${st.bg} ${st.text}`}>{LOG_LEVEL_NAMES[e.level]}</span>
                  <span className="text-purple-400/80 shrink-0">[{e.module}]</span>
                  <span className={`${st.text} break-all`}>{e.message}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
