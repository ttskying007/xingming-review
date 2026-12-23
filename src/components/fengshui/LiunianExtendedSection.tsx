/**
 * 流年神煞扩展展示区（需求21 + 需求10缺口）
 *
 * 1. ExtendedShenshaSection：双流派流年神煞（林家六十四卦 + 颜氏三元九运飞星 + 贵人增强），
 *    消费 liunian_shensha_extended 引擎，与既有单流派结果并列展示（流派徽章标注来源）
 * 2. Liunian60YearTable：六十年神煞总表（LIUNIAN_60YEAR_TABLE），默认折叠 + 每页20年分页 + 当前年高亮
 */

import React, { useState, useMemo, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { analyzeExtendedLiunianShenshaByYear } from '../../engine/fengshui/yang/liunian_shensha_extended';
import type { HexagramEntry } from '../../engine/fengshui/yang/liunian_shensha_extended';
import { LIUNIAN_60YEAR_TABLE } from '../../engine/fengshui/yang';
import type { LiunianYearData } from '../../engine/fengshui/yang';

// ═══════════════════════════════════════
// 双流派流年神煞区块
// ═══════════════════════════════════════

const JIXIONG_STYLE: Record<HexagramEntry['jixiong'], string> = {
  ji: 'text-emerald-300 border-emerald-500/30 bg-emerald-900/20',
  ping: 'text-amber-300/80 border-amber-500/20 bg-amber-900/10',
  xiong: 'text-red-300 border-red-500/30 bg-red-900/20',
};

const JIXIONG_LABEL: Record<HexagramEntry['jixiong'], string> = { ji: '吉', ping: '平', xiong: '凶' };

/** 洛书九宫排布（行优先）：4 9 2 / 3 5 7 / 8 1 6 */
const LUOSHU_GRID = [4, 9, 2, 3, 5, 7, 8, 1, 6];

function SchoolBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-purple-500/40 bg-purple-900/30 text-purple-300 text-[11px] font-medium">
      {label}
    </span>
  );
}

