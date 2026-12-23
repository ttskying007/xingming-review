/**
 * TermKnowledgeCard.tsx — 风水术语知识弹卡（V1.2）
 *
 * 仿 CitationDetail 弹卡范式：术语名/别名/定义/吉凶断法/古籍出处/相关术语跳转。
 * 术语数据经动态 import 懒加载（fengshui-knowledge-data 独立 chunk）。
 *
 * 用法：面板挂载 <TermKnowledgeHost />（单点 1 行），任意处调用
 * emitTermClick(termId) 或点击带 data-fs-term 属性的元素即弹卡。
 */

import React, { useState, useEffect, useCallback } from 'react';
import { X, BookOpen, ArrowRight } from 'lucide-react';
import type { FengshuiTerm, FengshuiTermCategory } from '../../engine/fengshui/knowledge/types';
import { onTermClick, installTermLinkDelegation } from './fs_event_bus';

type KnowledgeModule = typeof import('../../engine/fengshui/knowledge/index');

let knowledgePromise: Promise<KnowledgeModule> | null = null;
/** 懒加载术语库（独立 chunk，只加载一次） */
function loadKnowledge(): Promise<KnowledgeModule> {
  if (!knowledgePromise) {
    knowledgePromise = import('../../engine/fengshui/knowledge/index');
  }
  return knowledgePromise;
}

const VERIFICATION_LABELS: Record<string, { label: string; cls: string }> = {
  verified_original: { label: '原文核实', cls: 'bg-green-900/40 text-green-300 border-green-500/30' },
  paraphrased: { label: '转述', cls: 'bg-yellow-900/40 text-yellow-300 border-yellow-500/30' },
  inferred: { label: '推断', cls: 'bg-orange-900/40 text-orange-300 border-orange-500/30' },
  modern_composition: { label: '现代编撰', cls: 'bg-red-900/40 text-red-300 border-red-500/30' },
};

const CATEGORY_LABELS: Record<FengshuiTermCategory, string> = {
  dragon: '龙法', sand: '砂法', water: '水法', xue: '穴法',
  bazhai: '八宅', xuankong: '玄空', liunian: '流年', form: '形法',
};

interface TermKnowledgeCardProps {
  termId: string;
  onClose: () => void;
  /** 相关术语跳转回调（切换弹卡内容） */
  onNavigate: (termId: string) => void;
}

export function TermKnowledgeCard({ termId, onClose, onNavigate }: TermKnowledgeCardProps) {
  const [term, setTerm] = useState<FengshuiTerm | null>(null);
  const [related, setRelated] = useState<FengshuiTerm[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadKnowledge().then((mod) => {
      if (cancelled) return;
      const t = mod.getTermById(termId) ?? null;
      setTerm(t);
      setRelated(
        t ? t.relatedTermIds.map((id) => mod.getTermById(id)).filter((x): x is FengshuiTerm => !!x) : [],
      );
      setLoading(false);
    }).catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [termId]);

  const verification = term ? (VERIFICATION_LABELS[term.sourceVerification] ?? VERIFICATION_LABELS.inferred) : null;

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[80vh] overflow-y-auto rounded-xl border border-[#2a2a4e] bg-[#0f172a] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {loading && (
          <div className="p-6 text-center text-[11px] text-slate-500">术语加载中...</div>
        )}
        {!loading && !term && (
          <div className="p-6 text-center text-[11px] text-slate-500">
            未找到术语（{termId}）
            <button onClick={onClose} className="block mx-auto mt-3 px-3 py-1 text-[10px] text-slate-400 border border-[#2a2a4e] rounded-lg hover:border-[#3a3a6e] cursor-pointer">关闭</button>
          </div>
        )}
        {!loading && term && (
          <>
            {/* 标题栏 */}
            <div className="sticky top-0 flex items-start gap-2 p-3 bg-[#0f172a] border-b border-[#1e1e3a]">
              <BookOpen className="w-4 h-4 mt-0.5 shrink-0 text-amber-400/70" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[14px] font-bold text-slate-100">{term.name}</span>
                  <span className="px-1.5 py-0.5 rounded text-[11px] bg-indigo-900/40 text-indigo-300 border border-indigo-500/30">
                    {CATEGORY_LABELS[term.category]}
                  </span>
                  {verification && (
                    <span className={`px-1.5 py-0.5 rounded text-[11px] border ${verification.cls}`}>
                      {verification.label}
                    </span>
                  )}
                </div>
                {term.aliases.length > 0 && (
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    别名：{term.aliases.join(' / ')}
                  </div>
                )}
              </div>
              <button onClick={onClose} className="shrink-0 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 space-y-2.5">
              {/* 定义 */}
              <div>
                <div className="text-[11px] text-amber-400/60 font-medium mb-0.5">释义</div>
                <p className="text-[12px] text-slate-200 leading-relaxed">{term.definition}</p>
              </div>

              {/* 吉凶断法 */}
              <div>
                <div className="text-[11px] text-emerald-400/60 font-medium mb-0.5">吉凶断法</div>
                <p className="text-[12px] text-slate-300 leading-relaxed">{term.judgement}</p>
              </div>

              {/* 出处 */}
              <div className="flex items-center gap-1.5 pt-1.5 border-t border-[#1a1a2e]">
                <span className="text-[11px] text-slate-500">出处：</span>
                <span className="text-[11px] text-slate-400" style={{ fontFamily: 'serif' }}>{term.source}</span>
              </div>

              {/* 相关术语 */}
              {related.length > 0 && (
                <div className="pt-1.5 border-t border-[#1a1a2e]">
                  <div className="text-[11px] text-slate-500 font-medium mb-1">相关术语</div>
                  <div className="flex flex-wrap gap-1.5">
                    {related.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => onNavigate(r.id)}
                        className="flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[10px] text-cyan-300 bg-cyan-900/20 border border-cyan-500/20 hover:border-cyan-500/50 transition-colors cursor-pointer"
                      >
                        {r.name}
                        <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * 术语弹卡宿主：订阅 fs:term-click 事件 + 安装 data-fs-term 事件委托。
 * 面板中挂载一次即可（<TermKnowledgeHost />）。
 */
export default function TermKnowledgeHost() {
  const [activeTermId, setActiveTermId] = useState<string | null>(null);

  useEffect(() => {
    const uninstallDelegation = installTermLinkDelegation();
    const offTermClick = onTermClick((termId) => setActiveTermId(termId));
    return () => {
      offTermClick();
      uninstallDelegation();
    };
  }, []);

  const handleClose = useCallback(() => setActiveTermId(null), []);

  if (!activeTermId) return null;
  return (
    <TermKnowledgeCard
      termId={activeTermId}
      onClose={handleClose}
      onNavigate={setActiveTermId}
    />
  );
}
