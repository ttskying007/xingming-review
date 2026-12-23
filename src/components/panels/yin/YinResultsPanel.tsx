/**
 * 阴宅寻龙结果面板（阶段1-11 拆分自 FengshuiYinPanel 右侧浮动结果面板）
 *
 * 挂载于 OverlayLayout top-right 插槽：综合评分/仪表盘/评分明细/DEM质量/
 * 穴位列表/剖面图/穴位详析/OSM/龙脉/水法/四象/山法/建议/古籍引用与判据/
 * 保存与导出（PDF/KML）。
 * 面板私有 UI 状态（折叠开关/流派权重/保存列表）内聚于此，不上抛主文件。
 */

import { isDimensionScored } from '../../../engine/fengshui/passage_rule_engine';
import React, { useState, useMemo } from 'react';
import { visibleReadings } from "../ziwei/reading_list";   // B4576：OSM 列表必须能展开
import { summarizeWaterMethod } from '../../../engine/fengshui/yin/water_method_summary';
// B4142：降级提示的纯格式化函数（便于单测降级路径）
import { formatExtendedDegraded } from './extended_degraded_text';
import { analyzeGorgeWaterRelation } from '../../../engine/fengshui/yin/dragon_water_interaction';
import { analyzeDragonWaterMeeting } from '../../../engine/fengshui/yin/dragon_water_interaction';
import { formatScoreChain } from './score_chain_text';
import WaterConfluenceNote from './WaterConfluenceNote';
import TwoWatersEmbraceNote from './TwoWatersEmbraceNote';
import { FlatlandMoundNote, FlatlandPitfallsNote } from './FlatlandNotes';
import { waterGateLockAdvisory } from '../../../engine/fengshui/yin/water_gate_crosscheck';
import type { TerrainSkeletonSummary } from '../../../engine/fengshui/yin/terrain_skeleton_summary';
import { degToTwentyFourMountain } from '../../../engine/fengshui/yin/sha_direction_mountain';
import { collectAllCitations } from '../../../engine/fengshui/citation_resolver';
import { Mountain, MapPin, ChevronDown, ChevronUp, Droplets, Eye, Save, FolderOpen, Compass, Waves, BookOpen, AlertTriangle } from 'lucide-react';
import { Button } from '../../ui/button.tsx';
import type { FengshuiReport, XuePoint } from '../../../engine/fengshui/types';
import type { DEMGrid } from '../../../engine/fengshui/yin/terrain';
import type { NearbyAnalysis } from '../../../services/spatial_data_service';
import { buildFengshuiPrintHTML } from '../../../utils/fengshui_pdf_export';
import { downloadYinKML } from '../../../utils/kml_export_yin';
import { useYinOverrideStore } from '../../../stores/yinOverrideStore';
import type { QualityReport } from '../../../engine/quality_gate/types';
import FengshuiDashboard from '../../visualizations/FengshuiDashboard';
import LegendPanel from '../../visualizations/LegendPanel';
import { OverlaySlot } from './OverlayLayout';
import { buildYinDataCompleteness } from './yin_data_completeness'; // B3322 数据完整性纯函数
import { pickLowestReason } from './yin_lowest_reason';
import { useLayerDisplayStore } from '../../../stores/layerDisplayStore'; // B3314 清单避让
import type { YinDerived } from './useYinDerived';
import { localDateOnly } from '../../../utils/local_time';   // B5100
import { summarizeBendijiang, formatWaterType, formatRoadType, formatTianmenDihu, formatPitfallDisplay, classifyShaDetected, formatCityForms } from '../../../utils/yin_content_labels';   // B5388/B5394/B5395/B5404/B5409/B5427
import { formatScoreDelta, hasScoreDelta, formatAdjustments } from '../../../utils/score_delta'; // B5628/B5629

/** 延迟加载剖面图组件 */
const XueCrossSectionChartLazy = React.lazy(() => import('../../visualizations/XueCrossSectionChart'));
const XueRadarCompareLazy = React.lazy(() => import('../../visualizations/XueRadarCompare'));

/** 浮动信息卡片 */
function FloatingInfoCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="border border-[#2a2a4e]/60 rounded-lg p-2">
      <div className="flex items-center gap-1 mb-1.5">
        <span className="text-amber-400">{icon}</span>
        <h3 className="text-[10px] text-slate-300 font-medium">{title}</h3>
      </div>
      {children}
    </div>
  );
}

export interface YinResultsPanelProps {
  derived: YinDerived;
  effectiveReport: FengshuiReport;
  report: FengshuiReport | null;
  fullDemData: DEMGrid | null;
  showResults: boolean;
  setShowResults: (v: boolean) => void;
  activeXueIndex: number;
  setActiveXueIndex: (i: number) => void;
  showSubBranches: boolean;
  setShowSubBranches: (v: boolean) => void;
  nearbyHistory: NearbyAnalysis[];
  selectedPoint: [number, number] | null;
  selectedCity: string;
  resolution: number;
  jumpToPoint: (coords: [number, number], index?: number) => void;
  /** 载入已保存分析（回填选点/城市/分辨率） */
  onLoadSaved: (d: { selectedPoint?: [number, number]; selectedCity?: string; resolution?: number }) => void;
  /** 点击附近历史分析（回填选点并移动地图） */
  onSelectNearby: (lat: number, lng: number) => void;
  /** W3 质检报告（对 effectiveReport 异步产出，可为空） */
  qualityReport?: QualityReport | null;
  /** B3312：以更小寻龙范围一键复评（粗 DEM 置信限制卡上的可执行动作） */
  onRerunWithRange?: (radiusKm: number) => void;
  /** B3325：影像取数失败原因（区分「范围无数据」与「服务/网络失败」） */
  imageryFailure?: string | null;
  /** B4472：OSM 预取命中本机缓存时的说明（最多 24h；实时取数时为 null） */
  osmPrefetchNote?: string | null;
}

/**
 * B4437 —— 水系交叉校验六态中文标签（**与引擎状态一一对应**；未知状态回退中性文案，不猜）。
 */
const CROSS_LABEL: Record<string, string> = {
  aligned: '✅ 两源互证',
  complementary: '🟡 DEM 推演补盲（单源）',
  partial: '🟠 两源部分一致',
  divergent: '⛔ 两源不一致（慎用）',
  'single-source': '🟡 单源结论',
  insufficient: '· 样本不足，未校验',
};

/**
 * B4444 —— 数据可信度卡（五路证据合成一句结论 + 逐项定级）
 */