export function ExtendedShenshaSection({ year, sitting, facing }: { year: number; sitting: string; facing: string }) {
  const ext = useMemo(() => {
    try {
      return analyzeExtendedLiunianShenshaByYear(year, sitting, facing);
    } catch {
      return null;
    }
  }, [year, sitting, facing]);

  if (!ext) return null;
  const { hexagramChart, flyingStarDecade, enhancedGuiRen } = ext;

  return (
    <div className="space-y-2">
      {/* 林家六十四卦排盘 */}
      {hexagramChart && (
        <div className="border border-[#2a2a4e] rounded-lg p-2 bg-[#0a0a1a]/50">
          <div className="flex items-center gap-1.5 mb-1">
            <SchoolBadge label="林家·六十四卦布煞" />
            <span className="text-[10px] text-slate-400">坐卦 {hexagramChart.sittingGua} · {hexagramChart.sittingHexagram}</span>
          </div>
          <p className="text-[11px] text-slate-500 mb-1.5">{hexagramChart.summary}</p>
          <div className="grid grid-cols-6 gap-1">
            {hexagramChart.entries.map(e => (
              <div
                key={e.mountain}
                title={`${e.hexagramName}（${e.period}运卦）· ${e.note}`}
                className={`rounded border px-1 py-0.5 text-center leading-tight ${JIXIONG_STYLE[e.jixiong]}`}
              >
                <div className="text-[10px] font-medium">{e.mountain}</div>
                <div className="text-[11px] opacity-80 truncate">{e.hexagramName}</div>
                <div className="text-[11px]">{e.period}运·{JIXIONG_LABEL[e.jixiong]}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 颜氏三元九运飞星九宫 */}
      {flyingStarDecade && (
        <div className="border border-[#2a2a4e] rounded-lg p-2 bg-[#0a0a1a]/50">
          <div className="flex items-center gap-1.5 mb-1">
            <SchoolBadge label="颜氏·三元九运飞星" />
            <span className="text-[10px] text-slate-400">{flyingStarDecade.period}运 · 年星{flyingStarDecade.centerYearStar}入中 · 五黄临{flyingStarDecade.wuhuangDirection}</span>
          </div>
          <p className="text-[11px] text-slate-500 mb-1.5">{flyingStarDecade.summary}</p>
          <div className="grid grid-cols-3 gap-1 max-w-[260px] mx-auto">
            {LUOSHU_GRID.map(palaceNo => {
              const p = flyingStarDecade.palaces.find(pp => pp.palace === palaceNo);
              if (!p) return <div key={palaceNo} />;
              const bad = p.jixiong.includes('凶');
              const good = p.jixiong.includes('吉');
              return (
                <div
                  key={palaceNo}
                  className={`rounded border px-1 py-1 text-center leading-tight ${
                    bad ? 'border-red-500/30 bg-red-900/15' : good ? 'border-emerald-500/30 bg-emerald-900/15' : 'border-[#2a2a4e] bg-[#12122a]'
                  }`}
                >
                  <div className="text-[11px] text-slate-500">{p.direction}宫</div>
                  <div className="text-[11px] font-bold text-slate-200">{p.combo}</div>
                  <div className={`text-[11px] ${bad ? 'text-red-300' : good ? 'text-emerald-300' : 'text-slate-400'}`}>{p.jixiong}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 贵人增强（禄马贵人） */}
      {enhancedGuiRen && (
        <div className="border border-[#2a2a4e] rounded-lg p-2 bg-[#0a0a1a]/50">
          <div className="flex items-center gap-1.5 mb-1">
            <SchoolBadge label="贵人增强" />
            {enhancedGuiRen.luMaJiaoHui && (
              <span className="px-1.5 py-0.5 rounded border border-emerald-500/40 bg-emerald-900/30 text-emerald-300 text-[11px]">✨ 禄马交汇</span>
            )}
          </div>
          <p className="text-[10px] text-slate-300">{enhancedGuiRen.description}</p>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════
// 六十年神煞总表
// ═══════════════════════════════════════

const PAGE_SIZE = 20;

export function Liunian60YearTable({ currentYear }: { currentYear: number }) {
  const [expanded, setExpanded] = useState(false);
  // 初始页定位到当前年所在页
  const [page, setPage] = useState(() => {
    const idx = LIUNIAN_60YEAR_TABLE.findIndex(d => d.year === currentYear);
    return idx >= 0 ? Math.floor(idx / PAGE_SIZE) : 0;
  });

  // currentYear（入住年）变化时重新定位高亮行所在页，避免高亮行移页后页码停留旧页
  useEffect(() => {
    const idx = LIUNIAN_60YEAR_TABLE.findIndex(d => d.year === currentYear);
    if (idx >= 0) setPage(Math.floor(idx / PAGE_SIZE));
  }, [currentYear]);

  const totalPages = Math.ceil(LIUNIAN_60YEAR_TABLE.length / PAGE_SIZE);
  const rows: LiunianYearData[] = useMemo(
    () => LIUNIAN_60YEAR_TABLE.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [page],
  );

  return (
    <div className="glass-card glow-border rounded-xl">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-2 cursor-pointer text-[12px] text-slate-300 hover:text-slate-200"
      >
        <span>六十年神煞总表 ({LIUNIAN_60YEAR_TABLE[0]?.year}–{LIUNIAN_60YEAR_TABLE[LIUNIAN_60YEAR_TABLE.length - 1]?.year})</span>
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>
      {expanded && (
        <div className="px-2 pb-2">
          <div className="overflow-x-auto">
            <table className="w-full text-[10px] border-collapse">
              <thead>
                <tr className="text-slate-500 border-b border-[#2a2a4e]">
                  <th className="py-1 px-1 text-left font-medium">年份</th>
                  <th className="py-1 px-1 text-left font-medium">干支</th>
                  <th className="py-1 px-1 text-left font-medium">太岁</th>
                  <th className="py-1 px-1 text-left font-medium">岁破</th>
                  <th className="py-1 px-1 text-left font-medium">三煞</th>
                  <th className="py-1 px-1 text-center font-medium">年星</th>
                  <th className="py-1 px-1 text-left font-medium">五黄</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(d => {
                  const isCurrent = d.year === currentYear;
                  return (
                    <tr
                      key={d.year}
                      className={`border-b border-[#1a1a35] ${
                        isCurrent ? 'bg-emerald-900/30 text-emerald-200' : 'text-slate-400 hover:bg-[#1a1a2e]'
                      }`}
                    >
                      <td className="py-0.5 px-1">{d.year}{isCurrent && ' ◀'}</td>
                      <td className="py-0.5 px-1">{d.ganzhi}</td>
                      <td className="py-0.5 px-1">{d.taisuiFang}</td>
                      <td className="py-0.5 px-1 text-red-300/80">{d.suipoFang}</td>
                      <td className="py-0.5 px-1 text-orange-300/80">{d.sanshaFang.join('')}</td>
                      <td className="py-0.5 px-1 text-center">{d.yearFlyingStar}</td>
                      <td className="py-0.5 px-1 text-amber-300/80">{d.wuhuangFang}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* 分页控制 */}
          <div className="flex items-center justify-center gap-2 mt-1.5">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="px-2 py-0.5 rounded border border-[#2a2a4e] text-[10px] text-slate-400 hover:text-slate-200 disabled:opacity-30 cursor-pointer"
            >
              上一页
            </button>
            <span className="text-[10px] text-slate-500">{page + 1} / {totalPages}</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="px-2 py-0.5 rounded border border-[#2a2a4e] text-[10px] text-slate-400 hover:text-slate-200 disabled:opacity-30 cursor-pointer"
            >
              下一页
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
