/**
 * 阳宅右侧浮动结果面板（阶段2 W4 瘦身：自 FengshuiYangPanel.tsx JSX 原样平移）
 * 流派总览 / 可视化图 / 结果卡 / 古籍引用与判据 / 事件验证 / 概览仪表盘 /
 * 宅运·房间·楼层·命宅 / 三要 / 外煞 / 流年 / 保存与导出。
 * 面板私有 UI 状态（折叠、宽度拖拽、展开索引、保存列表）随 JSX 下沉。
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { isDimensionScored } from '../../../engine/fengshui/passage_rule_engine';
import { ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Save, FolderOpen } from 'lucide-react';
import { SCHOOL_NAMES } from '../../../engine/fengshui/constants';
import type { FengshuiSchool, KinshipInfo, HistoricalEvent, FengshuiReport } from '../../../engine/fengshui/types';
import FlyingStarGrid from '../../visualizations/FlyingStarGrid';
import BazhaiGrid from '../../visualizations/BazhaiGrid';
// B3856：宅盘速览（坐向/宅卦/命卦/河洛卦线）—— 这些字段此前只在流派「通用表格」里可见
import { buildYangCoreSummary } from './yang_core_summary';
import FengshuiLiunianOverlay from '../../visualizations/FengshuiLiunianOverlay';
import { validateEventsAgainstFengshui, identifyWaisha, getHuajieMethod } from '../../../engine/fengshui/yang';
import { ExtendedShenshaSection, Liunian60YearTable } from '../../fengshui/LiunianExtendedSection';
import type { EventValidationResult } from '../../../engine/fengshui/yang/event_validation';
import { buildFengshuiSectionBlocks } from '../../../utils/report_section_content';
import { buildSelfContainedHtml } from '../../../utils/report_html';
import FengshuiDashboard, { buildXuankongPatternTags, buildDayHourTags } from '../../visualizations/FengshuiDashboard';
import type { DashboardPattern } from '../../visualizations/FengshuiDashboard';
import LegendPanel from '../../visualizations/LegendPanel';
import CitationDetail from '../../visualizations/CitationDetail';
import { collectAllCitations } from '../../../engine/fengshui/citation_resolver';
import { SchoolVisualCard, ResultCard } from './YangResultCards';
import type { YangDerived } from './useYangDerived';
import { formatScoreDelta, hasScoreDelta } from '../../../utils/score_delta'; // B5628

interface YangResultsPanelProps {
  report: FengshuiReport;
  derived: YangDerived;
  selectedSchools: FengshuiSchool[];
  activeTab: FengshuiSchool;
  setActiveTab: (school: FengshuiSchool) => void;
  moveInYear: number;
  degree: number;
  sitting: string;
  facing: string;
  selectedPoint: [number, number] | null;
  kinshipInfo: KinshipInfo;
  historicalEvents: HistoricalEvent[];
  // 载入已存分析时回写主面板状态
  setSelectedPoint: (p: [number, number]) => void;
  setSitting: (s: string) => void;
  setFacing: (f: string) => void;
  setDegree: (d: number) => void;
  setKinshipInfo: React.Dispatch<React.SetStateAction<KinshipInfo>>;
  setHistoricalEvents: React.Dispatch<React.SetStateAction<HistoricalEvent[]>>;
}

export default function YangResultsPanel({
  report, derived, selectedSchools, activeTab, setActiveTab,
  moveInYear, degree, sitting, facing, selectedPoint,
  kinshipInfo, historicalEvents,
  setSelectedPoint, setSitting, setFacing, setDegree, setKinshipInfo, setHistoricalEvents,
}: YangResultsPanelProps) {
  const {
    osmFailed, xingjiaTags, dayHourFeixing, dutianSha, yangMapAnnotations,
    liushiTags, activeResult, flyingStarChart, bazhaiChart, doorDir, masterDir, stoveDir,
    liunianData, zhaiyunResult, roomsResult, floorsResult, baziResult,
  } = derived;
  const [showPassages, setShowPassages] = useState(false);
  const [showPassageEvidence, setShowPassageEvidence] = useState(false);
  const [showLiunian, setShowLiunian] = useState(false);
  const [expandedEventIdx, setExpandedEventIdx] = useState<number | null>(null);
  const [resultPanelWidth, setResultPanelWidth] = useState(280);
  const [resultPanelCollapsed, setResultPanelCollapsed] = useState(false);
  const dividerDraggingRef = useRef(false);
  const [saveName, setSaveName] = useState('');
  const [savedList, setSavedList] = useState<{ key: string; name: string; time: string }[]>(() => {
    if (typeof window === 'undefined') return [];
    const keys = Object.keys(localStorage).filter(k => k.startsWith('fengshui_saved_'));
    return keys.map(k => {
      try {
        const d = JSON.parse(localStorage.getItem(k) || '{}');
        return { key: k, name: d.name || '未命名', time: d.timestamp || '' };
      } catch { return { key: k, name: '未命名', time: '' }; }
    }).sort((a, b) => b.time.localeCompare(a.time));
  });
  const [showSavedList, setShowSavedList] = useState(false);

  const handleDividerMouseDown = useCallback(() => {
    dividerDraggingRef.current = true;
    if (typeof document !== 'undefined') {
      document.body.style.cursor = 'ew-resize';
      document.body.style.userSelect = 'none';
    }
  }, []);

  const handleDividerMouseMove = useCallback((clientX: number) => {
    if (!dividerDraggingRef.current) return;
    const minWidth = 200;
    const maxWidth = 600;
    const newWidth = Math.max(minWidth, Math.min(maxWidth, window.innerWidth - clientX - 24));
    setResultPanelWidth(newWidth);
  }, []);

  const handleDividerMouseUp = useCallback(() => {
    dividerDraggingRef.current = false;
    if (typeof document !== 'undefined') {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => handleDividerMouseMove(e.clientX);
    const onMouseUp = () => handleDividerMouseUp();
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, [handleDividerMouseMove, handleDividerMouseUp]);

  return (
    <div
      className="relative flex flex-col rounded-xl overflow-hidden"
      style={{
        background: 'rgba(10,10,26,0.90)',
        backdropFilter: 'blur(8px)',
        border: '1px solid rgba(42,42,78,0.6)',
        width: resultPanelCollapsed ? 44 : resultPanelWidth,
        maxHeight: '50vh',
        transition: dividerDraggingRef.current ? 'none' : 'width 0.2s ease',
      }}
    >
      {!resultPanelCollapsed && (
        <div
          onMouseDown={handleDividerMouseDown}
          className="absolute top-0 left-0 h-full w-2 cursor-ew-resize z-10 hover:bg-amber-500/20"
          title="拖动调整面板宽度"
        />
      )}
      <div className="flex items-center px-2.5 py-2 border-b border-theme shrink-0">
        {!resultPanelCollapsed && <span className="text-xs text-slate-300 font-medium mr-auto">分析结果</span>}
        <button
          onClick={() => setResultPanelCollapsed(v => !v)}
          className="p-0.5 rounded hover:bg-theme-inset text-slate-400 hover:text-slate-200 cursor-pointer"
          title={resultPanelCollapsed ? '展开结果面板' : '折叠结果面板'}
        >
          {resultPanelCollapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        {!resultPanelCollapsed && (
          <div className="flex gap-1 ml-2">
            {selectedSchools.map(school => (
              <button
                key={school}
                onClick={() => setActiveTab(school)}
                className={`px-1.5 py-0.5 rounded text-[11px] whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === school
                    ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40'
                    : 'bg-theme-inset text-slate-400 border border-theme hover:text-slate-300'
                }`}
              >
                {SCHOOL_NAMES[school] || school}
              </button>
            ))}
          </div>
        )}
      </div>

      {!resultPanelCollapsed && (
        <div className="flex-1 overflow-y-auto max-h-full p-2.5 space-y-2" style={{ maxHeight: 'calc(100vh - 200px)' }}>
          {report.results.length > 1 && (
            <div className="glass-card glow-border rounded-xl p-2">
              <h3 className="text-[12px] text-slate-300 font-medium mb-1.5">流派总览 ({report.results.length}个)</h3>
              {/**
                * B5638 —— 用户 P1：「三流派总览分数差很大（八宅36/玄空57/河洛75），但没解释为什么」。
                * 一句话讲清：三派**判据体系与权重都不同**，分数不可横比（同阴宅"多套总分"同族问题）。
                */}
              <div className="text-[10px] text-slate-500 mb-1.5 leading-tight" data-testid="yang-school-score-note">
                三派判据与权重不同（八宅=宅命相配/游星；玄空=元运飞星/山向挨星；河洛=卦气数理），
                <span className="text-amber-400/80">分数不可横向比较</span>，请按同一流派纵向看趋势。
              </div>
              <div className="grid grid-cols-3 gap-1">
                {report.results.map((r) => (
                  <button
                    key={r.school}
                    onClick={() => setActiveTab(r.school)}
                    className={`rounded-lg p-1.5 text-center cursor-pointer transition-colors ${
                      activeTab === r.school
                        ? 'bg-amber-600/20 border border-amber-500/40'
                        : 'bg-theme-inset border border-theme hover:border-slate-600'
                    }`}
                  >
                    <div className="text-[11px] text-slate-400 truncate">{r.schoolName}</div>
                    <div className={`text-[12px] font-bold ${r.score >= 70 ? 'text-green-400' : r.score >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>{r.score}</div>
                    <div className="flex gap-0.5 justify-center mt-0.5">
                      {/* B4823：title 只列前 2 项 —— 带上「等 N 项」总数（B4815 标记形状） */}
                      {r.auspicious.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-green-500" title={`吉: ${r.auspicious.slice(0, 2).join(',')}${r.auspicious.length > 2 ? ` 等 ${r.auspicious.length} 项` : ''}`} />}
                      {r.inauspicious.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-red-500" title={`凶: ${r.inauspicious.slice(0, 2).join(',')}${r.inauspicious.length > 2 ? ` 等 ${r.inauspicious.length} 项` : ''}`} />}
                    </div>
                  </button>
                ))}
              </div>
              {/* B5668：五维分离（方向/强度/完整度/来源/冲突）—— 分数不再独自承担语义 */}
              {report.schoolDimensions?.length ? (
                <div className="mt-1.5 overflow-x-auto" data-testid="yang-school-dimensions">
                  <table className="w-full text-[10px] font-mono border-collapse">
                    <thead>
                      <tr className="text-slate-500">
                        <th className="text-left font-normal px-1 py-0.5">流派</th>
                        <th className="text-left font-normal">方向</th>
                        <th className="text-right font-normal">强度</th>
                        <th className="text-left font-normal">数据</th>
                        <th className="text-left font-normal">来源</th>
                        <th className="text-left font-normal">冲突</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.schoolDimensions.map((d) => (
                        <tr key={d.school} className="border-t border-slate-800/60">
                          <td className="px-1 py-0.5 text-slate-300 truncate max-w-[72px]">{d.schoolName}</td>
                          <td className={d.direction === 'auspicious' ? 'text-green-400' : d.direction === 'inauspicious' ? 'text-red-400' : d.direction === 'mixed' ? 'text-amber-400' : 'text-slate-500'}>
                            {d.direction === 'auspicious' ? '吉' : d.direction === 'inauspicious' ? '凶' : d.direction === 'mixed' ? '吉凶并见' : '未判定'}
                          </td>
                          <td className="text-right text-slate-300">{d.strength}</td>
                          <td className={d.dataCompleteness === 'complete' ? 'text-slate-300' : d.dataCompleteness === 'partial' ? 'text-amber-400' : 'text-red-400'}>
                            {d.dataCompleteness === 'complete' ? '完整' : d.dataCompleteness === 'partial' ? '部分' : '缺'}
                          </td>
                          <td className="text-slate-500">{d.sourceLevel === 'unknown' ? '未知' : d.sourceLevel === 'verified_original' ? '原文校验' : d.sourceLevel === 'paraphrased' ? '转述' : d.sourceLevel === 'inferred' ? '推断' : d.sourceLevel === 'modern_composition' ? '现代' : '外推'}</td>
                          <td className={d.conflictWith.length ? 'text-amber-400' : 'text-slate-600'}>{d.conflictWith.length ? d.conflictWith.join('、') : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="text-[11px] text-slate-500 mt-0.5">强度=距中性 50 的距离（不是概率）；权重 0 的流派已关闭</div>
                </div>
              ) : null}
            </div>
          )}

          {activeResult && (
            <div className="glass-card glow-border rounded-xl p-2">
              <h3 className="text-[12px] text-slate-300 font-medium mb-1.5 text-center">
                {activeTab === 'bazhai' ? '八宅游星图' : activeTab === 'xuankong' ? '飞星九宫格' : `${SCHOOL_NAMES[activeTab]}分析`}
              </h3>
              <div className="flex justify-center overflow-hidden" style={{ maxWidth: '100%' }}>
                {activeTab === 'bazhai' ? (
                  <>
                    <BazhaiGrid chart={bazhaiChart} size={180} doorDirection={doorDir} masterDirection={masterDir} stoveDirection={stoveDir} />
                    {/* B4072：三要未采集时必须说明 —— 否则盘上没有「主/灶」标记，用户分不清"没采集"与"没有主/灶" */}
                    {!doorDir && !masterDir && !stoveDir && (
                      <div className="text-[11px] text-slate-500 mt-1 text-center" data-testid="bazhai-sanyao-uncollected">
                        未采集「门主灶」方位（左侧输入区可选填）—— 盘面仅显示坐向与游星
                      </div>
                    )}
                  </>
                ) : activeTab === 'xuankong' ? (
                  <FlyingStarGrid chart={flyingStarChart} size={180} optionalYear={moveInYear} />
                ) : (
                  <SchoolVisualCard result={activeResult} school={activeTab} />
                )}
              </div>
            </div>
          )}

          {activeResult && <ResultCard result={activeResult} />}

          {(() => {
            const allCitations = collectAllCitations(report.results);
            const hasCitations = allCitations.length > 0;
            const hasAncientRefs = !!(report.ancientReferences && report.ancientReferences.length > 0);
            if (!hasCitations && !hasAncientRefs) return null;
            const totalCount = hasCitations ? allCitations.length : (report.ancientReferences?.length || 0);
            return (
              <div className="glass-card glow-border rounded-xl">
                <button
                  onClick={() => setShowPassages(!showPassages)}
                  className="w-full flex items-center justify-between p-2 cursor-pointer text-[12px] text-slate-300 hover:text-slate-200"
                >
                  <span>古籍引用 ({totalCount})</span>
                  {showPassages ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                {showPassages && (
                  <div className="px-2 pb-2">
                    {hasCitations ? (
                      <CitationDetail citations={allCitations} maxInitialShow={5} />
                    ) : (
                      <div className="space-y-0.5">
                        {report.ancientReferences!.map((ref, i) => (
                          <div key={i} className="text-[12px] text-slate-400 border-l-2 border-amber-500/30 pl-1.5 py-0.5">{ref}</div>
                        ))}
                        {report.results.map(r =>
                          r.passages?.map((p, j) => (
                            <div key={`${r.school}-${j}`} className="text-[12px] text-slate-500 border-l-2 border-slate-600/30 pl-1.5 py-0.5">[{SCHOOL_NAMES[r.school]}] {p}</div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* 古籍判据 — 条文规则触发证据链 */}
          {report.passageEvidence && report.passageEvidence.length > 0 && (
            <div className="glass-card glow-border rounded-xl">
              <button
                onClick={() => setShowPassageEvidence(!showPassageEvidence)}
                className="w-full flex items-center justify-between p-2 cursor-pointer text-[12px] text-slate-300 hover:text-slate-200"
              >
                <span className="flex items-center gap-1">
                  <span className="text-amber-400">⚖</span>
                  古籍判据 ({report.passageEvidence.length})
                  {/* B5628：残差（|x|<0.05）不再显示「+0.0分」 */}
                  {hasScoreDelta(report.passageScoreAdjustment) && (
                    <span className={`ml-1 text-[10px] px-1.5 py-0.5 rounded ${Number(report.passageScoreAdjustment) > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                      {formatScoreDelta(report.passageScoreAdjustment)}分
                    </span>
                  )}
                </span>
                {showPassageEvidence ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              {showPassageEvidence && (
                <div className="px-2 pb-2 space-y-1.5">
                  {report.passageEvidence.map((ev: any, i: number) => (
                    <div key={i} className="bg-theme-card rounded-lg border border-theme p-2">
                      <div className="flex items-center gap-1.5 mb-1">
                        {/*
                          B4864 —— **阳宅计分只采用「综合(overall)」维度**（`calculateYangAdjustment`
                          只累加 `dimension === 'overall'` 的 delta）。此前这里对**每条**都显示
                          红/绿的 `+5`/`-3`，用户会读成"这条朝向条文给我加了 5 分"，
                          实际它对总分**零影响**（那些维度只在阴宅 `applyPassageEvidenceToScores` 里生效）。
                          改为：非 overall 的显示灰色「引据」+ title 说明；overall 仍显示分数。
                        */}
                        {isDimensionScored(ev.dimension, 'yang') ? (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${ev.scoreDelta > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}
                            title="综合维度：该分值已计入总评（`calculateYangAdjustment`）"
                          >
                            {ev.scoreDelta > 0 ? '+' : ''}{ev.scoreDelta}
                          </span>
                        ) : (
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-500/20 text-slate-400"
                            title={`引据（不参与阳宅计分）：阳宅总分只采用「综合」维度条文；本条的${ev.dimension === 'dragon' ? '龙脉' : ev.dimension === 'sand' ? '砂手' : ev.dimension === 'water' ? '水法' : ev.dimension === 'xue' ? '穴场' : '朝向'}判断用于阴宅，此处仅作古籍依据展示`}
                            data-testid="yang_passage_evidence_ref"
                          >
                            引据
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400">{ev.dimension === 'dragon' ? '龙脉' : ev.dimension === 'sand' ? '砂手' : ev.dimension === 'water' ? '水法' : ev.dimension === 'xue' ? '穴场' : ev.dimension === 'facing' ? '朝向' : '综合'}</span>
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
          )}

          {/* 事件验证区块 */}
          {historicalEvents.length > 0 && (() => {
            const validations: EventValidationResult[] = validateEventsAgainstFengshui(historicalEvents, report, moveInYear);
            const GRADE_COLORS: Record<string, string> = {
              A: 'bg-emerald-500', B: 'bg-blue-500', C: 'bg-yellow-500', D: 'bg-orange-500', F: 'bg-red-500'
            };
            return (
              <div className="glass-card glow-border rounded-xl p-2.5">
                <h3 className="text-[12px] text-slate-300 font-medium mb-1.5">📝 事件验证 ({validations.length}条)</h3>
                <div className="space-y-1.5">
                  {validations.map((v, i) => (
                    <div key={i} className="bg-theme-inset rounded-lg p-2 border border-theme">
                      <div
                        className="flex items-center gap-1.5 cursor-pointer"
                        onClick={() => setExpandedEventIdx(expandedEventIdx === i ? null : i)}
                      >
                        <span className="text-[10px] text-amber-400 font-medium">{v.event.year}</span>
                        <span className="text-[10px] text-slate-500">[{v.event.eventType}]</span>
                        <span className={`text-[11px] font-bold text-white px-1.5 py-0.5 rounded-full ${GRADE_COLORS[v.grade]}`}>{v.grade}</span>
                        <span className="text-[10px] text-slate-300 flex-1 truncate">{v.event.description}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">{(v.score * 100).toFixed(0)}%</span>
                        {expandedEventIdx === i
                          ? <ChevronUp className="w-3 h-3 text-slate-500" />
                          : <ChevronDown className="w-3 h-3 text-slate-500" />}
                      </div>
                      {expandedEventIdx === i && (
                        <div className="mt-1.5 space-y-1 border-t border-theme pt-1.5">
                          {v.evidenceSteps.map((step, si) => (
                            <div key={si} className="text-[10px]">
                              <div className="flex items-center gap-1">
                                <span className="text-amber-400 font-medium shrink-0">{step.step}</span>
                                <span className={`px-1 rounded text-[11px] font-bold ${
                                  step.score >= 0.7 ? 'text-emerald-400 bg-emerald-900/30' :
                                  step.score >= 0.4 ? 'text-yellow-400 bg-yellow-900/30' :
                                  'text-red-400 bg-red-900/30'
                                }`}>{(step.score * 100).toFixed(0)}</span>
                              </div>
                              <div className="text-slate-400 pl-1.5 mt-0.5 leading-relaxed">{step.finding}</div>
                            </div>
                          ))}
                          {v.reasoningChain.length > 0 && (
                            <div className="text-[11px] text-slate-500 pl-1.5 border-l-2 border-amber-500/30 mt-1">
                              {v.reasoningChain.map((r, ri) => <div key={ri}>{r}</div>)}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* V1.5 风水概览仪表盘 + 风水图例（不再以 report 为门槛：形家/六事/日时飞星预分析即可见） */}
          {(report || xingjiaTags.length > 0 || liushiTags.length > 0 || (selectedPoint && dayHourFeixing)) && (
            <>
              {osmFailed && selectedPoint && (
                <p className="text-[10px] text-amber-400/80">⚠ 周边环境数据不可用，形家分析已跳过</p>
              )}
              <FengshuiDashboard
                title={report ? '阳宅概览' : '阳宅概览（预分析）'}
                scores={(report?.results.slice(0, 8) ?? []).map(r => ({ label: r.schoolName, score: r.score }))}  // trunc-ok: 图表采样最多 8 个系列（全量流派在下方列表里逐条渲染）
                patterns={[
                  ...buildXuankongPatternTags(report?.results.find(r => r.school === 'xuankong')?.details as Record<string, unknown> | undefined),
                  ...buildDayHourTags(dayHourFeixing, dutianSha),
                  ...(report && liunianData.feixing?.shouShanChuSha ? [{
                    label: `收山${liunianData.feixing.shouShanChuSha.shanOk ? '✓' : '✗'}·出煞${liunianData.feixing.shouShanChuSha.xiangOk ? '✓' : '✗'}`,
                    tone: liunianData.feixing.shouShanChuSha.shanOk && liunianData.feixing.shouShanChuSha.xiangOk ? 'auspicious' : 'warning',
                    termId: 'xuankong_shousha',
                  } as DashboardPattern] : []),
                  ...xingjiaTags,
                  ...liushiTags,
                ]}
                annotations={yangMapAnnotations}
              />
              <LegendPanel sections={['fengshui']} compact collapsible />
            </>
          )}

          {/* B3856：宅盘速览（坐向 / 宅卦 / 命卦 / 河洛卦线）——数据全部来自已算好的 report.results[].details */}
          {(() => {
            const core = buildYangCoreSummary({
              sitting,
              facing,
              degree,
              results: (report?.results ?? []).map((r) => ({ school: r.school, details: r.details as Record<string, unknown> | undefined })),
            });
            if (core.length === 0) return null;
            return (
              <div className="border border-theme rounded-xl p-3 bg-[#0f172a]/50 space-y-2" data-testid="yang-core-summary">
                <h3 className="text-[14px] font-bold text-amber-300">🧭 宅盘速览</h3>
                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  {core.map((it) => (
                    <div key={it.key} className="text-slate-400" data-core-item={it.key}>
                      {it.label}：<span className="text-slate-200">{it.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* 宅运分析 */}
          {zhaiyunResult && (
            <div className="border border-theme rounded-xl p-3 bg-[#0f172a]/50 space-y-2">
              <h3 className="text-[14px] font-bold text-amber-300">🏠 宅运分析 <span data-fs-term="liunian_sanyuanjiuyun" className="text-[10px] text-cyan-400 underline cursor-pointer font-normal">三元九运📖</span></h3>
              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="text-slate-400">当前运数：<span className="text-slate-200">{zhaiyunResult.currentYun}运 ({zhaiyunResult.yunStart}-{zhaiyunResult.yunEnd})</span></div>
                <div className="text-slate-400">旺山旺向：<span className={zhaiyunResult.wangShanWangXiang ? 'text-emerald-400' : 'text-orange-400'}>{zhaiyunResult.wangShanWangXiang ? '✓ 是' : '✗ 否'}</span></div>
                <div className="text-slate-400">剩余年限：<span className="text-slate-200">{zhaiyunResult.remainingYears}年</span></div>
                <div className="text-slate-400">趋势：<span className="text-sky-300">{zhaiyunResult.trend}</span></div>
              </div>
              <p className="text-[11px] text-slate-300">{zhaiyunResult.analysis}</p>
              {zhaiyunResult.recommendations.length > 0 && (
                <div className="text-[11px] text-emerald-300/80">
                  {zhaiyunResult.recommendations.map((r, i) => <div key={i}>💡 {r}</div>)}
                </div>
              )}
            </div>
          )}

          {/* 各房间详析 */}
          {roomsResult.length > 0 && (
            <div className="border border-theme rounded-xl p-3 bg-[#0f172a]/50 space-y-2">
              <h3 className="text-[14px] font-bold text-amber-300">🚪 各房间详析</h3>
              {roomsResult.map((r, i) => (
                <div key={i} className="border-b border-theme/50 pb-2 last:border-0">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-slate-200 font-medium">{r.roomName}</span>
                    <span className="text-slate-400">{r.direction}</span>
                    {r.younianStar && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${r.jiXiong === 'ji' ? 'bg-green-900/40 text-green-400' : 'bg-red-900/40 text-red-400'}`}>
                        {r.younianStar}
                      </span>
                    )}
                    <div className="w-20 h-2 rounded-full bg-slate-700 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${r.score}%`, background: r.score > 70 ? '#22c55e' : r.score > 40 ? '#eab308' : '#ef4444' }} />
                    </div>
                    <span className="text-[11px] text-slate-300">{r.score}分</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{r.analysis}</p>
                  {r.citations && r.citations.length > 0 && (
                    <div className="mt-1 text-[11px] text-amber-400/70 italic">
                      {r.citations.map((c, ci) => <div key={ci}>📖 {c}</div>)}
                    </div>
                  )}
                  {r.recommendations && r.recommendations.length > 0 && (
                    <div className="mt-1 text-[10px] text-emerald-300/80">
                      {/* B4748：只显示 2 条时必须写明总数（面板与导出同口径；B4746/B4747 的同族） */}
                      {r.recommendations.slice(0, 2).map((rec, ri) => <div key={ri}>💡 {rec}</div>)}
                      {r.recommendations.length > 2 && (
                        <div className="text-slate-500 text-[11px]">（共 {r.recommendations.length} 条，此处列前 2）</div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* 楼层分析 —— B4076：空数组不再静默消失，要说明**缺哪个输入** */}
          {floorsResult && floorsResult.length === 0 && report && (() => {
            const inp = report.input as any;
            const missing: string[] = [];
            if (!(inp?.floorCount ?? inp?.floors)) missing.push('楼层数');
            if (!inp?.ownerBirthYear) missing.push('出生年');
            if (!inp?.gender) missing.push('性别');
            return (
              <div className="border border-theme rounded-xl p-3 bg-[#0f172a]/50" data-testid="floors-analysis-unavailable">
                <h3 className="text-[14px] font-bold text-amber-300">🏗️ 楼层分析</h3>
                <div className="text-[11px] text-slate-400 mt-1">
                  未提供{missing.join('/')}，无法做楼层与命卦的五行配合（此前会按「1990·男」默认推算并给出吉凶）
                </div>
              </div>
            );
          })()}
          {floorsResult && floorsResult.length > 0 && (
            <div className="border border-theme rounded-xl p-3 bg-[#0f172a]/50 space-y-2">
              <h3 className="text-[14px] font-bold text-amber-300">🏗️ 楼层分析</h3>
              {floorsResult.map((f, i) => (
                <div key={i} className="flex items-center gap-3 text-[12px]">
                  <span className="text-slate-300 w-12">{f.floor}层</span>
                  <span className="text-sky-300 w-8">{f.wuxing}</span>
                  <span className="text-slate-400 w-16">{f.compatibility}</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-700 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${f.score}%`, background: f.score > 70 ? '#22c55e' : f.score > 40 ? '#eab308' : '#ef4444' }} />
                  </div>
                  <span className="text-slate-300 w-8">{f.score}</span>
                </div>
              ))}
            </div>
          )}

          {/* 命宅配合 —— B4077：缺出生年/性别时明说，不静默消失 */}
          {!baziResult && report && (!(report.input as any)?.ownerBirthYear || !(report.input as any)?.gender) && (
            <div className="border border-theme rounded-xl p-3 bg-[#0f172a]/50" data-testid="bazi-compat-unavailable">
              <h3 className="text-[14px] font-bold text-amber-300">👤 命宅配合</h3>
              <div className="text-[11px] text-slate-400 mt-1">
                未提供{!(report.input as any)?.ownerBirthYear ? '出生年' : ''}
                {!(report.input as any)?.ownerBirthYear && !(report.input as any)?.gender ? '/' : ''}
                {!(report.input as any)?.gender ? '性别' : ''}，无法算命卦与命宅配合度（此前缺性别会按「男命」默认推算）
              </div>
            </div>
          )}
          {baziResult && (
            <div className="border border-theme rounded-xl p-3 bg-[#0f172a]/50 space-y-2">
              <h3 className="text-[14px] font-bold text-amber-300">👤 命宅配合</h3>
              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="text-slate-400">命卦：<span className="text-slate-200">{baziResult.mingGua}</span></div>
                <div className="text-slate-400">命组：<span className={baziResult.eastWestGroup === '东四命' ? 'text-emerald-400' : 'text-sky-400'}>{baziResult.eastWestGroup}</span></div>
                <div className="text-slate-400">用神五行：<span className="text-slate-200">{baziResult.yongShen}</span></div>
                <div className="text-slate-400">宅向五行：<span className="text-slate-200">{baziResult.houseWuxing}</span></div>
              </div>
              <div className="flex items-center gap-2 text-[12px]">
                <span className="text-slate-400">配合度：</span>
                <div className="flex-1 h-3 rounded-full bg-slate-700 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${baziResult.houseCompatibility}%`, background: baziResult.houseCompatibility > 70 ? '#22c55e' : baziResult.houseCompatibility > 40 ? '#eab308' : '#ef4444' }} />
                </div>
                <span className="text-slate-200 font-bold">{baziResult.houseCompatibility}分</span>
              </div>
              <p className="text-[11px] text-slate-300">{baziResult.analysis}</p>
              {baziResult.recommendations.length > 0 && (
                <div className="text-[11px] text-emerald-300/80">
                  {baziResult.recommendations.map((r, i) => <div key={i}>💡 {r}</div>)}
                </div>
              )}
            </div>
          )}

          {/* 阳宅三要（门主灶）突出展示 */}
          {report && (() => {
            const sanyaoResult = report.results.find(r => r.school === 'yangzhai_sanyao_pai');
            if (!sanyaoResult) return null;
            const det = sanyaoResult.details as any;
            return (
              <div className="border border-amber-500/30 rounded-xl p-3 bg-amber-900/10 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-bold text-amber-300">🚪 阳宅三要（门·主·灶）</h3>
                  <span className={`text-[12px] font-bold px-2 py-0.5 rounded ${sanyaoResult.score >= 70 ? 'bg-green-900/40 text-green-400' : sanyaoResult.score >= 50 ? 'bg-yellow-900/40 text-yellow-400' : 'bg-red-900/40 text-red-400'}`}>
                    {sanyaoResult.score}分
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="text-center p-2 rounded-lg bg-theme-inset border border-theme">
                    <div className="text-amber-400 font-bold text-[14px]">🚪</div>
                    <div className="text-slate-400 text-[11px]">门</div>
                    <div className="text-slate-200 font-medium">{det?.door?.gua || '—'}卦</div>
                    <div className="text-[11px] text-slate-500">
                      {det?.door?.wuxing || '—'}
                      {/* B4075：推定值必须标注（此前门默认=朝向、主默认=坐山、灶按"压凶方"推算，全是推定却当成用户输入） */}
                      {det?.door?.provenance === 'assumed-facing' && <span className="text-amber-500/80">（按朝向推定）</span>}
                    </div>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-theme-inset border border-theme">
                    <div className="text-amber-400 font-bold text-[14px]">🏠</div>
                    <div className="text-slate-400 text-[11px]">主</div>
                    <div className="text-slate-200 font-medium">{det?.master?.gua || '—'}卦</div>
                    <div className="text-[11px] text-slate-500">
                      {det?.master?.wuxing || '—'}
                      {det?.master?.provenance === 'assumed-sitting' && <span className="text-amber-500/80">（按坐山推定）</span>}
                    </div>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-theme-inset border border-theme">
                    <div className="text-amber-400 font-bold text-[14px]">🔥</div>
                    <div className="text-slate-400 text-[11px]">灶</div>
                    <div className="text-slate-200 font-medium">{det?.stove?.gua || '—'}卦</div>
                    <div className="text-[11px] text-slate-500">
                      {det?.stove?.wuxing || '—'}
                      {det?.stove?.provenance === 'assumed-ke' && <span className="text-amber-500/80">（按灶压凶方推定）</span>}
                    </div>
                  </div>
                </div>
                {sanyaoResult.auspicious.length > 0 && (
                  <div className="text-[10px] text-emerald-400">
                    {sanyaoResult.auspicious.map((a, i) => <span key={i} className="mr-2">✓ {a}</span>)}
                  </div>
                )}
                {sanyaoResult.inauspicious.length > 0 && (
                  <div className="text-[10px] text-red-400">
                    {sanyaoResult.inauspicious.map((a, i) => <span key={i} className="mr-2">✗ {a}</span>)}
                  </div>
                )}
                {sanyaoResult.recommendations.length > 0 && (
                  <div className="text-[10px] text-slate-400 space-y-0.5 border-t border-theme pt-1.5">
                    {sanyaoResult.recommendations.slice(0, 5).map((r, i) => <div key={i}>{r}</div>)}
                    {/* B4606：只列前 5 条时写出剩余数 */}
                    {sanyaoResult.recommendations.length > 5 && (
                      <div className="text-[11px] text-slate-600 italic" data-testid="yang_sanyao_more">
                        …另有 {sanyaoResult.recommendations.length - 5} 条建议未列出
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* 外煞识别与化解建议 */}
          {report && (() => {
            const envDesc = (report.input as any)?.surroundingDescription || (report.input as any)?.buildingDescription || '';
            const waishaResult = identifyWaisha(facing, envDesc);
            if (!waishaResult || waishaResult.identified.length === 0) return null;
            return (
              <div className="border border-red-500/30 rounded-xl p-3 bg-red-900/10 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-bold text-red-300">⚠️ 外煞识别</h3>
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                    waishaResult.riskLevel === 'high' ? 'bg-red-900/50 text-red-400'
                    : waishaResult.riskLevel === 'medium' ? 'bg-orange-900/50 text-orange-400'
                    : 'bg-yellow-900/50 text-yellow-400'
                  }`}>
                    风险{waishaResult.riskLevel === 'high' ? '高' : waishaResult.riskLevel === 'medium' ? '中' : '低'}
                  </span>
                </div>
                {waishaResult.identified.map((sha: any, i: number) => {
                  const huajie = getHuajieMethod(sha.name);
                  return (
                    <div key={i} className="border border-theme rounded-lg p-2 bg-[#0a0a1a]/50">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-red-300 font-medium">{sha.name}</span>
                        <span className="text-slate-500">{sha.direction}方</span>
                        <span className="text-orange-400">严重度 {sha.severity}/5</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">{sha.description}</p>
                      {huajie && huajie.length > 0 && (
                        <div className="mt-1.5 border-t border-theme pt-1.5">
                          <div className="text-[11px] text-emerald-400 font-medium mb-0.5">💡 化解方法</div>
                          {/* B4748：化解方法只列 2 条时标注总数 */}
                          {huajie.slice(0, 2).map((h: any, hi: number) => (
                            <div key={hi} className="text-[11px] text-slate-300 ml-2 mb-0.5">
                              • {h.method}
                              <span className="text-slate-500 ml-1">({h.items.join('+')})</span>
                              <div className="text-[11px] text-amber-400/50 italic ml-2">{h.source}</div>
                            </div>
                          ))}
                          {huajie.length > 2 && (
                            <div className="text-slate-500 text-[11px] ml-2">（共 {huajie.length} 条，此处列前 2）</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}

          <div className="glass-card glow-border rounded-xl">
            <button
              onClick={() => setShowLiunian(!showLiunian)}
              className="w-full flex items-center justify-between p-2 cursor-pointer text-[12px] text-slate-300 hover:text-slate-200"
            >
              <span>流年神煞分析 ({moveInYear}年)</span>
              {showLiunian ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            {showLiunian && (
              <div className="px-2 pb-2 space-y-2">
                <div className="flex justify-center overflow-hidden" style={{ maxWidth: '100%' }}>
                  <FengshuiLiunianOverlay
                    shensha={liunianData.shensha}
                    bussha={liunianData.bussha}
                    feixing={liunianData.feixing}
                    year={moveInYear}
                    sittingDegree={degree}
                    size={280}
                  />
                </div>
                {/* 双流派扩展神煞（林家六十四卦 + 颜氏飞星 + 贵人增强），与上方单流派结果并列 */}
                <ExtendedShenshaSection year={moveInYear} sitting={sitting} facing={facing} />
              </div>
            )}
          </div>

          {/* 六十年神煞总表（默认折叠，分页展示，当前年高亮） */}
          <Liunian60YearTable currentYear={moveInYear} />

          <div className="flex gap-1.5">
            <button
              onClick={() => {
                if (!report) return;
                const ts = new Date().toISOString();
                const name = saveName || `阳宅分析_${selectedPoint?.[0]?.toFixed(2)}_${ts.slice(0, 10)}`;
                const data = {
                  name, timestamp: ts, mode: 'yang',
                  sitting, facing, degree, selectedPoint,
                  results: report.results, overallScore: report.overallScore,
                  ancientReferences: report.ancientReferences,
                  kinship: kinshipInfo,
                  historicalEvents: historicalEvents,
                };
                localStorage.setItem(`fengshui_saved_${Date.now()}`, JSON.stringify(data));
                setSavedList(prev => [{ key: `fengshui_saved_${Date.now()}`, name, time: ts }, ...prev]);
                setSaveName('');
              }}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-emerald-500/30 text-emerald-300 text-[12px] hover:bg-emerald-600/10 cursor-pointer transition-colors"
            >
              <Save className="w-3 h-3" /> 💾 保存此分析
            </button>
            <button
              onClick={() => setShowSavedList(!showSavedList)}
              className="px-2 py-1.5 rounded-lg border border-slate-600/30 text-slate-400 text-[12px] hover:bg-slate-600/10 cursor-pointer transition-colors"
              title="已保存分析"
            >
              <FolderOpen className="w-3 h-3" />
            </button>
          </div>
          {showSavedList && savedList.length > 0 && (
            <div className="border border-theme rounded-lg p-1.5 max-h-32 overflow-y-auto space-y-0.5">
              {savedList.map(s => (
                <div key={s.key} className="flex items-center justify-between text-[12px] py-0.5 px-1 hover:bg-theme-inset rounded">
                  <button
                    className="text-slate-300 truncate flex-1 text-left cursor-pointer hover:text-emerald-300"
                    onClick={() => {
                      try {
                        const d = JSON.parse(localStorage.getItem(s.key) || '{}');
                        if (d.selectedPoint) setSelectedPoint(d.selectedPoint);
                        if (d.sitting) { setSitting(d.sitting); setFacing(d.facing); setDegree(d.degree); }
                        if (d.kinship) setKinshipInfo(d.kinship);
                        if (d.historicalEvents) setHistoricalEvents(d.historicalEvents);
                      } catch {}
                      setShowSavedList(false);
                    }}
                  >{s.name}</button>
                  <span className="text-slate-600 ml-1 text-[11px]">{s.time.slice(0, 10)}</span>
                  <button
                    className="text-red-500/60 hover:text-red-400 ml-1 cursor-pointer"
                    onClick={() => { localStorage.removeItem(s.key); setSavedList(prev => prev.filter(x => x.key !== s.key)); }}
                  >✕</button>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={async () => {
              if (typeof window === 'undefined') return;
              // C6：同步用户手势内先开窗（任何 await 之前），避免异步截图后被浏览器弹窗拦截
              const w = window.open('', '_blank');
              if (!w) { alert('打印窗口被浏览器拦截，请允许本站弹窗后重试'); return; }
              try {
                // X.2 图文报告：地图截图 + 玄空格局标签 + 静态可视化
                let mapImageDataUrl: string | null = null;
                try {
                  const mapEl = document.querySelector('.leaflet-container') as HTMLElement | null;
                  if (mapEl) {
                    const [{ composeLeafletMapDataUrl }, { FENGSHUI_LEGEND_ITEMS }] = await Promise.all([
                      import('../../../utils/map_png_export'), import('../../visualizations/LegendPanel'),
                    ]);
                    mapImageDataUrl = await composeLeafletMapDataUrl(mapEl, { scale: 2, legend: Object.entries(FENGSHUI_LEGEND_ITEMS).map(([label, color]) => ({ label, color })) });
                    // B3452：与阴宅 B3451 同款——打印报告里的地图 PNG → JPEG(q0.90 / 宽≤1800)，
                    // 白底防透明变黑，失败原样保留 PNG（不阻断导出）。
                    if (mapImageDataUrl) {
                      const { compressImageDataUrl } = await import('../../../utils/report_capture');
                      mapImageDataUrl = await compressImageDataUrl(mapImageDataUrl, { maxWidth: 1800, quality: 0.90 });
                    }
                  }
                } catch { /* 截图失败不阻塞导出 */ }
                const patterns = buildXuankongPatternTags(report.results.find(r => r.school === 'xuankong')?.details as Record<string, unknown> | undefined);
                // R9-2：走 buildFengshuiSectionBlocks + buildSelfContainedHtml 全量章节管线
                const blocks = buildFengshuiSectionBlocks({
                  type: 'yang', data: report, userName: saveName || '未署名',
                  imagesBySection: mapImageDataUrl ? { yang_env: [{ dataUrl: mapImageDataUrl, caption: '分析地图（外环境标注与形煞）' }] } : undefined,
                  extras: { patterns },
                });
                const html = buildSelfContainedHtml({
                  title: '阳宅风水分析报告', subtitle: '阳宅风水报告', category: 'yang',
                  meta: [{ label: '宅主', value: saveName || '未署名' }],
                  sections: blocks, theme: 'ink',
                  generatedAt: new Date().toLocaleString('zh-CN'),
                  disclaimer: '本报告由星命易学平台自动生成，内容基于传统堪舆古籍算法复原，仅供文化研究与参考，不构成任何决策建议。',
                });
                w.document.write(html); w.document.close(); w.print();
              } catch {
                w.close();
                alert('报告生成失败，请重试');
              }
            }}
            className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-amber-500/30 text-amber-300 text-[12px] hover:bg-amber-600/10 cursor-pointer transition-colors"
          >
            📄 导出风水报告
          </button>
        </div>
      )}
    </div>
  );
}