function DataTrustBlock({ trust }: { trust?: { level: string; score: number; items: { key: string; label: string; level: string; detail: string }[]; note: string } }) {
  const [open, setOpen] = React.useState(false);
  if (!trust) return null;
  const tone = trust.level === 'high' ? 'text-emerald-300' : trust.level === 'low' ? 'text-rose-300' : 'text-amber-300';
  const lvText = trust.level === 'high' ? '高' : trust.level === 'low' ? '低' : '中';
  return (
    <div className="pt-0.5 border-t border-theme/40" data-testid="yin_data_trust">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`${tone} cursor-pointer bg-transparent border-0 p-0 text-left`}
        title="点击展开逐路证据"
      >
        📊 数据可信度 {trust.score}/100（{lvText}）{open ? ' ▾' : ' ▸'}
      </button>
      {/* 按钮已显示"数据可信度 x/100（等级）"，这里只显示结论尾巴（去掉重复的前缀） */}
      <div className="text-[11px] text-slate-400 leading-relaxed">
        {(trust.note.replace(/\*\*/g, '').split('：').slice(1).join('：') || trust.note.replace(/\*\*/g, '')).trim()}
      </div>
      {open && (
        <div className="mt-0.5 space-y-0.5">
          {trust.items.map((it) => (
            <div key={it.key} className="text-[11px] leading-relaxed">
              <span className={it.level === 'high' ? 'text-emerald-400' : it.level === 'low' ? 'text-rose-400' : 'text-amber-400'}>
                {it.level === 'high' ? '●' : it.level === 'low' ? '▲' : '◆'} {it.label}
              </span>
              <span className="text-slate-500">：{it.detail.replace(/\*\*/g, '')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type WaterCrossInfo = {
  status: 'aligned' | 'complementary' | 'partial' | 'divergent' | 'single-source' | 'insufficient';
  osmLines: number; demLines: number;
  medianNearestM: number | null; agreeRatio: number | null; gapShare: number | null;
  note: string;
};

/**
 * B4437 —— 交叉校验块。**两处复用**：完整卡与「只有实测水系」的精简卡都要显示 ——
 * 精简卡是最常见形态（`demInferred === 0` ⇒ `single-source`），漏了它等于功能没上屏。
 */
function WaterCrossBlock({ wcv }: { wcv?: WaterCrossInfo }) {
  if (!wcv) return null;
  const tone = wcv.status === 'divergent' ? 'text-rose-300' : wcv.status === 'aligned' ? 'text-emerald-300' : 'text-amber-300';
  return (
    <div className="pt-0.5 border-t border-theme/40" data-testid="yin_water_cross_validation">
      <div className={tone}>
        {CROSS_LABEL[wcv.status] ?? '水系交叉校验'}
        <span className="text-slate-400">（OSM {wcv.osmLines} · DEM {wcv.demLines}）</span>
      </div>
      {wcv.medianNearestM != null && (
        <div className="text-[11px] text-slate-400">
          中位 {Number.isFinite(Number(wcv.medianNearestM)) ? `${Number(wcv.medianNearestM)}m` : '—m'} ｜ 一致 {Number.isFinite(Number(wcv.agreeRatio)) ? `${Math.round(Number(wcv.agreeRatio) * 100)}%` : '—'} ｜ 补盲 {Number.isFinite(Number(wcv.gapShare)) ? `${Math.round(Number(wcv.gapShare) * 100)}%` : '—'}
        </div>
      )}
      <div className="text-[11px] text-slate-400 leading-relaxed">{wcv.note}</div>
    </div>
  );
}

type RoadCrossInfo = {
  status: 'confirm' | 'partial' | 'osm_only' | 'imagery_only' | 'both_sparse' | 'osm_unavailable';
  osmRoads: number; imagerySegments: number; note: string;
};

/**
 * B4457 —— 道路 OSM × 影像交叉校验块。
 *
 * 为什么放在「OSM 地物识别」卡里、并且**卡的外层条件也要看它**：
 * 最需要提示的形态是 `imagery_only`（影像见路、OSM 为 0），而那一刻 `osmRoadData.length === 0`
 * —— 卡片按旧条件根本不渲染，提示会静默消失（B4437「最常见分支必须显式覆盖」同族）。
 */
function RoadCrossBlock({ rc }: { rc?: RoadCrossInfo }) {
  if (!rc) return null;
  const tone = rc.status === 'imagery_only' || rc.status === 'osm_only'
    ? 'text-rose-300' : rc.status === 'confirm' ? 'text-emerald-300' : 'text-amber-300';
  const label: Record<RoadCrossInfo['status'], string> = {
    confirm: '🛣 道路两源一致',
    partial: '🛣 道路两源偏弱一致',
    osm_only: '🛣 OSM 有路、影像未见',
    imagery_only: '🛣 影像见路、OSM 无标注',
    both_sparse: '🛣 两源道路稀疏',
    osm_unavailable: '🛣 OSM 道路未抓到（无法判定）',
  };
  return (
    <div className="pt-0.5 border-t border-theme/40" data-testid="yin_road_cross_validation">
      <div className={tone}>
        {label[rc.status]}
        <span className="text-slate-400">（OSM {rc.osmRoads} · 影像 {rc.imagerySegments} 段）</span>
      </div>
      <div className="text-[11px] text-slate-400 leading-relaxed">{rc.note}</div>
    </div>
  );
}

export default function YinResultsPanel({
  derived, effectiveReport, report, fullDemData,
  showResults, setShowResults,
  activeXueIndex, setActiveXueIndex,
  showSubBranches, setShowSubBranches,
  nearbyHistory, selectedPoint, selectedCity, resolution,
  jumpToPoint, onLoadSaved, onSelectNearby, qualityReport, onRerunWithRange, imageryFailure,
  osmPrefetchNote,
}: YinResultsPanelProps) {
  const veinListOpen = useLayerDisplayStore((s) => s.veinListOpen); // B3314
  const {
    mainResult, demInfo, bestPoints, dragonVeins, waterFeatureCount, waterDetails,
    activePoint, fourSymbolsData, facingMountainData, tableMountainData,
    terrainType, leShanData, guiShanData, mingTangData, dragonFeaturesData,
    facingDegree, luMaGuiRenData, mergedAnnotations, filteredGorges,
    osmWaterData, osmRoadData, activeScoreSummary,
    osmBuildingsData, osmBridgesData, osmTowersData, osmRailwaysData, searchRangeReport,
    existingXueEvaluation, satelliteWaterEdge, satelliteBuiltUp, satelliteShorelineShape, buildingCoverageCross,
    // 阶段五批3 展示补齐（引擎已产出但未展示的契约键）
    candidateCount, xueFilterStats, wangXiangData, sanheComprehensiveData, ancientCriteria, curvatureStatsData,
    dragonClassificationData, extendedSandsData, waterExtendedData, xingjiaElements, xingjiaTokens,
    dragonAuthenticityData,
    leShanDetailData, guiShanDetailData, xueQingDerived, bendijiangData,
    veinDegradation,
  } = derived;
  // B4143：降级提示只算一次（纯函数，但没必要在同一渲染里调两遍）
  const extendedDegradedNote = formatExtendedDegraded((mainResult?.details as any)?.extendedDegradedSections);
  const terrainTypeLabel: Record<string, string> = { mountain: '山地', hilly: '丘陵', flat: '平原' };
  // B1582：点穴过滤统计摘要（候选总数/剔除/合成脉跳过，诚实展示）
  const xueFilterSummary = (() => {
    if (xueFilterStats == null) return null;
    const parts: string[] = [`候选 ${xueFilterStats.kept}${xueFilterStats.total !== xueFilterStats.kept ? `/${xueFilterStats.total}` : ''} 个`];
    if (xueFilterStats.noVeinProximity > 0) parts.push(`剔除远脉 ${xueFilterStats.noVeinProximity}`);
    // B4459：范围过大 ⇒ 候选被等间隔抽样（"候选 600 个"其实是"从 1757 里抽了 600"）
    if (typeof xueFilterStats.cappedFrom === 'number' && typeof xueFilterStats.evaluated === 'number') {
      parts.push(`范围过大已抽样评估 ${xueFilterStats.evaluated}/${xueFilterStats.cappedFrom}`);
    }
    if (xueFilterStats.synthSkip) parts.push('合成脉兑底跳过邻近剔除');
    return parts.join(' · ');
  })();

  // B2738/B3322：数据完整性标注（spec⑥ 未计算项/前端显示遗漏诚实化）——
  // 抽为纯函数（yin_data_completeness.ts）便于三态穷举测试；B3322 补影像侧四项。
  const dataCompleteness = buildYinDataCompleteness({
    dragonVeins,
    waterFeatureCount,
    osmWaterData,
    osmRoadData,
    osmBridgesData,
    osmTowersData,
    osmRailwaysData,
    osmBuildingsData,
    // B4197：引擎的通道降级标记（用户反馈「无数据或未抓取」无法判断）
    osmDegraded: (mainResult?.details as { osmDegraded?: boolean } | undefined)?.osmDegraded,
    // B4211：**哪些部件失败** —— 只失败桥塔时，水系/道路那条不许再说「通道降级未抓到」
    osmFailedParts: (mainResult?.details as { osmFailedParts?: string[] } | undefined)?.osmFailedParts,
    fourSymbolsData,
    mingTangData,
    ancientCriteria,
    dragonClassificationData,
    buildingCoverageCross,
    satelliteWaterEdge,
    satelliteBuiltUp,
    satelliteShorelineShape,
    imageryFailure,
  });

  // === 面板私有 UI 状态 ===
  const [showPassages, setShowPassages] = useState(false);
  const [showPassageEvidence, setShowPassageEvidence] = useState(false);
  // B1695：结构化引文（structuredCitations 孤儿修复）——经 collectAllCitations 从 results 子项聚合
  const [showStructuredCites, setShowStructuredCites] = useState(false);
  const [showScoreDetail, setShowScoreDetail] = useState(false);
  /** B4576：OSM 水体/道路真实 11+ 条，卡片原只列前 5 —— 必须能展开 */
  const [osmListExpanded, setOsmListExpanded] = useState(false);
  const [showQualityGate, setShowQualityGate] = useState(false);
  const [expandedXueIndex, setExpandedXueIndex] = useState<number | null>(null);
  const [scoreWeightSchool, setScoreWeightSchool] = useState<'综合' | '峦头派' | '水法派' | '理气派'>('综合');

  // 风水存盘状态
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

  // 手动修正徽标（直接订阅覆盖 store）
  const overrides = useYinOverrideStore(s => s.overrides);
  const clearAllOverrides = useYinOverrideStore(s => s.clearAll);
  /**
   * B5416 —— 徽标只读本地 store：加载历史报告（details.manualOverrides 有值、store 为空）
   * 时不再显示「已手动修正」，与导出「手动干预记录」不一致。
   */
  const manualOverrideKeys = useMemo(() => {
    const fromReport = (mainResult?.details as { manualOverrides?: unknown } | undefined)?.manualOverrides;
    const reportKeys = Array.isArray(fromReport) ? fromReport.map(String) : [];
    return [...new Set([...Object.keys(overrides), ...reportKeys])];
  }, [overrides, mainResult]);

  // 流派权重调整系数
  const schoolWeights = useMemo(() => {
    switch (scoreWeightSchool) {
      case '峦头派': return { dragon: 1.3, sand: 1.3, water: 0.7, xue: 1.2, facing: 0.5 };
      case '水法派': return { dragon: 0.8, sand: 0.8, water: 1.5, xue: 0.9, facing: 1.0 };
      case '理气派': return { dragon: 0.9, sand: 0.9, water: 1.0, xue: 0.8, facing: 1.4 };
      default: return { dragon: 1.0, sand: 1.0, water: 1.0, xue: 1.0, facing: 1.0 };
    }
  }, [scoreWeightSchool]);

  const weightedScore = useMemo(() => {
    if (!activePoint?.scores) return null;
    const s = activePoint.scores;
    const w = schoolWeights;
    const total = s.dragon * w.dragon + s.sand * w.sand + s.water * w.water + s.xue * w.xue + s.facing * w.facing;
    const wSum = w.dragon + w.sand + w.water + w.xue + w.facing;
    return Math.round(total / wSum);
  }, [activePoint, schoolWeights]);

  return (
    <OverlaySlot slot="top-right" offsetRight={veinListOpen ? 272 : 12}>
      <div
        className="flex flex-col rounded-xl overflow-hidden"
        style={{
          background: 'rgba(10,10,26,0.90)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(42,42,78,0.6)',
          width: showResults ? 380 : 36,
          maxHeight: '100%',
          transition: 'width 0.25s ease',
        }}
      >
        {/* 折叠/展开按钮 */}
        {/* P3：图例折叠与面板收起联动（380↔36px 窄条），状态持久化 yin_legend_collapsed */}
        <Button
          onClick={() => {
            const v = !showResults;
            setShowResults(v);
            localStorage.setItem('yin_legend_collapsed', v ? '0' : '1');
          }}
          title={showResults ? '收起寻龙结果' : '展开寻龙结果（将收起要素清单）'}
          aria-label={showResults ? '收起寻龙结果' : '展开寻龙结果'}
          variant="ghost"
          className="flex w-full shrink-0 items-center justify-between px-2.5 py-2 text-xs text-slate-300 hover:text-slate-200 hover:bg-transparent rounded-none border-b border-[#2a2a4e] h-auto"
        >
          {showResults ? (
            <>
              <span className="font-medium">寻龙结果</span>
              <ChevronUp className="w-4 h-4" />
            </>
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </Button>

        {showResults && (
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5" style={{ maxHeight: '60vh' }}>
            {/* 综合评分 */}
            {effectiveReport.overallScore !== undefined && (
              <div className="text-center py-2 rounded-lg" style={{ background: 'rgba(245,158,11,0.08)' }}>
                <div className="text-[10px] text-slate-400 mb-0.5">综合评分</div>
                <div className={`text-2xl font-bold ${effectiveReport.overallScore >= 70 ? 'text-green-400' : effectiveReport.overallScore >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                  {effectiveReport.overallScore}
                </div>
                <div className="text-[11px] text-slate-500">/ 100</div>
                {weightedScore !== null && scoreWeightSchool !== '综合' && (
                  <div className="text-[11px] text-amber-400 mt-0.5">
                    {scoreWeightSchool}加权: {weightedScore}分
                  </div>
                )}
                {/**
                  * B5638 —— 用户 P0：「把"可信度 70/100"和"DEM 265 米"显示在分数旁边。坦白讲数据精度，反而显得专业」。
                  * 数据都在报告里（`details.dataTrust` + `details.dem.metadata.actualResolution`），此前只在折叠卡里。
                  */}
                {(() => {
                  const dt = (mainResult?.details as { dataTrust?: { score?: number; level?: string } } | undefined)?.dataTrust;
                  const dem = (mainResult?.details as { dem?: { metadata?: { actualResolution?: number; source?: string } } } | undefined)?.dem;
                  const res = Number(dem?.metadata?.actualResolution ?? NaN);
                  const score = Number(dt?.score ?? NaN);
                  if (!Number.isFinite(score) && !Number.isFinite(res)) return null;
                  return (
                    <div className="text-[10px] text-slate-400 mt-1" data-testid="yin-score-quality">
                      {Number.isFinite(score) && <>数据可信度 {score}/100</>}
                      {Number.isFinite(score) && Number.isFinite(res) && ' · '}
                      {Number.isFinite(res) && <>DEM {Math.round(res)}m/格</>}
                      {Number.isFinite(res) && res > 60 && (
                        <span className="text-amber-400/90">（&gt;60m，微地形判据受限）</span>
                      )}
                    </div>
                  );
                })()}
                {/* B5640：局部高分辨率重算留痕（有就写清楚"是重算过"还是"确无地形"） */}
                {(() => {
                  const fr = (mainResult?.details as { featureRefinement?: { applied?: boolean; fromResolutionM?: number; toResolutionM?: number; note?: string } } | undefined)?.featureRefinement;
                  if (!fr?.note) return null;
                  return (
                    <div className={`text-[10px] mt-0.5 ${fr.applied ? 'text-emerald-400/90' : 'text-slate-500'}`} data-testid="yin-feature-refinement">
                      {fr.applied ? '✓ ' : ''}{fr.note}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* B501 穴情证佐（引擎已产出此前前端零消费：天心十道/毡唇/明堂聚气/分金） */}
            {xueQingDerived && (
              <div className="border border-[#2a2a4e]/60 rounded-lg p-2">
                <div className="text-[11px] font-medium text-amber-300/90 mb-1">穴情证佐</div>
                <div className="space-y-1 text-[10px] text-slate-300">
                  {xueQingDerived.tianxin && (
                    <div>
                      <span className="text-slate-400">天心十道：</span>
                      {xueQingDerived.tianxin.degraded
                        ? <span className="text-slate-500">数据不足（仅提示）</span>
                        : <span className={xueQingDerived.tianxin.present ? 'text-green-400' : 'text-yellow-400'}>
                            {xueQingDerived.tianxin.present ? '四向齐备' : Number.isFinite(Number(xueQingDerived.tianxin.uniformity)) ? `${Math.round(Number(xueQingDerived.tianxin.uniformity) * 4)}/4 向` : '四向未定'}
                          </span>}
                    </div>
                  )}
                  {xueQingDerived.zhanChun && (
                    <div>
                      <span className="text-slate-400">毡唇：</span>
                      {xueQingDerived.zhanChun.degraded
                        ? <span className="text-slate-500">数据不足</span>
                        : <span className={xueQingDerived.zhanChun.present ? 'text-green-400' : 'text-yellow-400'}>
                            {xueQingDerived.zhanChun.present
                              ? `${xueQingDerived.zhanChun.lengthM}m 缓降平台${xueQingDerived.zhanChun.hasLipEdge ? '·临田收唇' : ''}`
                              : '毡唇不明（《人子须知》所忌）'}
                          </span>}
                    </div>
                  )}
                  {xueQingDerived.qiGather && (
                    <div>
                      <span className="text-slate-400">明堂聚气：</span>
                      <span className={xueQingDerived.qiGather.value >= 60 ? 'text-green-400' : xueQingDerived.qiGather.value >= 40 ? 'text-yellow-400' : 'text-red-400'}>
                        {Number.isFinite(Number(xueQingDerived.qiGather.value)) ? `${Number(xueQingDerived.qiGather.value)}/100` : '—/100'}
                      </span>
                      <span className="text-slate-500">（四象封闭 {Number.isFinite(Number(xueQingDerived.qiGather.enclosure)) ? `${Math.round(Number(xueQingDerived.qiGather.enclosure) * 100)}%` : '—'}）</span>
                    </div>
                  )}
                  {xueQingDerived.fenJin && (
                    <div>
                      <span className="text-slate-400">分金透出：</span>
                      <span>{xueQingDerived.fenJin.mountain}山·{xueQingDerived.fenJin.fenjin120.label}</span>
                      {xueQingDerived.fenJin.nearBoundary && <span className="text-yellow-400">（近山界空亡）</span>}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 已手动修正徽标（阶段一） */}
            {manualOverrideKeys.length > 0 && (
              <div className="flex items-center justify-between px-2 py-1 rounded-lg text-[11px]" style={{ background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.25)' }}>
                <span className="text-sky-300">✏️ 已手动修正 {manualOverrideKeys.length} 项要素</span>
                <Button
                  onClick={clearAllOverrides}
                  variant="ghost"
                  className="h-auto p-0 text-slate-400 hover:text-red-400 hover:bg-transparent"
                  title="清除全部手动修正，还原自动分析结果"
                >
                  全部还原
                </Button>
              </div>
            )}

            {/* 4.4 山龙/平原龙醒目标识（用户需求 3：先识别、再差异化展示） */}
            {terrainType && (
              <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border mb-1 ${
                terrainType === 'flat'
                  ? 'border-cyan-500/40 bg-cyan-900/25'
                  : terrainType === 'hilly'
                    ? 'border-amber-500/40 bg-amber-900/25'
                    : 'border-emerald-500/40 bg-emerald-900/25'
              }`}>
                <span className={`text-[11px] font-bold ${
                  terrainType === 'flat' ? 'text-cyan-300' : terrainType === 'hilly' ? 'text-amber-300' : 'text-emerald-300'
                }`}>
                  {terrainType === 'flat' ? '💧 平原水龙' : terrainType === 'hilly' ? '⛰ 丘陵龙脉' : '🏔 山地龙脉'}
                </span>
                <span className="text-[11px] text-slate-400">
                  {terrainType === 'flat'
                    ? '水绕便是龙：水法权重提升，微地形凸起亦可结穴'
                    : terrainType === 'hilly'
                      ? '丘陵龙：砂环水抱并重，龙脉蜿蜒有致为宜'
                      : '山龙：四象砂环权重提升，龙脉蜿蜒（≥1.05）加分'}
                </span>
              </div>
            )}

            {/* V1.5 风水概览仪表盘 + 风水图例 */}
            <FengshuiDashboard
              title="阴宅概览"
              dataSourceBadge={(() => {
                // B2768：评分来源徽章——合成/低精度 DEM 评分数字旁强制警示（用户反馈：72 等数字易给「真实分析」印象）
                const q = demInfo?.metadata?.quality;
                if (!q) return undefined;
                const synthetic = q.level === 'low' && /合成|synthetic/i.test(q.source);
                return { label: q.source, synthetic };
              })()}
              scores={activePoint?.scores ? [
                { label: '🐉 龙', score: activePoint.scores.dragon ?? 0 },
                { label: '🏔 砂', score: activePoint.scores.sand ?? 0 },
                { label: '💧 水', score: activePoint.scores.water ?? 0 },
                { label: '📍 穴', score: activePoint.scores.xue ?? 0 },
                { label: '🧭 向', score: activePoint.scores.facing ?? 0 },
              ] : undefined}
              annotations={mergedAnnotations}
              heatmap={mainResult?.details?.xueHeatmap as { min: number; max: number } | undefined}
            />
            <LegendPanel
              sections={['fengshui']}
              compact
              collapsible
              collapsed={!showResults}
              onCollapseChange={(legendCollapsed) => {
                // 图例折叠时面板整体缩为 36px 窄条（复用 showResults 宽度模式）
                setShowResults(!legendCollapsed);
                localStorage.setItem('yin_legend_collapsed', legendCollapsed ? '1' : '0');
              }}
            />

            {/* B2738：数据完整性标注（spec⑥——未计算项诚实列出，缺省零静默） */}
            {dataCompleteness.length > 0 && (
              <div className="border border-amber-700/40 rounded-lg p-2" title="数据完整性：以下引擎关键项本次分析未产出（DEM 覆盖/OSM 范围/地形形态等原因），零静默缺省">
                <div className="text-[10px] font-medium text-amber-300">
                  ⚠ 数据完整性（{dataCompleteness.length} 项未产出）
                </div>
                <div className="mt-0.5 space-y-0.5">
                  {dataCompleteness.map((m) => {
                    const impact = m.includes('龙脉') ? '→ 无穴候选评估，评分链龙维缺省'
                      : m.includes('水系（DEM') ? '→ 水法维度缺省，水口判定不可用'
                      : m.includes('OSM 水系') ? '→ 外部水系核对不可用（DEM 径流仍在）'
                      : m.includes('OSM 道路') ? '→ 路冲/道路煞核对不可用'
                      : m.includes('四象') ? '→ 砂维评分降权（四象不完整）'
                      : m.includes('明堂') ? '→ 穴场开阔度判定缺省'
                      : m.includes('古籍') ? '→ 条文证据链不可用（算法评分不受影响）'
                      : m.includes('龙格') ? '→ 九星龙格判定缺省（龙脉仍在）'
                      : '→ 相关维度缺省';
                    return (
                      <div key={m} className="text-[11px] text-amber-200/70">· {m}<span className="text-slate-500"> {impact}</span></div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* W3 质检报告（断言/交叉校验/统计基线，含手动修正值同检） */}
            {qualityReport && (
              <div className="border border-[#2a2a4e]/60 rounded-lg p-2">
                <Button
                  onClick={() => setShowQualityGate(!showQualityGate)}
                  variant="ghost"
                  className="w-full h-auto flex items-center justify-between px-0 py-0 text-[10px] text-slate-300 hover:text-slate-200 hover:bg-transparent"
                >
                  <span className="font-medium">
                    🛡 质检报告
                    <span className={`ml-1 px-1 py-0.5 rounded text-[11px] ${qualityReport.passed ? 'bg-green-900/40 text-green-300' : 'bg-red-900/40 text-red-300'}`}>
                      {qualityReport.passed ? '通过' : '未通过'} · {qualityReport.score}分
                    </span>
                  </span>
                  {showQualityGate ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </Button>
                {showQualityGate && (
                  <div className="mt-1.5 space-y-1">
                    <div className="text-[11px] text-slate-500">
                      错误 {qualityReport.counts.error} · 警告 {qualityReport.counts.warning} · 提示 {qualityReport.counts.info}
                    </div>
                    {qualityReport.issues.length === 0 && (
                      <div className="text-[11px] text-green-400">全部断言、交叉校验与统计基线通过</div>
                    )}
                    {qualityReport.issues.map(issue => (
                      <div key={issue.id} className={`text-[11px] px-2 py-1 rounded ${
                        issue.severity === 'error' ? 'bg-red-900/20 border border-red-500/30 text-red-300'
                        : issue.severity === 'warning' ? 'bg-amber-900/20 border border-amber-500/30 text-amber-300'
                        : 'bg-slate-800/40 border border-[#2a2a4e] text-slate-400'
                      }`}>
                        <span className="opacity-60 mr-1">[{issue.module}]</span>{issue.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 评分明细 */}
            {activePoint?.scores && (
              <div className="border border-[#2a2a4e]/60 rounded-lg p-2">
                <Button
                  onClick={() => setShowScoreDetail(!showScoreDetail)}
                  variant="ghost"
                  className="w-full h-auto flex items-center justify-between px-0 py-0 text-[10px] text-slate-300 hover:text-slate-200 hover:bg-transparent"
                >
                  <span className="font-medium">📖 评分明细</span>
                  {showScoreDetail ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </Button>
                {showScoreDetail && (
                  <div className="mt-1.5 space-y-1.5">
                    {/* 流派权重选择器 */}
                    <div className="flex flex-wrap gap-1">
                      {(['综合', '峦头派', '水法派', '理气派'] as const).map(s => (
                        <Button
                          key={s}
                          onClick={() => setScoreWeightSchool(s)}
                          variant="outline"
                          className={`h-auto px-1.5 py-0.5 rounded text-[11px] transition-colors ${
                            scoreWeightSchool === s
                              ? 'bg-amber-600/30 text-amber-300 border-amber-500/40 hover:bg-amber-600/30 hover:text-amber-300'
                              : 'bg-[#1a1a2e] text-slate-500 border-[#2a2a4e] hover:text-slate-300 hover:bg-[#1a1a2e]'
                          }`}
                        >{s}</Button>
                      ))}
                    </div>
                    {/* 五维分项明细（含因子分解展示） */}
                    {([
                      { key: 'dragon' as const, label: '龙', icon: '🐉', desc: activeScoreSummary?.dragon },
                      { key: 'sand' as const, label: '砂', icon: '🏔', desc: activeScoreSummary?.sand },
                      { key: 'water' as const, label: '水', icon: '💧', desc: activeScoreSummary?.water },
                      { key: 'xue' as const, label: '穴', icon: '📍', desc: activeScoreSummary?.xue },
                      { key: 'facing' as const, label: '向', icon: '🧭', desc: activeScoreSummary?.facing },
                    ]).map(({ key, label, icon, desc }) => {
                      const val = activePoint?.scores[key] ?? 0;
                      const w = schoolWeights[key];
                      const bd = activePoint?.scoreBreakdowns?.[key];
                      return (
                        <div key={key} className="text-[11px]">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">{icon} {label}{w !== 1 && <span className="text-amber-400/60 ml-0.5">×{w}</span>}</span>
                            <span className={`font-bold ${val >= 70 ? 'text-green-400' : val >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                              {val}
                            </span>
                          </div>
                          {desc && <div className="text-[11px] text-slate-500 ml-4 mt-0.5">{desc}</div>}
                          {/* 因子明细展示 */}
                          {bd?.factors && bd.factors.length > 0 && (
                            <div className="ml-4 mt-1 space-y-0.5 border-l border-[#2a2a4e] pl-2">
                              {bd.factors.map((f, fi) => (
                                <div key={fi} className="text-[11px]">
                                  <div className="flex items-start gap-1">
                                    <span className={`shrink-0 font-medium ${f.contribution > 0 ? 'text-emerald-400' : f.contribution < 0 ? 'text-red-400' : 'text-slate-500'}`}>
                                      {f.contribution > 0 ? `+${f.contribution}` : f.contribution < 0 ? `${f.contribution}` : '—'}
                                    </span>
                                    <span className="text-slate-300 font-medium">{f.name}</span>
                                  </div>
                                  <div className="ml-6 text-slate-500">
                                    实测: <span className="text-slate-400">{f.measurement}</span>
                                    {f.ideal && <> · 标准: <span className="text-slate-400">{f.ideal}</span></>}
                                  </div>
                                  {f.reasoning && (
                                    <div className="ml-6 text-[11px] text-amber-400/60 italic">{f.reasoning}</div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/* 水形警告（反弓/直冲检测结果） */}
                    {activePoint?.waterShapes && activePoint.waterShapes.length > 0 && (
                      <div className="border-t border-[#2a2a4e] pt-1.5 mt-1.5">
                        <div className="text-[11px] text-amber-300 font-medium mb-1">🌊 水形检测结果</div>
                        {activePoint.waterShapes.map((ws, wi) => (
                          <div key={wi} className={`text-[11px] px-2 py-1 rounded mb-0.5 ${
                            ws.shape === '反弓' || ws.shape === '直冲' ? 'bg-red-900/20 border border-red-500/30 text-red-300'
                            : ws.shape === '环抱' ? 'bg-green-900/20 border border-green-500/30 text-green-300'
                            : 'bg-slate-800/40 border border-[#2a2a4e] text-slate-400'
                          }`}>
                            <span className="font-bold">{ws.shape}</span>
                            <span className="ml-1">曲率{ws.curvature?.toFixed(3)}</span>
                            <span className={`ml-1 font-bold ${ws.scoreAdjustment >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                              {ws.scoreAdjustment >= 0 ? `+${ws.scoreAdjustment}` : ws.scoreAdjustment}分
                            </span>
                            {ws.description && <div className="text-[11px] mt-0.5 opacity-80">{ws.description}</div>}
                            {/* B939 显示补建：检测依据明细（distance 度量 + 凸向判定）
                                此前 details 全程无组件消费 */}
                            {ws.details && (
                              <div className="text-[11px] mt-0.5 opacity-70 font-mono">
                                检测依据：起点 {Math.round(ws.details.startDist)}m · 中段 {Math.round(ws.details.midDist)}m
                                · 终点 {Math.round(ws.details.endDist)}m · 均距 {Math.round(ws.details.avgDist)}m
                                ｜凸向穴位：{ws.details.isConvexToXue ? '是（环抱）' : '否'}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 总评 */}
                    {activeScoreSummary?.total && (
                      <div className="text-[11px] text-amber-300 border-t border-[#2a2a4e] pt-1 mt-1">
                        {activeScoreSummary.total}
                      </div>
                    )}
                    {/* 五行相克扣分提示 */}
                    {activePoint?.wuxingValidation?.relation === '相克' && (
                      <div className="text-[11px] text-red-400 flex items-center gap-1">
                        ⚠ 五行相克 ({activePoint.wuxingValidation.sittingWuxing}克{activePoint.wuxingValidation.facingWuxing})
                        {activePoint.wuxingValidation.scoreAdjustment < 0 && (
                          <span className="font-bold">{activePoint.wuxingValidation.scoreAdjustment}</span>
                        )}
                      </div>
                    )}
                    {activePoint?.wuxingValidation?.relation === '相生' && (
                      <div className="text-[11px] text-green-400 flex items-center gap-1">
                        ✓ 五行相生 ({activePoint.wuxingValidation.sittingWuxing}生{activePoint.wuxingValidation.facingWuxing})
                        {activePoint.wuxingValidation.scoreAdjustment > 0 && (
                          <span className="font-bold">+{activePoint.wuxingValidation.scoreAdjustment}</span>
                        )}
                      </div>
                    )}
                    {/* B5425：比和/未知此前不显示（真报告 relation=比和，+5 不可见） */}
                    {activePoint?.wuxingValidation?.relation === '比和' && (
                      <div className="text-[11px] text-slate-300 flex items-center gap-1">
                        ◦ 五行比和 ({activePoint.wuxingValidation.sittingWuxing}·{activePoint.wuxingValidation.facingWuxing})
                        {activePoint.wuxingValidation.scoreAdjustment !== 0 && (
                          <span className="font-bold">{activePoint.wuxingValidation.scoreAdjustment > 0 ? '+' : ''}{activePoint.wuxingValidation.scoreAdjustment}</span>
                        )}
                      </div>
                    )}
                    {String(activePoint?.wuxingValidation?.relation) === '未知' && (
                      <div className="text-[11px] text-amber-400">五行关系无法判定（坐向山名未解析）</div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/*
              B4139 — **扩展分析的降级必须可见**（B4091 只做了数据，面板一直没读）。
              `details.extendedDegradedSections = [{section, reason}]`：六个子分析（龙法深化/龙真伪/
              砂法/水法/热区/本地姜）各自 try/catch，失败时那块会消失 —— 此前用户看不出原因。
            */}
            {/* B4142：文案由纯函数生成（`extended_degraded_text.ts`），便于单测降级路径
                B4143：**只算一次**（此前条件与内容各调一次，纯函数虽便宜但没必要） */}
            {extendedDegradedNote && (
              <div className="text-[11px] text-amber-500/80 px-1" data-testid="extended-degraded-note">
                {extendedDegradedNote}
              </div>
            )}
            {/* DEM 信息 + 质量指示器 */}
            {demInfo && (
              <FloatingInfoCard title="DEM 地形" icon={<MapPin className="w-3 h-3" />}>
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px]">
                  <span className="text-slate-500">尺寸:</span>
                  <span className="text-slate-300">{demInfo.width} × {demInfo.height}</span>
                  <span className="text-slate-500">分辨率:</span>
                  <span className="text-slate-300">{demInfo.resolution}m</span>
                </div>
                {/* DEM 质量指示器 */}
                {demInfo.metadata?.quality && (() => {
                  const q = demInfo.metadata!.quality!;
                  const isHigh = q.level === 'high';
                  const isMedium = q.level === 'medium';
                  const color = isHigh ? 'text-green-400' : isMedium ? 'text-yellow-400' : 'text-red-400';
                  const bgColor = isHigh ? 'bg-green-900/30 border-green-500/30' : isMedium ? 'bg-yellow-900/30 border-yellow-500/30' : 'bg-red-900/30 border-red-500/30';
                  const icon = isHigh ? '✓' : isMedium ? '⚠' : '✗';
                  return (
                    <div className={`mt-1.5 rounded-lg px-2 py-1.5 border ${bgColor}`}>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-sm font-bold ${color}`}>{icon}</span>
                        <div className="flex-1">
                          <div className={`text-[11px] font-medium ${color}`}>
                            {isHigh ? '高精度' : isMedium ? '中精度' : '低精度'} DEM
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {q.source} · {q.resolution}m · 有效{Number.isFinite(Number(q.validRate)) ? `${(Number(q.validRate) * 100).toFixed(0)}%` : '—'} · ±{Number.isFinite(Number(q.estimatedAccuracy)) ? `${Number(q.estimatedAccuracy)}m` : '—'}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
                {/* B3777：**上游缺块要说出来**——此前只在控制台留一行日志，界面把原因
                    误说成「海洋/极区无数据」，用户以为地形本来就长这样 */}
                {/**
                  * B4382 —— **DEM 降级原因必须上屏**。
                  * `metadata.warning` 是引擎侧累积的降级说明（限流 / 低有效比例 / 低分辨率 / **B4380 的陈旧缓存**），
                  * 但此前**全仓没有任何读者** ⇒ 用户只看到"提取的高程质量"几个数字，不知道数据是怎么来的。
                  * 判据：`warning` 非空就显示一行琥珀提示（与上面的「上游缺块」同风格）。
                  */}
                {/**
                  * B4382b —— `warning` 只在部分路径写（限流/低比例）；而 **Copernicus 的分辨率降级只写 `degradationReason`**
                  *（实测：`{source:'copernicus-gl30', degraded:false, degradationReason:'网格尺寸超过最大限制(256)，分辨率从30m扩大至227m'}`）。
                  * 两者合并成同一条提示：先显示 `warning`，没有再显示 `degradationReason`。
                  */}
                {(() => {
                  const meta = demInfo.metadata;
                  const msg = (typeof meta?.warning === 'string' && meta.warning.trim() !== '')
                    ? meta.warning
                    : (typeof meta?.degradationReason === 'string' && meta.degradationReason.trim() !== '' ? meta.degradationReason : '');
                  return msg === '' ? null : (
                  <div
                    className="mt-1.5 rounded-lg px-2 py-1.5 border bg-amber-900/30 border-amber-500/30"
                    data-testid="yin_dem_warning"
                  >
                    <div className="text-[11px] font-medium text-amber-300">⚠ 高程降级说明</div>
                    <div className="text-[11px] text-amber-200/80">{msg}</div>
                  </div>
                  );
                })()}
                {demInfo.metadata?.partialCoverage && (
                  <div className="mt-1.5 rounded-lg px-2 py-1.5 border bg-amber-900/30 border-amber-500/30">
                    <div className="text-[11px] font-medium text-amber-300">
                      ⚠ 上游瓦片缺块 {demInfo.metadata.partialCoverage.tilesOk}/{demInfo.metadata.partialCoverage.tilesTotal}
                    </div>
                    <div className="text-[11px] text-amber-200/80">
                      {demInfo.metadata.partialCoverage.failed} 块未取到 · 地形可能有空洞，龙脉/水系可能断线（可重试或换范围）
                    </div>
                  </div>
                )}
              </FloatingInfoCard>
            )}

            {/* 当前穴位指示器横幅 */}
            {bestPoints.length > 1 && activePoint && (
              <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-amber-900/30 border border-amber-500/40 text-[10px]">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                <span className="text-amber-200 font-medium truncate">
                  穴位 {activeXueIndex + 1}/{bestPoints.length}
                  {activePoint.xueType && ` — ${activePoint.xueType}`}
                  {activePoint.score && ` — 评分 ${activePoint.score}`}
                </span>
                {activePoint.luopan && (
                  <span className="text-amber-400/70 shrink-0 ml-auto text-[11px]">
                    坐{activePoint.luopan.sitting}向{activePoint.luopan.facing}
                  </span>
                )}
              </div>
            )}

            {/* 穴位列表（抽屉式展开） */}
            {bestPoints.length > 0 && (
              <FloatingInfoCard
                title={`穴位列表 (${bestPoints.length})`}
                icon={<Eye className="w-3 h-3" />}
              >
                {/* B1582：点穴过滤统计摘要（诚实展示剔除/合成脉跳过） */}
                {xueFilterSummary && (
                  <div data-testid="xue-filter-stats" className="text-[11px] text-slate-400 mb-1 px-1">
                    🔍 {xueFilterSummary}
                  </div>
                )}
                {/* 龙脉分支显示切换 */}
                <Button
                  onClick={() => setShowSubBranches(!showSubBranches)}
                  variant="outline"
                  className={`w-full mb-1.5 h-auto flex items-center justify-between rounded px-2 py-1 text-[11px] transition-colors ${
                    showSubBranches
                      ? 'border-amber-500/60 bg-amber-900/30 text-amber-300 hover:bg-amber-900/30 hover:text-amber-300'
                      : 'border-[#2a2a4e] bg-slate-900/40 text-slate-400 hover:border-amber-500/30 hover:bg-slate-900/40'
                  }`}
                >
                  <span>🐉 显示支脉（减少线条密度请关闭）</span>
                  <span className="text-[11px]">{showSubBranches ? '已展开' : '仅主脉'}</span>
                </Button>
                <React.Suspense fallback={<div className="text-[11px] text-slate-500 py-2 text-center">五穴对比生成中...</div>}>
                  <XueRadarCompareLazy
                    items={bestPoints.map((p: any, i: number) => ({
                      label: p.xueShape ? `${p.xueShape}` : `${i + 1}`,
                      scores: p.scores
                        ? { dragon: p.scores.dragon ?? 0, sand: p.scores.sand ?? 0, water: p.scores.water ?? 0, xue: p.scores.xue ?? 0, facing: p.scores.facing ?? 0 }
                        : { dragon: 0, sand: 0, water: 0, xue: 0, facing: 0 },
                      score: p.score ?? 0,
                    }))}
                    activeIndex={activeXueIndex}
                  />
                </React.Suspense>
                <div className="space-y-1 max-h-[60vh] overflow-y-auto pr-0.5">
                  {bestPoints.map((p: any, i: number) => {
                    const isExpanded = expandedXueIndex === i;
                    const fs = p.features?.fourSymbols;
                    const mainVein = dragonVeins.find((v: any) => v.level === 'main') || dragonVeins[0];
                    const dragonLevel = mainVein?.level === 'main' ? '干龙' : mainVein?.level === 'branch' ? '支龙' : '砂龙';
                    const wd = (mainResult?.details as any)?.bestPoints?.[i]?.waterDetails;
                    return (
                      <div
                        key={i}
                        className={`rounded-lg transition-all duration-300 ease-in-out overflow-hidden ${
                          activeXueIndex === i
                            ? 'border-2 border-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.3)]'
                            : 'border border-[#2a2a4e] hover:border-amber-500/40'
                        }`}
                      >
                        {/* 折叠头部 */}
                        <Button
                          variant="ghost"
                          className="w-full h-auto p-1.5 text-left justify-start hover:bg-transparent rounded-none"
                          onClick={() => {
                            setExpandedXueIndex(isExpanded ? null : i);
                            setActiveXueIndex(i);
                            jumpToPoint(p.coordinates, i);
                          }}
                        >
                          <div className="flex items-center justify-between mb-0.5">
                            <span className={`text-[10px] font-medium flex items-center gap-1 ${activeXueIndex === i ? 'text-amber-200' : 'text-amber-300'}`}>
                              <span className={`transition-transform duration-200 inline-block ${isExpanded ? 'rotate-90' : ''}`}>▸</span>
                              穴位 #{i + 1}
                              {p.xueType && (
                                <span className={`ml-0.5 text-[11px] px-1 py-0.5 rounded ${
                                  p.xueType === '正穴' ? 'bg-green-900/50 text-green-400' :
                                  p.xueType === '偏穴' ? 'bg-yellow-900/50 text-yellow-400' :
                                  'bg-red-900/50 text-red-400'
                                }`}>{p.xueType}</span>
                              )}
                              <span className="text-[11px] text-slate-500 ml-0.5">{dragonLevel}</span>
                              <span className="text-[11px] text-slate-500 ml-0.5">{terrainTypeLabel[terrainType] || '平原'}</span>
                            </span>
                            <span className={`text-[10px] font-bold ${p.score >= 70 ? 'text-green-400' : p.score >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                              {p.score}分
                            </span>
                          </div>
                          <div className="grid grid-cols-5 gap-0.5 text-[11px]">
                            {(['dragon', 'sand', 'water', 'xue', 'facing'] as const).map(key => {
                              const val = p.scores?.[key] ?? 0;
                              const labels: Record<string, string> = { dragon: '龙', sand: '砂', water: '水', xue: '穴', facing: '向' };
                              return (
                                <div key={key} className="text-center">
                                  <div className="text-slate-500">{labels[key]}</div>
                                  <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                                    <div className="h-full rounded-full" style={{
                                      width: `${val}%`,
                                      backgroundColor: val >= 70 ? '#4CAF50' : val >= 50 ? '#FFD700' : '#F44336',
                                    }} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </Button>

                        {/* 展开详情 */}
                        <div className={`transition-all duration-300 ease-in-out overflow-hidden ${
                          isExpanded ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'
                        }`}>
                          <div className="px-1.5 pb-1.5 space-y-1 border-t border-[#2a2a4e]/40 pt-1">
                            {/*
                              B4517 —— **分数构成**：`scoreExplanation` 引擎早就算了（B4040），
                              但前端**一直没人读**（"算了没人看"，B3813 同族）。
                              它正好回答"为什么 5 个穴里 4 个都是 40 分"——加权 75，扣完 62，
                              再被**硬否决降档**到 40；只显示 40 会让人以为算错。
                            */}
                            {p.scoreExplanation && (
                              <div className="text-[11px] rounded bg-slate-950/40 border border-slate-800/60 px-1.5 py-1" data-testid="yin_score_explanation">
                                <div className="text-amber-300 font-medium mb-0.5">🧮 分数构成</div>
                                <div className="text-slate-400 font-mono leading-relaxed">
                                  {/* B5629：与导出一致（B5596 用 Math.round），避免 62.00000000000001 */}
                                  加权 {Math.round(p.scoreExplanation.weightedBase)}
                                  {/* B5629：0 分 / 浮点残差不是"调整"，不许显示成「+0」「+1.55e-15」 */}
                                  {formatAdjustments(p.scoreExplanation.adjustments).map((a, ai) => (
                                    <span key={ai} className={a.positive ? ' text-emerald-400' : ' text-rose-400'}>
                                      {' '}{a.text}（{a.kind}）
                                    </span>
                                  ))}
                                  <span className="text-slate-300"> = {Math.round(p.scoreExplanation.final)}</span>
                                  {p.scoreExplanation.floor && (
                                    <span className="text-rose-300">
                                      {' → '}硬否决降档 {p.scoreExplanation.floor.from}→{p.scoreExplanation.floor.to}（{p.scoreExplanation.floor.reason}）
                                    </span>
                                  )}
                                  {typeof p.score === 'number' && p.score !== p.scoreExplanation.final && !p.scoreExplanation.floor && (
                                    <span className="text-slate-500">（记录分 {p.score}）</span>
                                  )}
                                </div>
                              </div>
                            )}
                            <div className="text-[11px]">
                              <div className="text-amber-300 font-medium mb-0.5">🐉 龙脉等级</div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">层级:</span>
                                <span className={`font-bold ${dragonLevel === '干龙' ? 'text-amber-300' : dragonLevel === '支龙' ? 'text-cyan-300' : 'text-slate-400'}`}>{dragonLevel}</span>
                              </div>
                              {mainVein && <div className="flex justify-between">
                                <span className="text-slate-500">强度:</span>
                                <span className={`font-bold ${mainVein.strength >= 70 ? 'text-green-400' : mainVein.strength >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                                  {mainVein.strength}
                                  {/* B2562：龙脉强度分级（gradeStrength 强/中/弱）+ 脉型（山龙等），引擎产此前 UI 零消费 */}
                                  {mainVein.strengthGrade && <span className="ml-1 text-[11px] text-slate-400">（{mainVein.strengthGrade}）</span>}
                                  {mainVein.veinType && <span className="ml-0.5 text-[11px] text-cyan-300/70">{mainVein.veinType}</span>}
                                </span>
                              </div>}
                            </div>
                            {fs && (
                              <div className="text-[11px]">
                                <div className="text-amber-300 font-medium mb-0.5">🏔 砂手评语</div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">左砂(青龙):</span>
                                  <span className={fs.qinglong?.score >= 70 ? 'text-green-400' : fs.qinglong?.score >= 50 ? 'text-yellow-400' : 'text-red-400'}>
                                    {fs.qinglong?.notes || `${fs.qinglong?.score}分`}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">右砂(白虎):</span>
                                  <span className={fs.baihu?.score >= 70 ? 'text-green-400' : fs.baihu?.score >= 50 ? 'text-yellow-400' : 'text-red-400'}>
                                    {fs.baihu?.notes || `${fs.baihu?.score}分`}
                                  </span>
                                </div>
                              </div>
                            )}
                            <div className="text-[11px]">
                              <div className="text-amber-300 font-medium mb-0.5">💧 水法评语</div>
                              {wd?.entry && <div className="flex justify-between"><span className="text-slate-500">来水:</span><span className="text-cyan-300">{wd.entry}</span></div>}
                              {wd?.exit && <div className="flex justify-between"><span className="text-slate-500">去水:</span><span className="text-blue-300">{wd.exit}</span></div>}
                              {!wd && waterDetails && (<>
                                {waterDetails.entry && <div className="flex justify-between"><span className="text-slate-500">来水:</span><span className="text-cyan-300">{waterDetails.entry}</span></div>}
                                {waterDetails.exit && <div className="flex justify-between"><span className="text-slate-500">去水:</span><span className="text-blue-300">{waterDetails.exit}</span></div>}
                              </>)}
                              {(wd?.sanheResult || waterDetails?.sanheResult) && (
                                <div className="text-[11px] text-slate-400 italic mt-0.5">{wd?.sanheResult || waterDetails?.sanheResult}</div>
                              )}
                              {/* B1029：水系**数据来源**统计（OSM 实测 vs DEM 地形推算）——诚实标注：
                                  两者可信度不同（OSM 为实测水系；地形推算仅谷线，未必有水，宜实地核验） */}
                              {(() => {
                                const osmN = ((mainResult?.details as any)?.waterBodies ?? []).length;
                                const demN = ((mainResult?.details as any)?.waterFeaturesList ?? []).length;
                                if (osmN === 0 && demN === 0) return null;
                                return (
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    水系数据：OSM 实测 {osmN} · 地形推算 {demN}
                                    {osmN === 0 && demN > 0 && (
                                      <span className="text-amber-500/80">（无实测水系，仅地形推测，宜实地核验）</span>
                                    )}
                                  </div>
                                );
                              })()}
                              {/* B4019：「水交则龙止」注记（advisory-only，不参与评分）——
                                  《撼龙经》「分枝劈脉纵横去，气血钩连逢水住」：两水交汇后方微隆处为龙止结穴候选。
                                  引擎 `detectWaterConfluenceXue` 此前是零引用死代码（B4018 @unwired），B4019 接进 details；
                                  这里做**可见化**——否则「进了 details」等于「用户看不到」（B3856 教训）。 */}
                              <WaterConfluenceNote wcx={(mainResult?.details as any)?.waterConfluenceXue} />
                              {/* B4020：两水夹一脊注记（advisory-only，不计分） */}
                              <TwoWatersEmbraceNote tw={(mainResult?.details as any)?.twoWatersEmbrace} />
                              {/* B4022：平洋龙法两项（《葬书》「高一寸为山」+ 平洋忌避）；仅注记不计分 */}
                              <FlatlandMoundNote fm={(mainResult?.details as any)?.flatlandMound} />
                              <FlatlandPitfallsNote fp={(mainResult?.details as any)?.flatlandPitfalls} />
                              {/* B1033：水口**关拦**提示（advisory-only，不改评分）——综合水口砂类与形法关锁判定 */}
                              {(() => {
                                const ptDf = (mainResult?.details as any)?.bestPoints?.[i]?.dragonFeatures;
                                const sands = (ptDf?.waterMouthSands ?? []) as Array<{ kind?: string }>;
                                const kinds = sands.map((x) => x?.kind ?? '').filter(Boolean);
                                const wg = ((mainResult?.details as any)?.waterGateInfo ?? (mainResult?.details as any)?.waterGate) as { isLocked?: boolean } | undefined;
                                const adv = waterGateLockAdvisory({ sandKinds: kinds, isLocked: wg?.isLocked });
                                if (adv.level === 'unknown') return null;
                                const tone =
                                  adv.level === 'well-locked'
                                    ? 'text-emerald-400'
                                    : adv.level === 'partly-locked'
                                      ? 'text-amber-400'
                                      : 'text-rose-400';
                                const label =
                                  adv.level === 'well-locked' ? '关拦有力' : adv.level === 'partly-locked' ? '部分关拦' : '未见关拦';
                                return (
                                  <div className="text-[11px] mt-0.5">
                                    <span className={tone}>水口{label}：</span>
                                    <span className="text-slate-500">{adv.note}</span>
                                  </div>
                                );
                              })()}
                              {/* B1034：龙水**交会**联合判读（《葬经》「界水而止」；advisory-only） */}
                              {(() => {
                                const vein = (dragonVeins ?? [])[0];
                                const waterPath = (() => {
                                  const list = ((mainResult?.details as any)?.waterFeaturesList ?? []) as Array<{ path?: [number, number][] }>;
                                  return list.find((w) => (w?.path?.length ?? 0) >= 2)?.path;
                                })();
                                if (!vein?.path?.length || !waterPath) return null;
                                const xuePos = (mainResult?.details as any)?.bestPoints?.[i]?.coordinates as [number, number] | undefined;
                                const m = analyzeDragonWaterMeeting({
                                  veinPath: vein.path as [number, number][],
                                  waterPath,
                                  xuePos: xuePos ?? null,
                                });
                                if (!m) return null;
                                const tone2 =
                                  m.relation === 'meet' ? 'text-emerald-400'
                                    : m.relation === 'parallel' ? 'text-rose-400'
                                      : m.relation === 'perpendicular' ? 'text-amber-400' : 'text-slate-400';
                                const tag =
                                  m.relation === 'meet' ? '龙水交会'
                                    : m.relation === 'parallel' ? '龙水顺行'
                                      : m.relation === 'perpendicular' ? '水正交龙'
                                        : m.relation === 'near' ? '龙水邻近' : '龙水相隔远';
                                return (
                                  <div className="text-[11px] mt-0.5">
                                    <span className={tone2}>{tag}：</span>
                                    <span className="text-slate-500">{m.note.replace(/[*]{2}/g, '')}</span>
                                  </div>
                                );
                              })()}
                              {/* B1053：地形骨架摘要（脊/谷 + 龙脊对偶 + 水谷对偶；advisory-only，引擎侧一次计算） */}
                              {(() => {
                                const sk = (mainResult?.details as any)?.terrainSkeleton as TerrainSkeletonSummary | null | undefined;
                                if (!sk) return null;
                                const toneAxis = (lv?: string) =>
                                  lv === '同轴' ? 'text-emerald-400' : lv === '斜交' ? 'text-amber-400' : lv === '分歧' ? 'text-rose-400' : 'text-slate-400';
                                const toneOf = (lv?: string) =>
                                  lv === '贴合' ? 'text-emerald-400' : lv === '基本贴合' ? 'text-amber-400' : lv === '偏离' ? 'text-rose-400' : 'text-slate-400';
                                return (
                                  <div className="text-[11px] mt-0.5 space-y-0.5">
                                    <div><span className="text-slate-500">{sk.note.replace(/[*]{2}/g, '')}</span></div>
                                    {sk.dragonRidge && (
                                      <div><span className={toneOf(sk.dragonRidge.level)}>龙脊对偶：</span>
                                        <span className="text-slate-500">{sk.dragonRidge.note.replace(/[*]{2}/g, '')}</span></div>
                                    )}
                                    {sk.waterValley && (
                                      <div><span className={toneOf(sk.waterValley.level)}>水谷对偶：</span>
                                        <span className="text-slate-500">{sk.waterValley.note.replace(/[*]{2}/g, '')}</span></div>
                                    )}
                                    {sk.dragonBearing && (
                                      <div><span className={toneAxis(sk.dragonBearing.level)}>入首对偶：</span>
                                        <span className="text-slate-500">{sk.dragonBearing.note.replace(/[*]{2}/g, '')}</span></div>
                                    )}
                                    {sk.waterValleyBearing && (
                                      <div><span className={toneAxis(sk.waterValleyBearing.level)}>水口对偶（{sk.waterValleyBearing.level}）：</span>
                                        <span className="text-slate-500">{sk.waterValleyBearing.note.replace(/[*]{2}/g, '')}</span></div>
                                    )}
                                    {/* B2773c：数据完整性——无洼地/无山径也明示（行不再静默消失） */}
                                    {sk.siteDrainage?.level ? (
                                      <div><span className={sk.siteDrainage.level === '浸葬风险' ? 'text-rose-400' : 'text-amber-400'}>穴场排水（{sk.siteDrainage.level}）：</span>
                                        <span className="text-slate-500">{(sk.siteDrainage.caveat ?? '').replace(/[*]{2}/g, '')}</span></div>
                                    ) : (
                                      <div><span className="text-emerald-400">穴场排水（无险）：</span>
                                        <span className="text-slate-500">{sk.siteDrainage ? '穴场周边无洼地积聚，雨水自然外排' : '穴场排水未计算（无穴点或网格超限）'}</span></div>
                                    )}
                                    {sk.trailRidge?.level ? (
                                      <div><span className={sk.trailRidge.level === '贴合' ? 'text-emerald-400' : sk.trailRidge.level === '基本贴合' ? 'text-amber-400' : 'text-rose-400'}>山径对偶（{sk.trailRidge.level}）：</span>
                                        <span className="text-slate-500">「路随山走」，山径应循龙脉山脊而行</span></div>
                                    ) : (
                                      <div><span className="text-slate-400">山径对偶（未检出）：</span>
                                        <span className="text-slate-500">分析范围内 OSM 无山径要素或无山脊参考，「路随山走」无从校验</span></div>
                                    )}
                                    {sk.contourDragon?.level && (
                                      <div><span className={sk.contourDragon.level === '顺脊' ? 'text-emerald-400' : sk.contourDragon.level === '基本顺脊' ? 'text-amber-400' : 'text-rose-400'}>等高线形态（{sk.contourDragon.level}）：</span>
                                        <span className="text-slate-500">主脉与海拔带骨架自洽度（DEM 派生，供参考不评分）</span></div>
                                    )}
                                  </div>
                                );
                              })()}
                                                          {/* B2517：卫星 NDWI × OSM 水体交叉校验（多源相互校验——栅格信号×矢量标注） */}
                              {(() => {
                                const swc = (mainResult?.details as any)?.satelliteWaterCross as { status: string; source?: 'ndwi' | 'imagery_rgb'; ndwiMedian: number | null; ndwiWaterRatio: number | null; osmWaterCount: number; sampledCount: number; note: string } | null | undefined;
                                /**
                                 * B4440 —— **证据来源必须标出来**：NDWI 源（`io.biodiversity.ro`）已 DNS 永久失效，
                                 * 现在实际跑的是**天地图 18 级影像 RGB 分类**。都叫"卫星"会让读者以为是同一路数据。
                                 */
                                if (!swc) return null;
                                const swcTone = swc.status === 'confirm' ? 'text-emerald-400'
                                  : swc.status === 'mismatch_osm_only' || swc.status === 'satellite_only' ? 'text-amber-400'
                                  : 'text-slate-400';
                                const swcLabel = swc.status === 'confirm' ? '两源一致'
                                  : swc.status === 'mismatch_osm_only' ? 'OSM有水/卫星非水'
                                  : swc.status === 'satellite_only' ? '卫星见水/OSM缺失'
                                  : swc.status === 'both_silent' ? '两源均无水'
                                  : '卫星不可用';
                                return (
                                  <div data-testid="yin_satellite_water_cross"><span className={swcTone}>
                                    {swc.source === 'imagery_rgb' ? '影像×地图水体校验' : '卫星×地图水体校验'}（{swc.source === 'imagery_rgb' ? '天地图影像RGB' : 'NDWI'}）【{swcLabel}】：</span>
                                    <span className="text-slate-500">{swc.note.replace(/[*]{2}/g, '')}</span></div>
                                );
                              })()}
                              {/* B2596：卫星 NDVI 植被 × DEM 童山交叉校验（第四源：卫星图片级草木疏密证据，《葬书》五不葬童山） */}
                              {(() => {
                                const svc = (mainResult?.details as any)?.satelliteVegetationCross as { status: string; ndviAtXue: number | null; ndviMedian: number | null; barrenRatio: number | null; demXueScore: number | null; note: string } | null | undefined;
                                if (!svc) return null;
                                const svcTone = svc.status === 'confirm_lush' ? 'text-emerald-400'
                                  : svc.status === 'confirm_barren' ? 'text-rose-400'
                                  : svc.status === 'dem_only_barren' || svc.status === 'satellite_only_barren' ? 'text-amber-400'
                                  : 'text-slate-400';
                                const svcLabel = svc.status === 'confirm_lush' ? '两源一致植被正常'
                                  : svc.status === 'confirm_barren' ? '两源一致判童山'
                                  : svc.status === 'dem_only_barren' ? '仅DEM判童山/卫星见植被'
                                  : svc.status === 'satellite_only_barren' ? '仅卫星见裸地/DEM未见'
                                  : svc.status === 'both_normal' ? '过渡带无异常'
                                  : '卫星不可用';
                                return (
                                  <div><span className={svcTone}>卫星×地形童山校验【{svcLabel}】：</span>
                                    <span className="text-slate-500">{svc.note.replace(/[*]{2}/g, '')}</span></div>
                                );
                              })()}
</div>
                            <div className="text-[11px]">
                              <div className="text-amber-300 font-medium mb-0.5">🕳 穴形评语 <span data-fs-term="xue_wokan" className="text-cyan-400 underline cursor-pointer font-normal">📖</span></div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">穴型:</span>
                                <span className="text-slate-300">{p.xueType || '未知'} · {terrainTypeLabel[terrainType] || '平原'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">穴分:</span>
                                <span className={p.scores?.xue >= 70 ? 'text-green-400' : p.scores?.xue >= 50 ? 'text-yellow-400' : 'text-red-400'}>
                                  {p.scores?.xue ?? 0}分 · {p.scores?.xue >= 80 ? '穴场平坦，藏风聚气' : p.scores?.xue >= 60 ? '穴形适中，可用' : '穴场稍逊，须加审视'}
                                </span>
                              </div>
                              {p.notes && <div className="text-[11px] text-slate-400 italic mt-0.5">{p.notes.split('，').slice(0, 3).join('，')}</div>}
                              {(p as XuePoint).daozhang && (
                                <div className="flex justify-between mt-0.5">
                                  <span className="text-slate-500">倒杖:</span>
                                  <span className="text-purple-300" title={(p as XuePoint).daozhang!.reason}>{(p as XuePoint).daozhang!.method}（{(p as XuePoint).daozhang!.reason.split('，')[0]}）</span>
                                </div>
                              )}
                            </div>
                            <div className="text-[11px]">
                              <div className="text-amber-300 font-medium mb-0.5">⛰ 朝案关系</div>
                              {tableMountainData && <div className="flex justify-between"><span className="text-slate-500">案山:</span><span className="text-slate-300">{tableMountainData.shape}{tableMountainData.nineStar ? `·${tableMountainData.nineStar.star}${tableMountainData.nineStar.auspicious ? '吉' : '凶'}` : ''} · {Number.isFinite(Number(tableMountainData.distance)) ? `${Math.round(Number(tableMountainData.distance))}m` : '—m'}</span></div>}
                              {facingMountainData && <div className="flex justify-between"><span className="text-slate-500">朝山:</span><span className="text-slate-300">{facingMountainData.shape}{facingMountainData.nineStar ? `·${facingMountainData.nineStar.star}${facingMountainData.nineStar.auspicious ? '吉' : '凶'}` : ''} · {Number.isFinite(Number(facingMountainData.distance)) ? `${Math.round(Number(facingMountainData.distance))}m` : '—m'}</span></div>}
                              {!tableMountainData && !facingMountainData && <div className="text-slate-500 text-[11px]">暂无朝案数据</div>}
                            </div>
                            <div className="text-[11px]">
                              <div className="text-amber-300 font-medium mb-0.5">🧭 立向评语</div>
                              {p.sittingFacing && <div className="flex justify-between"><span className="text-slate-500">坐向:</span><span className="text-cyan-300">{p.sittingFacing}</span></div>}
                              {p.fenjinAdvisory && (
                                <div className="mt-0.5 rounded bg-slate-900/60 px-1 py-0.5">
                                  <div className="flex justify-between"><span className="text-slate-500">分金:</span><span className="text-amber-300">{p.fenjinAdvisory.tag}</span></div>
                                  <div className="text-[11px] leading-tight text-slate-400">{p.fenjinAdvisory.text}</div>
                                  <div className="text-[11px] text-slate-600">{p.fenjinAdvisory.source}·{p.fenjinAdvisory.passageId}｜不计分 advisory</div>
                                </div>
                              )}
                              <div className="flex justify-between">
                                <span className="text-slate-500">向分:</span>
                                <span className={p.scores?.facing >= 70 ? 'text-green-400' : p.scores?.facing >= 50 ? 'text-yellow-400' : 'text-red-400'}>
                                  {p.scores?.facing ?? 0}分 · {p.scores?.facing >= 80 ? '坐向合龙，分金可用' : p.scores?.facing >= 60 ? '朝向基本合局' : '向法有偏，宜再斟酌'}
                                </span>
                              </div>
                              {p.wuxingValidation && (
                                <div className="text-[11px] text-slate-400 italic mt-0.5">
                                  {p.wuxingValidation.notes}
                                  {p.wuxingValidation.isChuGua && ' ⚠出卦'}
                                </div>
                              )}
                            </div>
                            <div className="text-[11px]">
                              <div className="text-amber-300 font-medium mb-0.5">📜 经典引用</div>
                              <div className="text-[11px] text-slate-400 italic leading-relaxed">
                                {(() => {
                                  const s = p.scores || {};
                                  if (p.score >= 80 && s.dragon >= 75 && s.sand >= 75 && s.water >= 75) return '"龙真穴的，砂水环抱，藏风聚气，主富贵绵长。" —— 《葬书》';
                                  if (p.score >= 70 && s.xue >= 70) return '"穴吉者，葬之者逸；穴凶者，葬之者劳。务须趋吉避凶。" —— 《葬书》';
                                  if (p.score >= 60 && s.water >= 60) return '"未看山，先看水，有山无水休寻地。" —— 《地理人子须知》';
                                  if (s.facing < 50 || (p.wuxingValidation?.isChuGua)) return '"坐向一差，吉凶相反；出卦之乡，终招灾祸。" —— 《天玉经》';
                                  if (p.score >= 60) return '"龙脉行度，开帐过峡，束气结穴，各有其法。" —— 《地理人子须知》';
                                  return '"砂飞水走，龙脉不驻，穴虽成形，气尚未聚。" —— 《撼龙经》';
                                })()}
                              </div>
                            </div>
                            {p.luopan && (
                              <div className="text-[11px] text-amber-400/60 pt-0.5 border-t border-[#2a2a4e]/30">
                                {p.luopan.sitting}{p.luopan.facing} · {p.luopan.mainFenjin?.fenjin}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </FloatingInfoCard>
            )}

            {/* P0 剖面图：龙脉纵剖 + 穴场横剖 */}
            {fullDemData && activePoint?.coordinates && (
              <FloatingInfoCard title="剖面图 · 龙脉起伏" icon={<Mountain className="w-3 h-3" />}>
                <React.Suspense fallback={<div className="text-[11px] text-slate-500 py-2 text-center">剖面图生成中...</div>}>
                  <XueCrossSectionChartLazy
                    dem={fullDemData}
                    xueCoord={activePoint.coordinates}
                    facing={facingDegree}
                    veinPath={((dragonVeins.find((v: any) => v.level === 'main') || dragonVeins[0]) as any)?.path}
                    gorges={filteredGorges.map(g => g.coord)}
                  />
                </React.Suspense>
              </FloatingInfoCard>
            )}

            {/* 穴位详析（当前选中穴位的完整信息） */}
            {activePoint && (
              <FloatingInfoCard title={`穴位详析 #${activeXueIndex + 1}`} icon={<MapPin className="w-3 h-3" />}>
                <div className="text-[11px] space-y-0.5 mb-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">坐标:</span>
                    <span className="text-slate-300 font-mono text-[11px]">
                      {activePoint.coordinates?.[0]?.toFixed(5)}, {activePoint.coordinates?.[1]?.toFixed(5)}
                    </span>
                  </div>
                  {activePoint.xueType && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">类型:</span>
                      <span className={activePoint.xueType === '正穴' ? 'text-green-400' : 'text-yellow-400'}>{activePoint.xueType}</span>
                    </div>
                  )}
                </div>
                {activePoint.luopan && (
                  <div className="border-t border-[#2a2a4e]/40 pt-1 mb-1.5">
                    <div className="text-[11px] text-amber-300 font-medium mb-0.5">🧭 坐向分金</div>
                    <div className="text-[11px] space-y-0.5">
                      <div className="flex justify-between">
                        <span className="text-slate-500">坐向:</span>
                        <span className="text-slate-200">{activePoint.luopan.sitting} → {activePoint.luopan.facing}</span>
                      </div>
                      {activePoint.luopan.mainFenjin && (
                        <>
                          <div className="flex justify-between">
                            <span className="text-slate-500">分金:</span>
                            <span className="text-amber-300">{activePoint.luopan.mainFenjin.fenjin}</span>
                          </div>
                          {activePoint.luopan.mainFenjin.dragon72 && (
                            <div className="flex justify-between">
                              <span className="text-slate-500">72龙:</span>
                              <span className="text-slate-300">{activePoint.luopan.mainFenjin.dragon72}</span>
                            </div>
                          )}
                          {activePoint.luopan.mainFenjin.wuxing && (
                            <div className="flex justify-between">
                              <span className="text-slate-500">纳音五行:</span>
                              <span className="text-cyan-300">{activePoint.luopan.mainFenjin.wuxing}</span>
                            </div>
                          )}
                        </>
                      )}
                      {activePoint.luopan.jianFenjin && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">兼向:</span>
                          <span className="text-orange-300">{activePoint.luopan.jianFenjin.fenjin}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {(() => {
                  const bp = (mainResult?.details as any)?.bestPoints?.[activeXueIndex];
                  const fs = bp?.fourSymbols || fourSymbolsData;
                  if (!fs) return null;
                  return (
                    <div className="border-t border-[#2a2a4e]/40 pt-1 mb-1.5">
                      <div className="text-[11px] text-amber-300 font-medium mb-0.5">🏔 四象详评</div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px]">
                        {([
                          { key: 'qinglong' as const, label: '青龙', icon: '🐉' },
                          { key: 'baihu' as const, label: '白虎', icon: '🐅' },
                          { key: 'zhuque' as const, label: '朱雀', icon: '🐦' },
                          { key: 'xuanwu' as const, label: '玄武', icon: '🐢' },
                        ]).map(({ key, label, icon }) => {
                          const f = fs[key]; if (!f) return null;
                          return (
                            <div key={key} className="flex justify-between">
                              <span className="text-slate-400">{icon}{label}</span>
                              <span className={`font-bold ${f.score >= 70 ? 'text-green-400' : f.score >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>{f.score}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  const bp = (mainResult?.details as any)?.bestPoints?.[activeXueIndex];
                  const wd = bp?.waterDetails;
                  if (!wd) return null;
                  return (
                    <div className="border-t border-[#2a2a4e]/40 pt-1 mb-1.5">
                      <div className="text-[11px] text-amber-300 font-medium mb-0.5">💧 水法详评</div>
                      <div className="text-[11px] space-y-0.5">
                        {wd.entry && <div className="flex justify-between"><span className="text-slate-500">来水:</span><span className="text-cyan-300">{wd.entry}</span></div>}
                        {wd.exit && <div className="flex justify-between"><span className="text-slate-500">去水:</span><span className="text-blue-300">{wd.exit}</span></div>}
                        {wd.sanheResult && <div className="text-[11px] text-slate-400 mt-0.5 italic">{wd.sanheResult}</div>}
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  // V4b 可视化提升：外煞明细（穿心/天斩/凹风/路冲/向不合龙 + 格局破败 pitfalls）——b_viz 审查断链修复
                  const bp = (mainResult?.details as any)?.bestPoints?.[activeXueIndex] || activePoint;
                  const shaList: Array<{ name: string; severity: string; distance?: number; direction?: number }> = bp?.shaDetected ?? [];
                  const pitfalls: string[] = bp?.pitfalls ?? [];
                  // B933 显示补建：硬否决信息（selectBestXuePoints 格局有破时降档标注）
                  // ——该字段此前全程无组件消费（唯一零引用硕果）
                  const veto = bp?.veto as { vetoed?: boolean; reasons?: string[]; details?: { reason: string; detail: string }[] } | undefined;
                  const vetoReasons: string[] = veto?.vetoed ? (veto.reasons ?? []) : [];
                  // B4425：硬否决的实测依据（`detail`），否则只有结论无法判断判据是否过严
                  const vetoDetails: { reason: string; detail: string }[] = veto?.vetoed ? (veto.details ?? []) : [];
                  const shaLv = (lv: string) => lv === 'high' ? '重' : lv === 'medium' ? '中' : '轻';
                  if (shaList.length === 0 && pitfalls.length === 0 && vetoReasons.length === 0) return null;
                  return (
                    <div className="border-t border-[#2a2a4e]/40 pt-1 mb-1.5" data-testid="yin_sha_pitfalls">
                      <div className="text-[11px] text-red-400 font-medium mb-0.5">⚠ 外煞与格局</div>
                      <div className="text-[11px] space-y-0.5">
                        {vetoReasons.length > 0 && (
                          <div className="bg-red-950/30 border border-red-900/40 rounded px-1 py-0.5 mb-0.5">
                            <div className="text-red-300 font-bold">⛔ 硬否决（格局有破，已降档）</div>
                            {/* B4060：**分数链路要能对上** —— 否则用户看到 score 40 与五维分项（龙99/砂47…）冲突。
                                `rawWeightedScore` 是降档前的加权分（B4040 加的），此前只在导出里有、面板没有。 */}
                            {(() => {
                              // B4063：文案逻辑抽成纯函数 `formatScoreChain`（可单测），这里只负责"插在哪"
                              const chain = formatScoreChain(bp?.rawWeightedScore, bp?.score);
                              if (!chain) return null;
                              return <div className="text-amber-300 pl-1">{chain}</div>;
                            })()}
                            {vetoReasons.map((r, i) => (
                              <div key={`v${i}`} className="text-red-400 pl-1">
                                {r}
                                {/* B4425：结论下面挂一条实测依据（可核对） */}
                                {(() => {
                                  const d = vetoDetails.find((x) => x.reason === r);
                                  if (!d) return null;
                                  return (
                                    <div data-testid="yin_veto_detail" className="text-[11px] text-red-300/70 pl-2">
                                      {d.detail}
                                    </div>
                                  );
                                })()}
                              </div>
                            ))}
                          </div>
                        )}
                        {shaList.map((s, i) => (
                          <div key={i} className="flex justify-between">
                            <span className="text-slate-400">⚠ {s.name}</span>
                            <span className={s.severity === 'high' ? 'text-red-400' : s.severity === 'medium' ? 'text-yellow-400' : 'text-slate-400'}>
                              {shaLv(s.severity)}{s.distance ? `·${Math.round(s.distance)}m` : ''}{Number.isFinite(Number(s.direction)) ? `·${Number(s.direction)}°${degToTwentyFourMountain(Number(s.direction)) ? `(${degToTwentyFourMountain(Number(s.direction))}山)` : ''}` : ''} · {classifyShaDetected(s)}
                            </span>
                          </div>
                        ))}
                        {pitfalls.map((p, i) => {
                          const pf = formatPitfallDisplay(p);
                          const tone = pf.tone === 'good' ? 'text-emerald-400' : pf.tone === 'warn' ? 'text-amber-400' : 'text-red-400';
                          return (
                            <div key={`p${i}`} className="flex justify-between gap-2">
                              <span className={tone}>{pf.icon} {p}</span>
                              <span className="text-slate-500 shrink-0">{pf.category}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  const df = activePoint.dragonFeatures || dragonFeaturesData;
                  if (!df) return null;
                  const mainVein = dragonVeins.find((v: any) => v.level === 'main') || dragonVeins[0];
                  return (
                    <div className="border-t border-[#2a2a4e]/40 pt-1 mb-1.5">
                      <div className="text-[11px] text-amber-300 font-medium mb-0.5">🐉 龙脉特征</div>
                      <div className="text-[11px] space-y-0.5">
                        {mainVein && <>
                          <div className="flex justify-between"><span className="text-slate-500">强度:</span><span className={`font-bold ${mainVein.strength >= 70 ? 'text-green-400' : mainVein.strength >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>{mainVein.strength}</span></div>
                          {Number.isFinite(Number(mainVein.ridgeContinuity)) && <div className="flex justify-between"><span className="text-slate-500">山脊连续:</span><span className="text-slate-300">{(Number(mainVein.ridgeContinuity) * 100).toFixed(0)}%</span></div>}
                          {/* B3383 平洋龙法：藕断丝连 / 过处如丝如线 / 水绕缠护（仅平原脉输出，悬停看语证） */}
                          {/* B3385 平原兜底脉：低置信标注（微高地起伏，非真水龙） */}
                          {dragonVeins.some((v: any) => v.plainFallback) && (
                            <div className="text-[11px] text-amber-300/80 leading-snug pl-1" title="平原地形无水系/无汇水峰时的微高地起伏脉，仅示地形走向，不作主龙判据">
                              ⚠ 平洋兜底脉（低置信：微高起伏，非真水龙）
                            </div>
                          )}
                          {mainVein.plainDragon && (
                            <div className="flex justify-between" title={(mainVein.plainDragon.notes || []).join('；')}>
                              <span className="text-slate-500">平洋龙法:</span>
                              <span className={mainVein.plainDragon.insufficientSpan ? 'text-slate-400' : mainVein.plainDragon.grade === '吉' ? 'text-green-400' : mainVein.plainDragon.grade === '中' ? 'text-yellow-400' : 'text-red-400'}>
                                {mainVein.plainDragon.insufficientSpan
                                  ? '判据不适用（路径过短）'
                                  : `${mainVein.plainDragon.pattern}·${mainVein.plainDragon.grade}`}
                                {mainVein.plainDragon.threadLike ? ' · 如丝' : ''}
                                {mainVein.plainDragon.lowResCaveat ? '（低分DEM·仅供参考）' : ''}
                              </span>
                            </div>
                          )}
                          {/* B3389：低分 DEM 下平洋判据失真 → 一键高精度复评（2.5km 半宽 ≈ 20-30m 有效分辨率） */}
                          {mainVein.plainDragon?.lowResCaveat && onRerunWithRange && (
                            <div className="flex justify-end">
                              <button
                                onClick={() => onRerunWithRange(2.5)}
                                className="text-[11px] px-1.5 py-0.5 rounded border border-amber-500/50 text-amber-300 hover:bg-amber-900/30"
                                title="以 2.5km 半宽 + 高清网格重算（有效分辨率约 20-30m），平洋微起伏才可辨"
                              >
                                ↑ 30m 精度复评
                              </button>
                            </div>
                          )}
                        </>}
                        {df.gorge && <div className="flex justify-between"><span className="text-slate-500">过峡:</span><span className="text-green-400">有{filteredGorges.length > 0 ? ` · 前${filteredGorges.length}个` : ''}</span></div>}
                        {filteredGorges.length > 0 && <div className="text-[11px] text-slate-500 italic pl-2">已按束气势筛选，显示 {filteredGorges.length} 处优质过峡</div>}
                        {df.constriction && <div className="flex justify-between"><span className="text-slate-500">束气:</span><span className="text-green-400">有</span></div>}
                        {df.fortress && df.fortress.length > 0 && <div className="flex justify-between"><span className="text-slate-500">垣局<span data-fs-term="sand_luocheng" className="text-cyan-400 underline cursor-pointer ml-0.5">📖</span>:</span><span className="text-amber-300">{df.fortress.length}处</span></div>}
                        {/* B1035：**峡中水法**——过峡与最近水体关系（水劫/护送/无水），advisory-only */}
                        {(() => {
                          const gorge = (df.gorge ?? (df.gorgeMorphs?.[0]?.pos)) as [number, number] | undefined;
                          if (!gorge) return null;
                          const paths = ((mainResult?.details as any)?.waterFeaturesList ?? [])
                            .map((w: { path?: [number, number][] }) => w?.path)
                            .filter((p: unknown): p is [number, number][] => Array.isArray(p) && (p as unknown[]).length >= 2);
                          if (!paths.length) return null;
                          const gw = analyzeGorgeWaterRelation({
                            gorgePos: gorge,
                            veinPath: (mainVein?.path as [number, number][] | undefined) ?? undefined,
                            waterPaths: paths,
                          });
                          const tone3 =
                            gw.relation === 'water-along' ? 'text-emerald-400'
                              : gw.relation === 'water-cross' ? 'text-rose-400'
                                : gw.relation === 'water-near' ? 'text-amber-400' : 'text-slate-400';
                          const tag3 =
                            gw.relation === 'water-along' ? '峡中水护送'
                              : gw.relation === 'water-cross' ? '峡中水横交'
                                : gw.relation === 'water-near' ? '峡近水' : '峡中无水';
                          return (
                            <div className="text-[11px] mt-0.5">
                              <span className={tone3}>{tag3}：</span>
                              <span className="text-slate-500">{gw.note.replace(/[*]{2}/g, '')}</span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  const bp = (mainResult?.details as any)?.bestPoints?.[activeXueIndex];
                  const mt = bp?.mingTang || mingTangData;
                  if (!mt) return null;
                  return (
                    <div className="border-t border-[#2a2a4e]/40 pt-1 mb-1.5">
                      <div className="text-[11px] text-amber-300 font-medium mb-0.5">🏛 明堂</div>
                      <div className="text-[11px] space-y-0.5">
                        <div className="flex justify-between"><span className="text-slate-500">形态:</span><span className="text-slate-300">{mt.shape || '—'}</span></div>
                        {mt.area > 0 && <div className="flex justify-between"><span className="text-slate-500">面积:</span><span className="text-slate-300">{(mt.area / 10000).toFixed(1)}万㎡</span></div>}
                        {Number.isFinite(Number(mt.openness)) && <div className="flex justify-between"><span className="text-slate-500">开阔度:</span><span className="text-slate-300">{Number(mt.openness)}%</span></div>}
                        {mt.innerArea > 0 && <div className="flex justify-between"><span className="text-slate-500">内明堂:</span><span className="text-slate-300">{(mt.innerArea / 10000).toFixed(1)}万㎡</span></div>}
                        {mt.outerArea > 0 && <div className="flex justify-between"><span className="text-slate-500">外明堂:</span><span className="text-slate-300">{(mt.outerArea / 10000).toFixed(1)}万㎡</span></div>}
                      </div>
                    </div>
                  );
                })()}
              </FloatingInfoCard>
            )}

            {/* B3291：影像派生（沿岸水缘 + 建成区）——回答「卫星图片识别是否纳入」 */}
            {(satelliteWaterEdge || satelliteBuiltUp) && (
              <FloatingInfoCard title="卫星影像识别" icon={<Eye className="w-3 h-3" />}>
                <div className="space-y-0.5 text-[11px]">
                  {satelliteWaterEdge && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-400">影像水体像元</span>
                        <span className="text-cyan-300">{satelliteWaterEdge.waterPixels}/{satelliteWaterEdge.validPixels}（{Number.isFinite(Number(satelliteWaterEdge.waterRatio)) ? `${(Number(satelliteWaterEdge.waterRatio) * 100).toFixed(1)}%` : '—'}）</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">岸线像元</span>
                        <span className="text-slate-300">{satelliteWaterEdge.shorelinePixels}</span>
                      </div>
                      {satelliteWaterEdge.nearest && (
                        <div className="flex justify-between">
                          <span className="text-slate-400">最近水缘</span>
                          <span className="text-cyan-300">{Number.isFinite(Number(satelliteWaterEdge.nearest.distanceM)) ? `${Number(satelliteWaterEdge.nearest.distanceM)}m` : '—m'} / {Number.isFinite(Number(satelliteWaterEdge.nearest.bearingDeg)) ? `${Number(satelliteWaterEdge.nearest.bearingDeg)}°` : '—°'}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-slate-400">像元分辨率</span>
                        <span className="text-slate-300">约 {Number.isFinite(Number(satelliteWaterEdge.pixelSizeM)) ? `${Number(satelliteWaterEdge.pixelSizeM)}m` : '—m'}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 leading-relaxed">{satelliteWaterEdge.note}</div>
                    </>
                  )}
                  {satelliteShorelineShape && satelliteShorelineShape.shape !== 'none' && (
                    <div className="pt-0.5 border-t border-theme/40">
                      <div className="flex justify-between">
                        <span className="text-slate-400">沿岸形态</span>
                        <span className={
                          satelliteShorelineShape.shape === 'embrace' ? 'text-emerald-300'
                            : satelliteShorelineShape.shape === 'reverse_bow' ? 'text-rose-300'
                              : 'text-slate-300'
                        }>
                          {satelliteShorelineShape.shape === 'embrace' ? '水势环抱'
                            : satelliteShorelineShape.shape === 'reverse_bow' ? '水势反弓'
                              : satelliteShorelineShape.shape === 'enclosed' ? '四面近水' : '近水偏侧'}
                          （置信 {Number.isFinite(Number(satelliteShorelineShape.confidence)) ? `${Math.round(Number(satelliteShorelineShape.confidence) * 100)}%` : '未定'}）
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 leading-relaxed">{satelliteShorelineShape.note}</div>
                    </div>
                  )}
                  {buildingCoverageCross && buildingCoverageCross.status !== 'unavailable' && (
                    <div className="pt-0.5 border-t border-theme/40">
                      <div className="flex justify-between">
                        <span className="text-slate-400">建筑覆盖校验</span>
                        <span className={
                          buildingCoverageCross.status === 'confirm' ? 'text-emerald-300'
                            : buildingCoverageCross.status === 'osm_missing' ? 'text-rose-300'
                              : 'text-slate-300'
                        }>
                          {buildingCoverageCross.status === 'confirm' ? '两源一致'
                            : buildingCoverageCross.status === 'osm_missing' ? '⚠ OSM 可能漏测'
                              : buildingCoverageCross.status === 'image_sparse' ? '影像偏稀（以 OSM 为准）'
                                : '一致低密度'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 leading-relaxed">{buildingCoverageCross.note}</div>
                    </div>
                  )}
                  {satelliteBuiltUp && (
                    <div className="pt-0.5 border-t border-theme/40">
                      <div className="flex justify-between">
                        <span className="text-slate-400">建成区/裸地占比</span>
                        <span className="text-amber-300">{Number.isFinite(Number(satelliteBuiltUp.lowVegRatio)) ? `${(Number(satelliteBuiltUp.lowVegRatio) * 100).toFixed(1)}%` : '—'}</span>
                      </div>
                      <div className="text-[11px] text-amber-300/80 leading-relaxed">{satelliteBuiltUp.note}</div>
                    </div>
                  )}
                </div>
              </FloatingInfoCard>
            )}

            {/* B3288：评估模式结论（既有穴/坟——与寻穴同一计算链） */}
            {existingXueEvaluation && (
              <FloatingInfoCard title="穴位评估结论" icon={<Compass className="w-3 h-3" />}>
                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between items-center">
                    <span className={
                      existingXueEvaluation.level === 'good' ? 'text-emerald-400 font-bold'
                        : existingXueEvaluation.level === 'fair' ? 'text-sky-400 font-bold'
                          : existingXueEvaluation.level === 'poor' ? 'text-amber-400 font-bold'
                            : 'text-rose-400 font-bold'
                    }>{existingXueEvaluation.levelLabel}</span>
                    <span className="text-slate-300">评分 {existingXueEvaluation.totalScore}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    评估点 {existingXueEvaluation.coord[0].toFixed(5)}, {existingXueEvaluation.coord[1].toFixed(5)} · 朝向 {existingXueEvaluation.facing}°{existingXueEvaluation.idealFacingDeg != null ? ` · 理想 ${existingXueEvaluation.idealFacingDeg}°` : ''}
                  </div>
                  {/* B3309：粗 DEM 置信限制（不得单方面否定该穴） */}
                  {existingXueEvaluation.dataQuality?.coarse && existingXueEvaluation.dataQuality.caveat && (
                    <div className="text-[11px] leading-relaxed text-amber-300/90 border border-amber-700/40 rounded px-1 py-0.5 bg-amber-950/20">
                      ⚠ {existingXueEvaluation.dataQuality.caveat}
                      {/* B3312：一键复评 CTA 置于左侧工具栏（本面板右侧被龙脉清单浮层覆盖，按钮不可点） */}
                      <span className="block mt-1 text-[11px] text-amber-200/80">
                        ↳ 可用左侧「寻龙范围」下方的「缩小到 5km 并复评」按钮执行
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-5 gap-1 pt-0.5">
                    {([['龙', existingXueEvaluation.dimensions.dragon], ['砂', existingXueEvaluation.dimensions.sand],
                       ['水', existingXueEvaluation.dimensions.water], ['穴', existingXueEvaluation.dimensions.xue],
                       ['向', existingXueEvaluation.dimensions.facing]] as const).map(([k, v]) => (
                      <div key={k} className="rounded bg-theme-inset border border-theme px-1 py-0.5 text-center">
                        <div className="text-[11px] font-bold text-slate-200">{v}</div>
                        <div className="text-[11px] text-slate-500">{k}</div>
                      </div>
                    ))}
                  </div>
                  <div className={`leading-relaxed ${existingXueEvaluation.dragonRelation.onVein ? 'text-emerald-300' : 'text-amber-300'}`}>

                    🐉 {existingXueEvaluation.dragonRelation.note}

                  </div>

                  {/**

                    * B4411 —— **"为什么这一维只有这么多分"要能看见**。

                    * 原来卡片只给 龙75/砂62/水0/穴81/向47 五个数字，用户无从判断 `水 0` 是

                    * "范围里没水"、"水法不合"还是"被外煞扣光"。明细本来在评分链里算过，只是没带出来。

                    * 这里取**最低那一维**，列出它贡献为 0 / 为负的因子（最多 2 条）。

                    */}

                  {(() => {
                    /**
                     * B4430 —— 规则抽到 `pickLowestReason()`（纯模块，单点可测）；
                     * 面板只负责"插在哪"。此前规则写在 JSX 里，锁只能复刻一份来断言。
                     */
                    const picked = pickLowestReason(existingXueEvaluation);
                    if (!picked) return null;
                    return (
                      <div className="pt-0.5 border-t border-theme/40" data-testid="yin_xue_lowest_reason">
                        <div className="text-amber-300">最低项 {picked.label}（{picked.score} 分）为什么</div>
                        {picked.factors.map((f, i) => (
                          <div key={i} className="text-[11px] text-slate-400 leading-relaxed">
                            · {f.name}：{f.measurement}{f.reasoning ? ` —— ${f.reasoning}` : ''}
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  {existingXueEvaluation.issues.length > 0 && (
                    <div className="pt-0.5 border-t border-theme/40">
                      <div className="text-rose-300">问题（{existingXueEvaluation.issues.length}）</div>
                      {existingXueEvaluation.issues.slice(0, 6).map((it, i) => (
                        <div key={i} className="text-[11px] text-slate-400 leading-relaxed">
                          · {it.kind === 'sha' ? `【${it.severity ?? ''}】` : ''}{it.name}{it.distance != null ? `（${it.distance}m）` : ''}：{it.description}
                        </div>
                      ))}
                      {/* B4606：只列前 6 条时写出剩余数（标题已给总数，但用户仍不知被截断） */}
                      {existingXueEvaluation.issues.length > 6 && (
                        <div className="text-[11px] text-slate-600 italic" data-testid="yin_issues_more">
                          …另有 {existingXueEvaluation.issues.length - 6} 条未列出
                        </div>
                      )}
                    </div>
                  )}
                  {existingXueEvaluation.suggestions.length > 0 && (
                    <div className="pt-0.5 border-t border-theme/40">
                      <div className="text-sky-300">优化建议</div>
                      {existingXueEvaluation.suggestions.map((sg, i) => (
                        <div key={i} className="text-[11px] text-sky-200/85 leading-relaxed">· {sg}</div>
                      ))}
                    </div>
                  )}
                </div>
              </FloatingInfoCard>
            )}

                  {/**
                    * B4431 —— **主流程兜底**：历史名墓 → 分析这条路径**不带 `evaluatePoint`**，
                    * 报告的 `existingXueEvaluation` 根本不存在 ⇒ 上面那块（B4411/B4420/B4430）
                    * 在这条主流程里一次都不出现。这里用**当前候选穴**的五维明细兜底渲染，
                    * 标题标明"最优候选穴"以免与"现状穴位评价"混淆。
                    */}
                  {!existingXueEvaluation && activePoint?.scoreBreakdowns && (() => {
                    const picked = pickLowestReason({
                      dimensions: activePoint.scores as unknown as Record<string, number>,
                      breakdowns: activePoint.scoreBreakdowns as unknown as Record<string, { factors?: { name: string; measurement?: string; reasoning?: string; contribution?: number }[] }>,
                    });
                    if (!picked) return null;
                    return (
                      <div className="pt-0.5 border-t border-theme/40" data-testid="yin_xue_lowest_reason">
                        <div className="text-amber-300">最优候选穴 · 最低项 {picked.label}（{picked.score} 分）为什么</div>
                        {picked.factors.map((f, i2) => (
                          <div key={i2} className="text-[11px] text-slate-400 leading-relaxed">
                            · {f.name}：{f.measurement}{f.reasoning ? ` —— ${f.reasoning}` : ''}
                          </div>
                        ))}
                      </div>
                    );
                  })()}

            {/* B3287：寻穴范围报告（限定范围/就近外扩透明化） */}
            {searchRangeReport && (
              <FloatingInfoCard title="寻穴范围" icon={<MapPin className="w-3 h-3" />}>
                <div className="space-y-0.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">模式</span>
                    <span className="text-slate-200">{searchRangeReport.mode === 'strict' ? '严格限定（圆内）' : '范围优先（可就近外扩）'}</span>
                  </div>
                  {searchRangeReport.radiusKm != null && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">半径</span>
                      <span className="text-slate-200">{searchRangeReport.radiusKm * 2}km（半宽 {searchRangeReport.radiusKm}km）</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-400">最优穴</span>
                    <span className={searchRangeReport.bestInRange ? 'text-emerald-400' : 'text-amber-400'}>
                      {searchRangeReport.noCave
                        ? '范围内无合格穴'
                        : searchRangeReport.bestInRange
                          ? '在范围内'
                          : `出界 ${searchRangeReport.bestOutOfRangeM}m`}
                    </span>
                  </div>
                  {searchRangeReport.note && (
                    <div className="text-[11px] text-slate-400 leading-relaxed pt-0.5">{searchRangeReport.note}</div>
                  )}
                </div>
              </FloatingInfoCard>
            )}

            {/* B3286：人工地物清单（桥/塔/风塔/铁路/高建筑——「没识别到，其实有」的可见性补全） */}
            {(() => {
              const hasAny = (osmBridgesData?.length ?? 0) + (osmTowersData?.length ?? 0)
                + (osmRailwaysData?.length ?? 0) + (osmBuildingsData?.length ?? 0) > 0;
              if (!hasAny) return null;
              const row = (icon: string, label: string, arr: any[], fmt: (x: any) => string) => (
                arr && arr.length > 0 ? (
                  <div>
                    <div className="text-slate-300 mb-0.5">{icon} {label} ({arr.length})</div>
                    {arr.slice(0, 3).map((x: any, i: number) => (
                      <div key={i} className="flex justify-between text-[11px]">
                        <span className="text-slate-400">{x.name || '未命名'}</span>
                        <span className="text-slate-500">{fmt(x)}</span>
                      </div>
                    ))}
                    {/* B4815：标题给了总数但只列前 3 条 —— 不说明会被读成"就这些"（与 nearbyHistory 同口径） */}
                    {arr.length > 3 && (
                      <div className="text-[11px] text-slate-500 italic" data-testid="yin_bridge_row_more">…另有 {arr.length - 3} 条</div>
                    )}
                  </div>
                ) : null
              );
              return (
                <FloatingInfoCard title="人工地物（OSM）" icon={<Eye className="w-3 h-3" />}>
                  <div className="space-y-1 text-[11px]">
                    {row('🌉', '桥梁', osmBridgesData, (x) => `${x.bridgeType === 'rail' ? '铁路桥' : '公路桥'} · ${Number.isFinite(Number(x.distance)) ? `${x.distance}m` : '—m'}`)}
                    {row('🗼', '塔类', osmTowersData, (x) => `${x.towerType === 'wind_generator' ? '风塔' : x.towerType}${Number.isFinite(Number(x.height)) ? ` · 高${Math.round(Number(x.height))}m(${x.heightSource === 'osm_height' || x.heightSource === 'osm_generator_height' ? '实测' : x.heightSource === 'osm_levels_estimate' ? '推算' : '估值'})` : ''} · ${Number.isFinite(Number(x.distance)) ? `${x.distance}m` : '—m'}`)}
                    {row('🚄', '铁路', osmRailwaysData, (x) => `${x.railType} · ${Number.isFinite(Number(x.distance)) ? `${x.distance}m` : '—m'}`)}
                    {row('🏢', '高建筑', osmBuildingsData, (x) => `${Number.isFinite(Number(x.height)) ? `高${Math.round(Number(x.height))}m(${x.heightSource === 'osm_height' || x.heightSource === 'osm_generator_height' ? '实测' : x.heightSource === 'osm_levels_estimate' ? '推算' : '估值'})` : '高度未标注'} · ${Number.isFinite(Number(x.distance)) ? `${x.distance}m` : '—m'}`)}
                  </div>
                </FloatingInfoCard>
              );
            })()}

            {/* B3282：寻龙降级归因（低分 DEM 瓶颈可读化——空/合成不得读作「此地无龙」） */}
            {veinDegradation && veinDegradation.level !== 'ok' && (
              <FloatingInfoCard
                title={veinDegradation.level === 'fallback' ? '寻龙精度降级（参考级）' : '寻龙精度降级'}
                icon={<AlertTriangle className="w-3 h-3" />}
              >
                <div className="space-y-1 text-[11px]">
                  <div className="text-amber-300">
                    真实龙脉 {veinDegradation.realVeinCount} 条
                    {veinDegradation.syntheticOnly ? '（当前展示为合成参考脉，不判定主龙）' : ''}
                  </div>
                  {veinDegradation.causes.map((c, i) => (
                    <div key={i} className="text-amber-400/90 leading-relaxed">· {c}</div>
                  ))}
                  {veinDegradation.actions.length > 0 && (
                    <div className="pt-0.5 border-t border-theme/40">
                      <div className="text-sky-300">处置建议</div>
                      {veinDegradation.actions.map((a, i) => (
                        <div key={i} className="text-sky-200/85 leading-relaxed">· {a}</div>
                      ))}
                    </div>
                  )}
                </div>
              </FloatingInfoCard>
            )}

            {/* B3280：水体来源分层诚实标注（无 OSM 覆盖/低精度区的准确性保障——推演水不与实测水同读） */}
            {(() => {
              const wsb = (mainResult?.details as any)?.waterSourceBreakdown as { osm?: number; demInferred?: number } | undefined;
              /** B4437：OSM × DEM 推演交叉校验（B4436 引擎侧产出） */
              const wcv = (mainResult?.details as any)?.waterCrossValidation as WaterCrossInfo | undefined;
              const note = (mainResult?.details as any)?.waterSourceNote as string | undefined;
              if (!wsb || ((wsb.osm ?? 0) === 0 && (wsb.demInferred ?? 0) === 0)) return null;
              /**
               * B4323 —— **取数半径必须显示**（它直接决定结论）。
               *
               * 由来：B4320 把水系取数半径从 3km 放到"跟随寻龙范围（≤15km）"后，同一 20km 地块的
               * 最优穴位移动了 13.5km、综合分 76 → 72（B4322 台账已如实登记）。
               * 但界面上只有"实测水系 81 条 / 推演 4 条"，**看不出是按多大范围取的**——
               * 用户会以为"同一个地方怎么两次结果差这么多"。
               * 这里把 `osmTimings.radius`（水系）与 `nearRadius`（道路/桥塔）直接写出来。
               */
              const ot = (mainResult?.details as any)?.osmTimings as { radius?: number; nearRadius?: number } | undefined;
              const fmtKm = (m?: number) => (typeof m === 'number' && Number.isFinite(m) ? `${(m / 1000).toFixed(1)}km` : null);
              const waterR = fmtKm(ot?.radius);
              const nearR = fmtKm(ot?.nearRadius);
              if (!note && (wsb.demInferred ?? 0) === 0) {
                return (
                  <FloatingInfoCard title="水体来源" icon={<Eye className="w-3 h-3" />}>
                    <div className="text-[11px] text-cyan-400">实测水系 {wsb.osm ?? 0} 条（OSM 矢量测绘源）</div>
                    {waterR && (
                      <div className="text-[11px] text-slate-400" data-testid="yin_fetch_radius">
                        取数范围：水系 {waterR}{nearR ? ` ／ 道路·桥塔 ${nearR}` : ''}
                      </div>
                    )}
                    {/* B4472：缓存数据自曝年龄（最多 24h；实时取数不显示） */}
                    {osmPrefetchNote && (
                      <div data-testid="yin_osm_prefetch_note" className="text-[11px] text-amber-400/90 leading-relaxed">
                        {osmPrefetchNote}
                      </div>
                    )}
                    {/* B4437：最常见形态（无 DEM 推演 ⇒ single-source）也要显示交叉校验 */}
                    <WaterCrossBlock wcv={wcv} />
                    {/* B4444：可信度卡（精简卡路径同样显示） */}
                    <DataTrustBlock trust={(mainResult?.details as any)?.dataTrust} />
                  </FloatingInfoCard>
                );
              }
              return (
                <FloatingInfoCard title="水体来源分层" icon={<AlertTriangle className="w-3 h-3" />}>
                  <div className="space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-cyan-400">实测水系（OSM）</span>
                      <span className="text-slate-300">{wsb.osm ?? 0} 条</span>
                    </div>
                    {(wsb.demInferred ?? 0) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-amber-400">高程推演水系（DEM）</span>
                        <span className="text-slate-300">{wsb.demInferred} 条</span>
                      </div>
                    )}
                    {waterR && (
                      <div className="flex justify-between text-[11px] text-slate-400" data-testid="yin_fetch_radius">
                        <span>取数范围</span>
                        <span>水系 {waterR}{nearR ? ` ／ 道路·桥塔 ${nearR}` : ''}</span>
                      </div>
                    )}
                    {note && <div className="text-[11px] text-amber-400/90 leading-relaxed">{note}</div>}
                    {/* B4472：缓存数据自曝年龄（完整卡路径同样显示） */}
                    {osmPrefetchNote && (
                      <div data-testid="yin_osm_prefetch_note" className="text-[11px] text-amber-400/90 leading-relaxed">
                        {osmPrefetchNote}
                      </div>
                    )}
                    {/* B4437：交叉校验结论上屏（此前只在 recommendations 里） */}
                    <WaterCrossBlock wcv={wcv} />
                    {/* B4444：五路证据可信度（DEM/OSM/水系交叉/卫星水/卫星植被） */}
                    <DataTrustBlock trust={(mainResult?.details as any)?.dataTrust} />
                  </div>
                </FloatingInfoCard>
              );
            })()}

            {/* OSM 识别数据 */}
            {(osmWaterData?.length || osmRoadData?.length
              // B4457：`imagery_only` 时 osmRoadData 为空，旧条件会让"影像见路"这条最该看的提示消失
              || (mainResult?.details as any)?.roadCrossValidation) && (
              <FloatingInfoCard title="OSM 地物识别" icon={<Eye className="w-3 h-3" />}>
                <div className="space-y-1 text-[11px]">
                  {osmWaterData && osmWaterData.length > 0 && (
                    <div>
                      <div className="text-cyan-400 font-medium mb-0.5">💧 水体 ({osmWaterData.length})</div>
                      {visibleReadings(osmWaterData, osmListExpanded, 5).list.map((w: any, i: number) => (
                        <div key={i} className="flex justify-between text-[11px]">
                          <span className="text-slate-400">{w.name}</span>
                          {/* B4446：`distance` 是相对**分析中心**，不是距穴；两口径并排显示（差值大时只显示距穴） */}
                          <span className="text-slate-500">
                            {formatWaterType(w.type)} · {typeof w.distanceFromXueM === 'number'
                              ? (Math.abs((w.distanceFromXueM ?? 0) - (w.distance ?? 0)) > 100
                                ? `距穴 ${w.distanceFromXueM}m（中心 ${w.distance}m）`
                                : `距穴 ${w.distanceFromXueM}m`)
                              : `距中心 ${w.distance}m`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {osmRoadData && osmRoadData.length > 0 && (
                    <div>
                      <div className="text-amber-400 font-medium mb-0.5">🛣 道路 ({osmRoadData.length})</div>
                      {visibleReadings(osmRoadData, osmListExpanded, 5).list.map((r: any, i: number) => (
                        <div key={i} className="flex justify-between text-[11px]">
                          <span className="text-slate-400">{r.name}</span>
                          <span className="text-slate-500">
                            {formatRoadType(r.type)} · {Number.isFinite(Number(r.distanceFromXueM)) ? `距穴 ${Number(r.distanceFromXueM)}m` : Number.isFinite(Number(r.distance)) ? `距中心 ${Number(r.distance)}m` : '距—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {/* B4457：道路交叉校验（OSM 矢量 × 影像 RGB 线状地物） */}
                  <RoadCrossBlock rc={(mainResult?.details as any)?.roadCrossValidation} />
                  {/* B4576：水体/道路列表可展开（折叠态写明"共 N 条，已列前 5"） */}
                  {(() => {
                    const w = visibleReadings(osmWaterData ?? [], osmListExpanded, 5);
                    const r5 = visibleReadings(osmRoadData ?? [], osmListExpanded, 5);
                    const note = w.canExpand || r5.canExpand
                      ? (osmListExpanded ? '已展开全部' : '已列前 5 条')
                      : '';
                    if (!note) return null;
                    return (
                      <div className="flex items-center gap-2 pt-0.5" data-testid="yin_osm_list_expand">
                        <span className="text-[11px] text-slate-500">
                          水体 {w.list.length}/{Array.isArray(osmWaterData) ? osmWaterData.length : 0}
                          {' · '}道路 {r5.list.length}/{Array.isArray(osmRoadData) ? osmRoadData.length : 0}（{note}）
                        </span>
                        <button
                          type="button"
                          onClick={() => setOsmListExpanded(!osmListExpanded)}
                          className="text-[11px] text-amber-400 hover:text-amber-300 underline underline-offset-2"
                        >
                          {osmListExpanded ? '收起' : '展开全部'}
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </FloatingInfoCard>
            )}

            {/* 龙脉信息 */}
            {dragonVeins.length > 0 && (
              <FloatingInfoCard title="龙脉" icon={<Mountain className="w-3 h-3" />}>
                <div className="space-y-0.5">
                  {dragonVeins.map((v: any, i: number) => (
                    <div key={i} className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">
                        {v.level === 'main' ? '主龙' : v.level === 'branch' ? '支龙' : '砂手'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <div className="w-12 h-1 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${v.strength}%`,
                              backgroundColor: v.strength >= 70 ? '#4CAF50' : v.strength >= 50 ? '#FFD700' : '#F44336',
                            }}
                          />
                        </div>
                        <span className="text-slate-300 w-6 text-right">{v.strength}</span>
                        {Number.isFinite(Number(v.ridgeContinuity)) && (
                          <span
                            className="text-[11px] px-1 rounded"
                            style={{
                              color: v.ridgeContinuity >= 0.7 ? '#4CAF50' : v.ridgeContinuity >= 0.4 ? '#FFD700' : '#F44336',
                              backgroundColor: 'rgba(255,255,255,0.05)',
                            }}
                            title={`山脊连续性: ${Math.round(v.ridgeContinuity * 100)}%`}
                          >
                            脊{Math.round(v.ridgeContinuity * 100)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </FloatingInfoCard>
            )}

            {/* 水法信息 */}
            {(waterFeatureCount > 0 || waterDetails) && (
              <FloatingInfoCard title="水法" icon={<Droplets className="w-3 h-3" />}>
                <div className="space-y-0.5 text-[11px]">
                  {waterFeatureCount > 0 && (
                    <div className="text-slate-300">{waterFeatureCount} 条水系</div>
                  )}
                  {waterDetails?.entry && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">来水:</span>
                      <span className="text-cyan-300">{waterDetails.entry}</span>
                    </div>
                  )}
                  {waterDetails?.exit && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">去水:</span>
                      <span className="text-blue-300">{waterDetails.exit}</span>
                    </div>
                  )}
                  {waterDetails?.sanheResult && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">三合:</span>
                      <span className={waterDetails.sanheResult.includes('吉') ? 'text-green-400' : 'text-red-400'}>
                        {waterDetails.sanheResult}
                      </span>
                    </div>
                  )}
                </div>
              </FloatingInfoCard>
            )}

            {/* 四象分析 */}
            {fourSymbolsData && (
              <FloatingInfoCard title="四象" icon={<span className="text-[11px]">🏔</span>}>
                <div className="space-y-1">
                  {([
                    { key: 'qinglong' as const, label: '青龙', color: '#4CAF50', icon: '🐉' },
                    { key: 'baihu' as const, label: '白虎', color: '#FFD700', icon: '🐅' },
                    { key: 'zhuque' as const, label: '朱雀', color: '#F44336', icon: '🐦' },
                    { key: 'xuanwu' as const, label: '玄武', color: '#2196F3', icon: '🐢' },
                  ]).map(({ key, label, color, icon }) => {
                    const feat = fourSymbolsData[key];
                    if (!feat) return null;
                    return (
                      <div key={key} className="flex items-center justify-between text-[11px]">
                        <span style={{ color }}>
                          {icon} {label}
                        </span>
                        <span className={`font-bold ${feat.score >= 70 ? 'text-green-400' : feat.score >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                          {feat.score}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </FloatingInfoCard>
            )}

            {/* 山法信息（乐山/鬼山/朝山/案山） */}
            {(facingMountainData || tableMountainData || leShanData || guiShanData) && (
              <FloatingInfoCard title="山法" icon={<Mountain className="w-3 h-3" />}>
                <div className="space-y-1 text-[11px]">
                  {facingMountainData && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">朝山:</span>
                      <span className="text-slate-300">{facingMountainData.direction} · +{Number.isFinite(Number(facingMountainData.height)) ? `${Number(facingMountainData.height)}m` : '—m'} · {Number.isFinite(Number(facingMountainData.distance)) ? `${Number(facingMountainData.distance)}m` : '—m'}{facingMountainData.nineStar && <span className={facingMountainData.nineStar.auspicious ? 'text-green-400 ml-1' : 'text-red-400 ml-1'}>{facingMountainData.nineStar.star}({facingMountainData.nineStar.wuxing}){facingMountainData.nineStar.auspicious ? '吉' : '凶'}</span>}</span>
                    </div>
                  )}
                  {tableMountainData && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">案山:</span>
                      <span className="text-slate-300">{tableMountainData.direction} · +{Number.isFinite(Number(tableMountainData.height)) ? `${Number(tableMountainData.height)}m` : '—m'} · {Number.isFinite(Number(tableMountainData.distance)) ? `${Number(tableMountainData.distance)}m` : '—m'}{tableMountainData.nineStar && <span className={tableMountainData.nineStar.auspicious ? 'text-green-400 ml-1' : 'text-red-400 ml-1'}>{tableMountainData.nineStar.star}({tableMountainData.nineStar.wuxing}){tableMountainData.nineStar.auspicious ? '吉' : '凶'}</span>}</span>
                    </div>
                  )}
                  {leShanData && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">乐山<span data-fs-term="sand_leshan" className="text-cyan-400 underline cursor-pointer ml-0.5">📖</span>:</span>
                      <span className="text-slate-300">{leShanData.direction} · +{Number.isFinite(Number(leShanData.height)) ? `${Number(leShanData.height)}m` : '—m'} · {Number.isFinite(Number(leShanData.distance)) ? `${Number(leShanData.distance)}m` : '—m'}</span>
                    </div>
                  )}
                  {guiShanData && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">鬼山<span data-fs-term="sand_guixing" className="text-cyan-400 underline cursor-pointer ml-0.5">📖</span>:</span>
                      <span className="text-slate-300">{guiShanData.direction} · +{Number.isFinite(Number(guiShanData.height)) ? `${Number(guiShanData.height)}m` : '—m'} · {Number.isFinite(Number(guiShanData.distance)) ? `${Number(guiShanData.distance)}m` : '—m'}</span>
                    </div>
                  )}
                  {/* 富信息版：未找到时展示原因（leShanDetail/guiShanDetail 契约键） */}
                  {!leShanData && leShanDetailData && !leShanDetailData.found && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">乐山:</span>
                      <span className="text-slate-500 italic">未识别（{leShanDetailData.reason || '穴后无合格辅弼峰'}）</span>
                    </div>
                  )}
                  {!guiShanData && guiShanDetailData && !guiShanDetailData.found && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">鬼山:</span>
                      <span className="text-slate-500 italic">未识别（{guiShanDetailData.reason || '穴后无合格托护砂'}）</span>
                    </div>
                  )}
                  {luMaGuiRenData && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">禄马贵人<span data-fs-term="form_guiren_luma" className="text-cyan-400 underline cursor-pointer ml-0.5">📖</span>:</span>
                      <span className="text-slate-300">{[
                        luMaGuiRenData.lu && `禄${luMaGuiRenData.lu.dir}`,
                        luMaGuiRenData.ma && `马${luMaGuiRenData.ma.dir}`,
                        luMaGuiRenData.gui?.length ? `贵${luMaGuiRenData.gui.map((g: any) => g.dir).join('·')}` : null,
                      ].filter(Boolean).join('、') || '—'}</span>
                    </div>
                  )}
                </div>
              </FloatingInfoCard>
            )}

            {/* 建议 */}
            {mainResult?.recommendations && mainResult.recommendations.length > 0 && (
              <FloatingInfoCard title="建议" icon={<span className="text-[11px]">💡</span>}>
                <ul className="space-y-0.5">
                  {mainResult.recommendations.map((rec: string, i: number) => (
                    <li key={i} className="text-[11px] text-slate-400 list-disc list-inside">{rec}</li>
                  ))}
                </ul>
              </FloatingInfoCard>
            )}

            {/* 理气综合（阶段五批3：旺山旺向/三合取吉/古法判据） */}
            {(wangXiangData || sanheComprehensiveData) && (
              <FloatingInfoCard title="理气·坐向旺相" icon={<Compass className="w-3 h-3" />}>
                <div className="space-y-1 text-[11px]">
                  {/* 坐向总览（details 顶层，取自主穴） */}
                  {typeof (mainResult?.details as any)?.sittingFacing === 'string' && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">坐向:</span>
                      <span className="text-slate-300">{String((mainResult?.details as any).sittingFacing)}{typeof (mainResult?.details as any).facingMountainName === 'string' ? `（朝·${String((mainResult?.details as any).facingMountainName)}）` : ''}</span>
                    </div>
                  )}
                  {wangXiangData && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">旺相判定:</span>
                      <span className={
                        wangXiangData.type === '旺山旺向' || wangXiangData.type === '双旺' ? 'text-green-400'
                          : wangXiangData.type === '兼向' ? 'text-yellow-400' : 'text-slate-300'
                      }>{wangXiangData.type}（{wangXiangData.currentYun}运 · 旺星{wangXiangData.wangStar}）</span>
                    </div>
                  )}
                  {wangXiangData && (
                    <div className="text-slate-500 leading-snug">{wangXiangData.description}</div>
                  )}
                  {sanheComprehensiveData && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">三合取吉:</span>
                      <span className={sanheComprehensiveData.score >= 70 ? 'text-green-400' : sanheComprehensiveData.score >= 50 ? 'text-yellow-400' : 'text-red-400'}>
                        {sanheComprehensiveData.score}分 · {sanheComprehensiveData.notes}
                      </span>
                    </div>
                  )}
                </div>
              </FloatingInfoCard>
            )}

            {/* 龙法分类（阶段五批3：入首/龙势/剥换/开帐 + 坡面形态统计） */}
            {(dragonClassificationData || curvatureStatsData) && (
              <FloatingInfoCard title="龙法·形态量化" icon={<Mountain className="w-3 h-3" />}>
                <div className="space-y-1 text-[11px]">
                  {dragonClassificationData?.rushou && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">入首:</span>
                      <span className="text-slate-300">{dragonClassificationData.rushou.type}{dragonClassificationData.rushou.evidence ? ` · ${dragonClassificationData.rushou.evidence}` : ''}</span>
                    </div>
                  )}
                  {dragonAuthenticityData && (
                    <div className="flex justify-between">
                      <span className="text-slate-500 shrink-0 mr-2">龙真伪:</span>
                      {/* B2607 龙真伪联合裁断直注（人子须知 L476「只入首近穴数节内察之」；三态真/存疑/假） */}
                      <span className={`text-right ${dragonAuthenticityData.verdict === '真' ? 'text-emerald-400' : dragonAuthenticityData.verdict === '假' ? 'text-rose-400' : 'text-amber-400'}`}>
                        {dragonAuthenticityData.verdict}（{Number.isFinite(Number(dragonAuthenticityData.confidence)) ? `${Math.round(Number(dragonAuthenticityData.confidence) * 100)}%` : '置信未定'}）· {dragonAuthenticityData.evidence}
                      </span>
                    </div>
                  )}
                  {dragonClassificationData?.nineShi && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">龙势:</span>
                      <span className="text-slate-300">{dragonClassificationData.nineShi.type}</span>
                    </div>
                  )}
                  {dragonClassificationData?.kaizhangSummary ? (
                    <div className="flex justify-between">
                      <span className="text-slate-500 shrink-0 mr-2">开帐:</span>
                      {/* B1087：开帐摘要直注（引擎侧单一来源；帐阔龙力大） */}
                      <span className="text-slate-300 text-right">{dragonClassificationData.kaizhangSummary.note}</span>
                    </div>
                  ) : null}
                  {dragonClassificationData?.gorgeSummary ? (
                    <div className="flex justify-between">
                      <span className="text-slate-500 shrink-0 mr-2">过峡束气:</span>
                      {/* B1088：束气宽度比直注（蜂腰/束气偏窄/正常档） */}
                      <span className="text-slate-300 text-right">{dragonClassificationData.gorgeSummary.note}</span>
                    </div>
                  ) : null}
                  {dragonClassificationData?.bohuanSummary ? (
                    <div className="flex justify-between">
                      <span className="text-slate-500 shrink-0 mr-2">剥换:</span>
                      {/* B1089：剥换台阶跌落摘要直注 */}
                      <span className="text-slate-300 text-right">{dragonClassificationData.bohuanSummary.note}</span>
                    </div>
                  ) : null}
                  {dragonClassificationData?.chanhuSummary ? (
                    <div className="flex justify-between">
                      <span className="text-slate-500 shrink-0 mr-2">缠护:</span>
                      {/* B1428：缠护重数摘要直注（撼龙经「一重纒是一重关」） */}
                      <span className="text-slate-300 text-right">{dragonClassificationData.chanhuSummary.note}</span>
                    </div>
                  ) : null}
                  {curvatureStatsData && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">坡面:</span>
                      <span className="text-slate-300">凸 {Number.isFinite(Number(curvatureStatsData.convexRatio)) ? `${Math.round(Number(curvatureStatsData.convexRatio) * 100)}%` : '—'} / 凹 {Number.isFinite(Number(curvatureStatsData.concaveRatio)) ? `${Math.round(Number(curvatureStatsData.concaveRatio) * 100)}%` : '—'} / 直 {Number.isFinite(Number(curvatureStatsData.straightRatio)) ? `${Math.round(Number(curvatureStatsData.straightRatio) * 100)}%` : '—'}</span>
                    </div>
                  )}
                </div>
              </FloatingInfoCard>
            )}

            {/* 砂水扩展（阶段五批3：扩展砂/水城/九曲/天门地户 + 形家要素） */}
            {(extendedSandsData?.sands?.length || waterExtendedData || xingjiaElements?.length) && (
              <FloatingInfoCard title="砂水·形家要素" icon={<Waves className="w-3 h-3" />}>
                <div className="space-y-1 text-[11px]">
                  {extendedSandsData?.sands?.length ? (
                    <div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 shrink-0">扩展砂:</span>
                        <span className="text-slate-300 text-right">
                          {extendedSandsData.sands.length} 个（{extendedSandsData.sands.slice(0, 3) /* trunc-ok: 已给总数「N 个」，括号内只列前 3 个 */ .map((s) => {
                            const tone = s.tone === 'auspicious' ? '吉' : s.tone === 'inauspicious' ? '凶' : '';
                            const conf = Number(s.confidence);
                            return `${s.name || s.kind || '砂'}${s.direction ? `·${s.direction}` : ''}${typeof s.distance === 'number' ? `·${Math.round(s.distance)}m` : ''}${tone ? `·${tone}` : ''}${s.confidence != null && Number.isFinite(conf) ? `·${Math.round(conf * 100)}%` : ''}`;
                          }).join('、')}{extendedSandsData.sands.length > 3 ? ' 等' : ''}）
                        </span>
                      </div>
                      {/* B5420：导出 B5392 有砂名/方位/距穴/吉凶/依据，面板此前只有名字 */}
                      {extendedSandsData.sands[0]?.description && (
                        <div className="text-[10px] text-slate-500 pl-1 leading-tight">{extendedSandsData.sands[0].description}</div>
                      )}
                    </div>
                  ) : null}
                  {waterExtendedData?.tianmenDihu && (
                    <div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 shrink-0">天门地户:</span>
                        <span className={(waterExtendedData.tianmenDihu.tianmenOpen && waterExtendedData.tianmenDihu.dihuClosed) ? 'text-green-400' : 'text-yellow-400'}>
                          {formatTianmenDihu(waterExtendedData.tianmenDihu)}
                        </span>
                      </div>
                      {/* B5419：引擎 description 带「天门开/地户闭」的裁断，面板此前只给度数 */}
                      {waterExtendedData.tianmenDihu.description && (
                        <div className="text-[10px] text-slate-500 pl-1 leading-tight">
                          {waterExtendedData.tianmenDihu.description}
                        </div>
                      )}
                    </div>
                  )}
                  {waterExtendedData?.waterJu && (
                    <div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">五大水局:</span>
                        <span className={waterExtendedData.waterJu.tone === 'auspicious' ? 'text-green-400' : waterExtendedData.waterJu.tone === 'inauspicious' ? 'text-red-400' : 'text-yellow-400'}>
                          {waterExtendedData.waterJu.ju} · {waterExtendedData.waterJu.verdict}
                        </span>
                      </div>
                      {/* B5418：导出已带 evidence/confidence，面板此前只有结论 */}
                      {waterExtendedData.waterJu.evidence && (
                        <div className="text-[10px] text-slate-500 pl-1 leading-tight">
                          依据：{waterExtendedData.waterJu.evidence}
                          {waterExtendedData.waterJu.confidence != null
                            && Number.isFinite(Number(waterExtendedData.waterJu.confidence))
                            ? `（置信 ${Math.round(Number(waterExtendedData.waterJu.confidence) * 100)}%）` : ''}
                        </div>
                      )}
                    </div>
                  )}
                  {waterExtendedData?.jiuqu && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">九曲水:</span>
                      <span className="text-slate-300">{waterExtendedData.jiuqu.description || '识别到九曲水流'}</span>
                    </div>
                  )}
                  {/* B5411：cityForms/xiaxuHejin 已在导出五评，面板漏显示 */}
                  {waterExtendedData?.xiaxuHejin?.description && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 shrink-0">峡序合襟:</span>
                      <span className="text-slate-300 text-right">{waterExtendedData.xiaxuHejin.description}</span>
                    </div>
                  )}
                  {waterExtendedData?.cityForms?.length ? (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 shrink-0">城墙水:</span>
                      <span className="text-slate-300 text-right">
                        {waterExtendedData.cityForms.length} 条{(() => {
                          const formsText = formatCityForms([...new Set(waterExtendedData.cityForms.map((c) => c.result?.form ?? '').filter(Boolean))], 3);
                          return formsText ? `（${formsText}）` : '';
                        })()}
                      </span>
                    </div>
                  ) : null}
                  {xingjiaElements?.length ? (
                    <div className="flex justify-between">
                      <span className="text-slate-500">形家要素:</span>
                      <span className="text-slate-300">{xingjiaElements.slice(0, 4).map(e => e.label).join('、')}{xingjiaElements.length > 4 ? ` 等 ${xingjiaElements.length} 项` : ''}</span>
                    </div>
                  ) : null}
                </div>
              </FloatingInfoCard>
            )}

            {/* B805 本地姜峦头诀（E1.6 结构化结果——三畏忌/下砂进神/过峡结穴预测）
                B5388：与导出/快速打印共用 summarizeBendijiang，未判定不再写「均未犯」 */}
            {bendijiangData && (() => {
              const bd = summarizeBendijiang(bendijiangData);
              if (!bd.hasAny) return null;
              return (
                <FloatingInfoCard title="本地姜峦头诀" icon={<BookOpen className="w-3 h-3" />}>
                  <div className="space-y-1 text-[11px]">
                    <div className="text-slate-400">{bd.summary}</div>
                    {bd.rows.map((r) => {
                      const tone = r.state === 'violated' ? 'border-red-500/50 text-red-300'
                        : r.state === 'unknown' ? 'border-amber-500/50 text-amber-300'
                          : 'border-slate-600/50 text-slate-400';
                      return (
                        <div key={r.name} className={`border-l-2 pl-1.5 py-0.5 ${tone}`}>
                          <div>{r.stateLabel} · {r.name}</div>
                          {r.evidence && <div className="text-slate-500">{r.evidence}</div>}
                          {r.passage && <div className="text-slate-600 italic">{r.passage}</div>}
                        </div>
                      );
                    })}
                    {bd.jinshen && (
                      <div className={`border-l-2 pl-1.5 py-0.5 ${bd.jinshen.includes('吉证') ? 'border-emerald-500/50 text-emerald-300' : 'border-slate-600/50 text-slate-400'}`}>
                        {bd.jinshen}
                      </div>
                    )}
                    {bd.predictions.map((p, i) => (
                      <div key={i} className="border-l-2 border-amber-500/30 pl-1.5 py-0.5 text-amber-200">{p}</div>
                    ))}
                  </div>
                </FloatingInfoCard>
              );
            })()}

            {/* 古籍判据原文（阶段五批3：五维评分的古籍断语标准） */}
            {ancientCriteria && (
              <FloatingInfoCard title="评分古籍判据" icon={<BookOpen className="w-3 h-3" />}>
                <div className="space-y-1 text-[11px]">
                  {(['dragon', 'sand', 'water', 'xue', 'facing'] as const).map(k => {
                    const c = ancientCriteria[k];
                    if (!c) return null;
                    const labelK = { dragon: '龙', sand: '砂', water: '水', xue: '穴', facing: '向' }[k];
                    return (
                      <div key={k} className="border-l-2 border-amber-500/30 pl-1.5 py-0.5">
                        <div className="text-slate-400">{labelK}：{c.description}</div>
                        <div className="text-slate-600 italic">{c.references[0]}</div>
                      </div>
                    );
                  })}
                </div>
              </FloatingInfoCard>
            )}

            {/* 古籍引用 */}
            {effectiveReport.ancientReferences && effectiveReport.ancientReferences.length > 0 && (
              <div>
                <Button
                  onClick={() => setShowPassages(!showPassages)}
                  variant="ghost"
                  className="w-full h-auto flex items-center justify-between px-0 py-1 text-[11px] text-slate-400 hover:text-slate-300 hover:bg-transparent"
                >
                  <span>古籍引用 ({effectiveReport.ancientReferences.length})</span>
                  {showPassages ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </Button>
                {showPassages && (
                  <div className="space-y-0.5">
                    {effectiveReport.ancientReferences.map((ref: string, i: number) => (
                      <div key={i} className="text-[11px] text-slate-500 border-l-2 border-amber-500/30 pl-1.5 py-0.5">
                        {ref}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 古籍判据 — 条文规则触发证据链 */}
            {effectiveReport.passageEvidence && effectiveReport.passageEvidence.length > 0 && (
              <div>
                <Button
                  onClick={() => setShowPassageEvidence(!showPassageEvidence)}
                  variant="ghost"
                  className="w-full h-auto flex items-center justify-between px-0 py-1 text-[11px] text-slate-400 hover:text-slate-300 hover:bg-transparent"
                >
                  <span className="flex items-center gap-1">
                    <span className="text-amber-400">⚖</span>
                    古籍判据 ({effectiveReport.passageEvidence.length})
                    {/* B5628：残差（|x|<0.05）不再显示「+0.0」 */}
                    {hasScoreDelta(effectiveReport.passageScoreAdjustment) && (
                      <span className={`ml-1 text-[11px] px-1 rounded ${Number(effectiveReport.passageScoreAdjustment) > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                        {formatScoreDelta(effectiveReport.passageScoreAdjustment)}
                      </span>
                    )}
                  </span>
                  {showPassageEvidence ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </Button>
                {showPassageEvidence && (
                  <div className="space-y-1">
                    {effectiveReport.passageEvidence.map((ev: any, i: number) => (
                      <div key={i} className="bg-[#0d0d1f] rounded border border-[#2a2a4e] p-1.5">
                        <div className="flex items-center gap-1 mb-0.5">
                          {/*
                            B4865 —— **阴宅只消费五维**（`applyPassageEvidenceToScores` 用
                            `if (dim in adjustedScores)`，`overall` 不在五维里 ⇒ 被跳过）。
                            实测 `applicableTo` 含 yin 的 `overall` 维度条文 **662 条**
                            ⇒ 此前它们也显示红/绿 `+N`，用户会以为参与了阴宅计分。
                            与 B4864 的阳宅侧**互为镜像**，判据统一走 `isDimensionScored()`。
                          */}
                          {isDimensionScored(ev.dimension, 'yin') ? (
                            <span className={`text-[11px] font-bold px-1 rounded ${ev.scoreDelta > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                              {ev.scoreDelta > 0 ? '+' : ''}{ev.scoreDelta}
                            </span>
                          ) : (
                            <span
                              className="text-[11px] font-bold px-1 rounded bg-slate-500/20 text-slate-400"
                              title="引据（不参与阴宅计分）：阴宅总分按龙脉/砂手/水法/穴场/朝向五维计分；本条的『综合』判断用于阳宅，此处仅作古籍依据展示"
                              data-testid="yin_passage_evidence_ref"
                            >
                              引据
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500">{ev.dimension === 'dragon' ? '龙脉' : ev.dimension === 'sand' ? '砂手' : ev.dimension === 'water' ? '水法' : ev.dimension === 'xue' ? '穴场' : ev.dimension === 'facing' ? '朝向' : '综合'}</span>
                          <span className="text-[11px] text-amber-400/60 ml-auto">
                            {ev.sourceVerification === 'verified_original' ? '✓原文' : ev.sourceVerification === 'paraphrased' ? '~释义' : '△推断'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 italic border-l border-amber-500/40 pl-1.5 mb-0.5">
                          "{ev.passageText}"
                        </div>
                        <div className="text-[11px] text-slate-500">
                          —《{ev.source}{ev.chapter ? `·${ev.chapter}` : ''}》
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{ev.reasoning}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 结构化引文 — B1695 孤儿修复：results 子项 structuredCitations/passages 聚合展示 */}
            {(() => {
              const sCites = collectAllCitations(effectiveReport.results as any);
              if (!sCites || sCites.length === 0) return null;
              return (
                <div>
                  <Button
                    onClick={() => setShowStructuredCites(!showStructuredCites)}
                    variant="ghost"
                    className="w-full h-auto flex items-center justify-between px-0 py-1 text-[11px] text-slate-400 hover:text-slate-300"
                  >
                    <span className="flex items-center gap-1">
                      <span className="text-cyan-400">📚</span>
                      结构化引文 ({sCites.length})
                    </span>
                    {showStructuredCites ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </Button>
                  {showStructuredCites && (
                    <div className="space-y-1">
                      {sCites.map((c: any, i: number) => (
                        <div key={i} className="bg-[#0d0d1f] rounded border border-[#2a2a4e] p-1.5">
                          <div className="text-[11px] text-cyan-400/80 mb-0.5">
                            《{c.sourceBook}》{c.chapter ? `·${c.chapter}` : ''}
                            <span className="ml-1 text-[11px] px-1 rounded bg-slate-700/50 text-slate-400">{c.sourceVerification}</span>
                          </div>
                          <div className="text-[11px] text-slate-300 leading-relaxed">{c.originalText}</div>
                          {c.relevanceReason && (
                            <div className="text-[11px] text-slate-500 mt-0.5">{c.relevanceReason}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 保存与导出 */}
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                onClick={() => {
                  if (!effectiveReport) return;
                  const ts = new Date().toISOString();
                  const name = saveName || `阴宅分析_${selectedPoint?.[0]?.toFixed(2)}_${ts.slice(0, 10)}`;
                  const data = {
                    name, timestamp: ts, mode: 'yin',
                    selectedPoint, selectedCity, resolution,
                    results: effectiveReport.results,
                    overallScore: effectiveReport.overallScore,
                    ancientReferences: effectiveReport.ancientReferences,
                    bestPoints: bestPoints.slice(0, 3).map((p: any) => ({   // trunc-ok: 本地保存快照只存前 3 个候选点（体积预算，完整报告仍可重新分析）
                      coordinates: p.coordinates, score: p.score, scores: p.scores,
                      luopan: p.luopan, xueType: p.xueType, notes: p.notes,
                    })),
                  };
                  localStorage.setItem(`fengshui_saved_${Date.now()}`, JSON.stringify(data));
                  setSavedList(prev => [{ key: `fengshui_saved_${Date.now()}`, name, time: ts }, ...prev]);
                  setSaveName('');
                  // C线：双写空间数据层（PostGIS优先，失败静默降级本地）
                  if (selectedPoint) {
                    import('../../../services/spatial_data_service')
                      .then(svc => svc.saveAnalysisSnapshot({
                        name,
                        latitude: selectedPoint[0], longitude: selectedPoint[1],
                        locationType: 'yin_house', analysisType: 'yin_house',
                        score: effectiveReport.overallScore,
                        resultData: {
                          overallScore: effectiveReport.overallScore,
                          bestPoints: data.bestPoints,
                          resolution,
                        },
                      }))
                      .catch(() => {});
                  }
                }}
                className="flex-1 h-auto flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-amber-500/30 text-amber-300 text-[10px] hover:bg-amber-600/10 hover:text-amber-300 hover:border-amber-500/30 transition-colors"
              >
                <Save className="w-3 h-3" /> 💾 保存此分析
              </Button>
              <Button
                onClick={() => setShowSavedList(!showSavedList)}
                variant="outline"
                className="h-auto px-2 py-1.5 rounded-lg border-slate-600/30 text-slate-400 text-[10px] hover:bg-slate-600/10 hover:text-slate-400 transition-colors"
                title="已保存分析"
              >
                <FolderOpen className="w-3 h-3" />
              </Button>
            </div>
            {showSavedList && savedList.length > 0 && (
              <div className="border border-[#2a2a4e] rounded-lg p-1.5 max-h-32 overflow-y-auto space-y-0.5">
                {savedList.map(s => (
                  <div key={s.key} className="flex items-center justify-between text-[11px] py-0.5 px-1 hover:bg-[#1a1a2e] rounded">
                    <Button
                      variant="ghost"
                      className="h-auto p-0 truncate flex-1 justify-start text-left text-slate-300 hover:text-amber-300 hover:bg-transparent"
                      onClick={() => {
                        try {
                          const d = JSON.parse(localStorage.getItem(s.key) || '{}');
                          if (d.selectedPoint) {
                            onLoadSaved({ selectedPoint: d.selectedPoint, selectedCity: d.selectedCity, resolution: d.resolution });
                          }
                        } catch {}
                        setShowSavedList(false);
                      }}
                    >{s.name}</Button>
                    <span className="text-slate-600 ml-1 text-[11px]">{s.time.slice(0, 10)}</span>
                    <Button
                      variant="ghost"
                      className="h-auto p-0 ml-1 text-red-500/60 hover:text-red-400 hover:bg-transparent"
                      onClick={() => {
                        localStorage.removeItem(s.key);
                        setSavedList(prev => prev.filter(x => x.key !== s.key));
                      }}
                    >✕</Button>
                  </div>
                ))}
              </div>
            )}

            {/* C线：附近历史分析（PostGIS空间查询/本地降级） */}
            {nearbyHistory.length > 0 && (
              <div className="border border-cyan-500/20 rounded-lg p-1.5 space-y-0.5">
                <div className="text-[11px] text-cyan-300 flex items-center gap-1">
                  📍 附近10km历史分析 ({nearbyHistory.length})
                  <span className="text-[11px] text-slate-500 ml-auto">
                    {nearbyHistory[0].source === 'postgis' ? 'PostGIS云端' : '本地缓存'}
                  </span>
                </div>
                <div className="max-h-24 overflow-y-auto space-y-0.5">
                  {nearbyHistory.slice(0, 8).map(h => (
                    <div key={h.id} className="flex items-center justify-between text-[11px] py-0.5 px-1 hover:bg-[#1a1a2e] rounded">
                      <Button
                        variant="ghost"
                        className="h-auto p-0 truncate flex-1 justify-start text-left text-slate-300 hover:text-cyan-300 hover:bg-transparent"
                        onClick={() => onSelectNearby(h.latitude, h.longitude)}
                        title={`(${h.latitude.toFixed(4)}, ${h.longitude.toFixed(4)})`}
                      >{h.name}</Button>
                      <span className="text-cyan-500/70 ml-1 text-[11px]">{Number.isFinite(Number(h.distanceKm)) ? `${Number(h.distanceKm).toFixed(1)}km` : '—km'}</span>
                      {Number.isFinite(Number(h.score)) && <span className="text-amber-400/80 ml-1 text-[11px]">{Math.round(Number(h.score))}分</span>}
                    </div>
                  ))}
                  {nearbyHistory.length > 8 && (
                    <div className="text-[11px] text-slate-600 italic" data-testid="yin_nearby_more">
                      …另有 {nearbyHistory.length - 8} 条附近命例未列出
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 导出风水报告 */}
            <Button
              variant="outline"
              onClick={async () => {
                if (typeof window === 'undefined') return;
                // C6：同步用户手势内先开窗（任何 await 之前），避免异步截图后被浏览器弹窗拦截
                const w = window.open('', '_blank');
                if (!w) { alert('打印窗口被浏览器拦截，请允许本站弹窗后重试'); return; }
                try {
                  // X.2 图文报告：地图截图 + 要素详解（术语出处）+ 条文证据链
                  let mapImageDataUrl: string | null = null;
                  let resolveTerm: ((id: string) => import('../../../engine/fengshui/knowledge/types').FengshuiTerm | undefined) | undefined;
                  try {
                    const mapEl = document.querySelector('.leaflet-container') as HTMLElement | null;
                    if (mapEl) {
                      const [{ composeLeafletMapDataUrl }, { FENGSHUI_LEGEND_ITEMS, YIN2D_LEGEND_ITEMS }] = await Promise.all([
                        import('../../../utils/map_png_export'), import('../../visualizations/LegendPanel'),
                      ]);
                      mapImageDataUrl = await composeLeafletMapDataUrl(mapEl, { scale: 2, legend: Object.entries({ ...FENGSHUI_LEGEND_ITEMS, ...YIN2D_LEGEND_ITEMS }).map(([label, color]) => ({ label, color })) });
                      // B3451：打印页里的地图 PNG（base64 常 1MB+）→ JPEG(宽≤1800 / q0.90)，白底防透明变黑；
                      // 实测打印页 1.9MB → 目标 ~400KB 量级；失败原样保留 PNG（不阻断导出）。
                      if (mapImageDataUrl) {
                        const { compressImageDataUrl } = await import('../../../utils/report_capture');
                        mapImageDataUrl = await compressImageDataUrl(mapImageDataUrl, { maxWidth: 1800, quality: 0.90 });
                      }
                    }
                    resolveTerm = (await import('../../../engine/fengshui/knowledge')).getTermById;
                  } catch { /* 截图/术语加载失败不阻塞导出 */ }
                  const waterMethodText = (() => {
                    try {
                      const dfp = (mainResult?.details as any)?.bestPoints?.[activeXueIndex]?.dragonFeatures
                        ?? (mainResult?.details as any)?.dragonFeatures;
                      const sands = (dfp?.waterMouthSands ?? []) as Array<{ kind?: string }>;
                      const kinds = sands.map((x) => x?.kind ?? '').filter(Boolean);
                      const wg = ((mainResult?.details as any)?.waterGateInfo ?? (mainResult?.details as any)?.waterGate) as { position?: [number, number]; isLocked?: boolean } | undefined;
                      const lockAdv = kinds.length || wg?.isLocked !== undefined
                        ? waterGateLockAdvisory({ sandKinds: kinds, isLocked: wg?.isLocked })
                        : null;
                      const summary = summarizeWaterMethod({
                        lockAdvisory: lockAdv && lockAdv.level !== 'unknown' ? lockAdv : null,
                      });
                      return summary.hasData ? summary.text : '';
                    } catch { return ''; }
                  })();
                  const printContent = buildFengshuiPrintHTML(effectiveReport, 'yin', { mapImageDataUrl, waterMethodText, annotations: mergedAnnotations, resolveTerm });
                  w.document.write(printContent); w.document.close(); w.print();
                } catch {
                  w.close();
                  alert('报告生成失败，请重试');
                }
              }}
              className="w-full h-auto flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-amber-500/30 text-amber-300 text-[10px] hover:bg-amber-600/10 hover:text-amber-300 hover:border-amber-500/30 transition-colors"
            >
              📄 导出风水报告
            </Button>

            {/* 导出KML（龙穴砂水向标注 → Google Earth） */}
            <Button
              variant="outline"
              disabled={!report || mergedAnnotations.length === 0}
              onClick={() => {
                try {
                  downloadYinKML(mergedAnnotations, `阴宅风水分析_${localDateOnly()}.kml`);
                } catch {
                  alert('KML 导出失败，请重试');
                }
              }}
              title={!report || mergedAnnotations.length === 0 ? '请先完成分析' : '导出龙穴砂水向标注，可在 Google Earth 打开'}
              className="w-full h-auto flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-sky-500/30 text-sky-300 text-[10px] hover:bg-sky-600/10 hover:text-sky-300 hover:border-sky-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              🌍 导出KML (Google Earth)
            </Button>
          </div>
        )}
      </div>
    </OverlaySlot>
  );
}
