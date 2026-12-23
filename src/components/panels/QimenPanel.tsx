/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 奇门遁甲排盘面板
 * 显示九宫格排盘（3x3网格），包含天盘/地盘/人盘/神盘四层信息
 */

import React, { useState, useMemo, useEffect } from "react";
import { Compass, RefreshCw, Target } from "lucide-react";
import {
  generateQimenChart,
  STAR_LUCK,
  DOOR_LUCK,
  GOD_LUCK,
  THREE_WONDERS,
  analyzeYongshen,
  detectQimenPatterns,
} from "../../engine/qimen";
import type { QimenChart } from "../../engine/qimen";
import { evaluateQimenClassics } from "../../engine/qimen/qimen_classic_link.ts";
import ClassicEvidenceSection from "../common/ClassicEvidenceSection.tsx";
import ZhiFuZhiShiTurntable from "../visualizations/ZhiFuZhiShiTurntable.tsx";
import ZejiScanner from "../visualizations/ZejiScanner.tsx";
import { initialQimenDateTime, localDateTimeValue } from './qimen_initial_datetime';   // B5100

interface QimenPanelProps {
  // 可以从外部传入出生信息
  birthDate?: string;
  birthTime?: string;
  /** P2-3：综合报告出生时刻时家盘（processor 主流程产出）；存在时优先渲染，手动改动后回退自排 */
  reportQimenChart?: QimenChart;
}

// 九宫格布局索引（3x3网格，洛书排列）
// 上排：巽4(3) 离9(8) 坤2(1)
// 中排：震3(2) 中5(4) 兑7(6)
// 下排：艮8(7) 坎1(0) 乾6(5)
const GRID_LAYOUT = [
  [3, 8, 1],  // 巽 离 坤
  [2, 4, 6],  // 震 中 兑
  [7, 0, 5],  // 艮 坎 乾
];

const CHART_TYPES = [
  { value: "hour", label: "时家奇门" },
  { value: "day", label: "日家奇门" },
  { value: "month", label: "月家奇门" },
  { value: "year", label: "年家奇门" },
] as const;

const QUESTION_CATEGORIES = [
  "婚姻", "事业", "财运", "疾病", "官司", "出行", "求名", "失物", "口舌", "灾厄",
] as const;

const DOOR_COLOR: Record<string, string> = {
  开门: "#10b981", 休门: "#22d3ee", 生门: "#84cc16",
  伤门: "#f59e0b", 杜门: "#64748b",
  景门: "#f472b6", 死门: "#ef4444", 惊门: "#a78bfa",
};

const PALACE_NAMES = ["坎一宫", "坤二宫", "震三宫", "巽四宫", "中五宫", "乾六宫", "兑七宫", "艮八宫", "离九宫"];

export default function QimenPanel({ birthDate, birthTime, reportQimenChart }: QimenPanelProps) {
  const [chartType, setChartType] = useState<"hour" | "day" | "month" | "year">("hour");
  /**
   * B5100 —— 两处时间口径修正（详见 `qimen_initial_datetime.ts`）：
   * ① 初值**优先出生时刻**（`birthDate`/`birthTime` 此前传进来一次也没读过）；
   * ② 一律用**本地时间**格式化 —— 旧的 `toISOString().slice(0,16)` 是 UTC，
   *    东八区会比真实时刻早 8 小时 ⇒ 时家奇门时柱可能差好几位，而界面看不出来。
   */
  const [customDate, setCustomDate] = useState(() => initialQimenDateTime(birthDate, birthTime));
  // P2-3：综合报告出生时盘优先（仅时家盘可直接对应出生时刻）；用户改时间/类型后回退自排。
  // 面板可先于报告挂载：报告生成后 reportQimenChart 由 undefined 变有值 → 自动启用报告盘
  const [useReportChart, setUseReportChart] = useState<boolean>(!!reportQimenChart);
  useEffect(() => {
    if (reportQimenChart) setUseReportChart(true);
  }, [reportQimenChart]);

  const chart = useMemo(() => {
    if (useReportChart && reportQimenChart && chartType === "hour") {
      return reportQimenChart;
    }
    const date = new Date(customDate);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hour = date.getHours();

    return generateQimenChart({
      year,
      month,
      day,
      hour,
      type: chartType,
    });
  }, [customDate, chartType, useReportChart, reportQimenChart]);

  // 古籍依据（W5.2）：盘面格局 →《烟波钓叟歌》等条文证据链
  const classicResult = useMemo(() => evaluateQimenClassics(chart), [chart]);

  const handleRefresh = () => {
    setCustomDate(localDateTimeValue(new Date()));
    setUseReportChart(false); // 手动刷新 = 用户自定义，退出综合报告盘
  };

  // 用户改动时间/类型 → 回退手动排盘
  const handleChartTypeChange = (v: "hour" | "day" | "month" | "year") => {
    setChartType(v);
    if (v !== "hour") setUseReportChart(false);
  };

  // 合并四盘数据到统一cell
  const getMergedCell = (palaceIndex: number): MergedCell => {
    const tian = chart.tianPan[palaceIndex];
    const di = chart.diPan[palaceIndex];
    const ren = chart.renPan[palaceIndex];
    const shen = chart.shenPan[palaceIndex];

    return {
      palace: tian?.palace ?? di?.palace ?? "",
      palaceIndex,
      diZhi: tian?.diZhi ?? di?.diZhi ?? [],
      tianPanStar: tian?.tianPanStar,
      tianPanQi: tian?.tianPanQi,
      diPanQi: di?.diPanQi,
      door: ren?.door,
      god: shen?.god,
    };
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 标题栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Compass className="w-5 h-5 text-amber-400" />
          <h2 className="text-base font-bold text-slate-200 font-sans">奇门遁甲排盘</h2>
          {useReportChart && reportQimenChart && (
            <span className="text-[11px] px-1.5 py-0.5 rounded-full border border-emerald-700/40 text-emerald-300 bg-emerald-950/30">
              综合报告·出生时刻时家盘（改动时间后自动切换手动排盘）
            </span>
          )}
          {!useReportChart && reportQimenChart && chartType === "hour" && (
            <button
              onClick={() => setUseReportChart(true)}
              className="text-[11px] px-1.5 py-0.5 rounded-full border border-emerald-700/40 text-emerald-300 bg-emerald-950/20 hover:bg-emerald-950/50 transition-colors cursor-pointer"
              title="改用综合报告出生时刻时家盘"
            >
              使用报告盘
            </button>
          )}
        </div>
        <button
          onClick={handleRefresh}
          className="flex items-center gap-1 px-2 py-1 rounded border border-[#2a2a4e] bg-[#1a1a2e] text-slate-400 hover:text-slate-200 hover:bg-[#222244] transition-colors text-xs cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          当前时间
        </button>
      </div>

      {/* 控制面板 */}
      <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-[#0d0d1a] border border-[#1a1a3e]">
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400">类型：</label>
          <select
            value={chartType}
            onChange={(e) => handleChartTypeChange(e.target.value as typeof chartType)}
            className="px-2 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-xs focus:outline-none focus:border-amber-500"
          >
            {CHART_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400">时间：</label>
          <input
            type="datetime-local"
            value={customDate}
            onChange={(e) => { setCustomDate(e.target.value); setUseReportChart(false); }}
            className="px-2 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-xs focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* 基本信息 */}
      <ChartInfo chart={chart} />

      {/* 值符值使转盘（G7.3d） */}
      <ZhiFuZhiShiTurntable chart={chart} />

      {/* 九宫格 */}
      <div className="grid grid-cols-3 gap-1.5 max-w-[600px] mx-auto w-full">
        {GRID_LAYOUT.flat().map((palaceIdx) => {
          const cell = getMergedCell(palaceIdx);
          return (
            <React.Fragment key={palaceIdx}>
              <PalaceCell cell={cell} chart={chart} />
            </React.Fragment>
          );
        })}
      </div>

      {/* 用神归类断事：按事项类别取用神门，断旺衰与格局（分类占卜） */}
      <QimenCategorizedDivination chart={chart} />

      {/* 古籍依据 */}
      {classicResult.evidences.length > 0 && (
        <div className="rounded-lg bg-[#0d0d1a] border border-[#1a1a3e] p-3">
          {/* B2578 锚：盘面格局特征出口（QimenClassicResult.features 引擎产 UI 零消费） */}
          {classicResult.features.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1">
              {classicResult.features.map((ft, fi) => (
                <span key={fi}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-[#1a2436] border border-[#2a3e5e] text-sky-300/80">
                  {ft}
                </span>
              ))}
            </div>
          )}
          <ClassicEvidenceSection
            evidences={classicResult.evidences}
            title="古籍依据（盘面格局）"
            netAdjustment={classicResult.netAdjustment}
          />
        </div>
      )}

      {/* 择吉扫描（G7.3d） */}
      <ZejiScanner defaultDate={customDate.slice(0, 10)} />

      {/* 图例 */}
      <Legend />
    </div>
  );
}

// ============ 基本信息区 ============

function ChartInfo({ chart }: { chart: QimenChart }) {
  const typeLabel = { year: "年家", month: "月家", day: "日家", hour: "时家" }[chart.type];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
      <InfoCard label="局数" value={`${chart.juType === "yang" ? "阳遁" : "阴遁"}${chart.juNumber}局`} />
      <InfoCard label="节气" value={chart.solarTerm} />
      <InfoCard label="三元" value={chart.yuanType} />
      <InfoCard label="类型" value={`${typeLabel}奇门`} />
      <InfoCard label="四柱" value={`${chart.yearGanZhi} ${chart.monthGanZhi} ${chart.dayGanZhi} ${chart.hourGanZhi}`} />
      <InfoCard label="旬首" value={chart.xunShou} />
      <InfoCard label="值符" value={chart.zhiFu} />
      <InfoCard label="值使" value={chart.zhiShi} />
      <InfoCard label="空亡" value={chart.kongWang.join("、") || "无"} />
      <InfoCard label="马星" value={chart.maXing} />
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2.5 py-1.5 rounded bg-[#0d0d1a] border border-[#1a1a3e]">
      <span className="text-slate-500 mr-1.5">{label}：</span>
      <span className="text-slate-200 font-medium">{value}</span>
    </div>
  );
}

// ============ 宫格组件 ============

interface MergedCell {
  palace: string;
  palaceIndex: number;
  diZhi: string[];
  tianPanStar?: string;
  tianPanQi?: string;
  diPanQi?: string;
  door?: string;
  god?: string;
}

function PalaceCell({ cell, chart }: { cell: MergedCell; chart: QimenChart }) {
  const isCenter = cell.palaceIndex === 4;
  const isKongWang = cell.diZhi.some(dz => chart.kongWang.includes(dz));
  const isMaXing = cell.diZhi.some(dz => chart.maXing === dz);

  return (
    <div
      className={`
        relative flex flex-col p-2 rounded-lg border transition-colors min-h-[100px] md:min-h-[120px]
        ${isCenter
          ? "bg-[#1a1a2e]/50 border-[#2a2a4e]/50"
          : "bg-[#0d0d1a] border-[#1a1a3e] hover:border-[#2a2a4e]"
        }
        ${isKongWang ? "border-dashed border-amber-900/50" : ""}
      `}
    >
      {/* 宫名和地支 */}
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] text-slate-600 font-mono">{cell.palace}</span>
        <div className="flex items-center gap-1">
          {isKongWang && <span className="text-[11px] px-1 rounded bg-amber-950/40 text-amber-500">空</span>}
          {isMaXing && <span className="text-[11px] px-1 rounded bg-blue-950/40 text-blue-400">马</span>}
        </div>
      </div>

      {/* 八神 */}
      {cell.god && (
        <div className="text-[10px] text-slate-500 mb-0.5">
          <GodTag god={cell.god} />
        </div>
      )}

      {/* 天盘星+奇仪 */}
      <div className="flex items-center gap-1 mb-0.5">
        {cell.tianPanStar && (
          <StarTag star={cell.tianPanStar} />
        )}
        {cell.tianPanQi && (
          <QiTag qi={cell.tianPanQi} layer="tian" />
        )}
      </div>

      {/* 地盘奇仪 */}
      {cell.diPanQi && (
        <div className="mb-0.5">
          <QiTag qi={cell.diPanQi} layer="di" />
        </div>
      )}

      {/* 八门 */}
      {cell.door && (
        <div className="mt-auto">
          <DoorTag door={cell.door} />
        </div>
      )}

      {/* 地支 */}
      <div className="absolute bottom-1 right-2 text-[11px] text-slate-700 font-mono">
        {cell.diZhi.join("")}
      </div>
    </div>
  );
}

// ============ 标签组件 ============

function StarTag({ star }: { star: string }) {
  const luck = STAR_LUCK[star];
  const color = luck === "吉" ? "text-emerald-400" : luck === "凶" ? "text-red-400" : "text-slate-300";
  return <span className={`text-[10px] font-medium ${color}`}>{star}</span>;
}

function QiTag({ qi, layer }: { qi: string; layer: "tian" | "di" }) {
  const isWonder = THREE_WONDERS.includes(qi);
  const baseColor = isWonder
    ? "text-emerald-400"
    : layer === "tian"
      ? "text-sky-400"
      : "text-indigo-400";

  return (
    <span className={`text-xs font-bold ${baseColor} ${layer === "di" ? "opacity-70" : ""}`}>
      {qi}
    </span>
  );
}

function DoorTag({ door }: { door: string }) {
  const luck = DOOR_LUCK[door];
  const color = luck === "吉" ? "text-emerald-400" : luck === "凶" ? "text-red-400" : "text-amber-300";
  return (
    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${color} bg-current/10`}>
      {door}
    </span>
  );
}

function GodTag({ god }: { god: string }) {
  const luck = GOD_LUCK[god];
  const color = luck === "吉" ? "text-violet-400" : luck === "凶" ? "text-orange-400" : "text-slate-400";
  return <span className={color}>{god}</span>;
}

// ============ 图例 ============

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-lg bg-[#0d0d1a] border border-[#1a1a3e] text-[10px]">
      <span className="text-slate-500">图例：</span>
      <span className="text-emerald-400">● 三奇/吉星/吉门</span>
      <span className="text-red-400">● 凶星/凶门</span>
      <span className="text-sky-400">● 天盘六仪</span>
      <span className="text-indigo-400">● 地盘六仪</span>
      <span className="text-violet-400">● 吉神</span>
      <span className="text-orange-400">● 凶神</span>
      <span className="text-amber-500">虚线 = 空亡</span>
      <span className="text-blue-400">[马] = 马星</span>
    </div>
  );
}

// ============ 用神归类断事（分类占卜） ============

function QimenCategorizedDivination({ chart }: { chart: QimenChart }) {
  const [category, setCategory] = useState<string>("婚姻");
  const [showAll, setShowAll] = useState(false);
  const result = useMemo(() => {
    try { return analyzeYongshen(chart, category); } catch { return null; }
  }, [chart, category]);
  const patterns = useMemo(() => {
    try { return detectQimenPatterns(chart); } catch { return []; }
  }, [chart]);
  const jiCount = patterns.filter(p => p.type === "吉格").length;
  const xiongCount = patterns.filter(p => p.type === "凶格").length;

  // 全类别速览：每类吉凶得分（旺相且用神门吉 → 吉，反之凶）；单类失败降级为「平」不崩整体
  const overview = QUESTION_CATEGORIES.map(cat => {
    try {
      const r = analyzeYongshen(chart, cat);
      const doorLuck = DOOR_LUCK[r.yongshenDoor] ?? "平";
      const starLuck = STAR_LUCK[r.yongshenStar] ?? "平";
      let verdict: "吉" | "凶" | "平" = "平";
      // B3964：isWang 可能为 null（旺衰未判定）⇒ 不推吉凶，保持「平」
      if (r.isWang === true && (doorLuck === "吉" || starLuck === "吉")) verdict = "吉";
      else if (r.isWang === false && (doorLuck === "凶" || starLuck === "凶")) verdict = "凶";
      return { cat, verdict, door: r.yongshenDoor, palace: PALACE_NAMES[r.yongshenPalace] ?? `宫${r.yongshenPalace + 1}` };
    } catch {
      return { cat, verdict: "平" as const, door: "—", palace: "—" };
    }
  });

  if (!result) return null;
  return (
    <div className="rounded-lg bg-[#0d0d1a] border border-[#1a1a3e] p-3">
      <div className="flex items-center gap-1.5 mb-2">
        <Target className="w-4 h-4 text-amber-400" />
        <h3 className="text-xs font-bold text-slate-300">用神归类断事（分类占卜）</h3>
        <span className="text-[11px] text-slate-500">按事项类别取用神门，断旺衰与格局</span>
      </div>

      {/* 全类别速览条 */}
      <div className="flex flex-wrap gap-1 mb-2.5">
        {overview.map(o => (
          <span
            key={o.cat}
            onClick={() => setCategory(o.cat)}
            title={`${o.cat}：${o.door}落${o.palace}，断${o.verdict}`}
            className={`px-1.5 py-0.5 rounded text-[11px] border cursor-pointer transition-colors ${
              o.verdict === "吉" ? "bg-emerald-950/40 border-emerald-700/40 text-emerald-300"
              : o.verdict === "凶" ? "bg-rose-950/40 border-rose-700/40 text-rose-300"
              : "bg-slate-800/50 border-slate-700 text-slate-400"
            } ${category === o.cat ? "ring-1 ring-amber-400/70" : ""}`}
          >
            {o.cat}·{o.verdict}
          </span>
        ))}
      </div>

      {/* 选中类别详断 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px]">
        <div className="p-2 rounded bg-slate-900/50 border border-slate-800">
          <div className="text-slate-500 text-[11px] mb-0.5">事项 / 用神门</div>
          <div className="text-slate-200 font-bold" style={{ color: DOOR_COLOR[result.yongshenDoor] ?? "#e2e8f0" }}>
            {category} · {result.yongshenDoor}
          </div>
          {/**
            * B4212（承接 B4206）：**兜底必须让人看得见**。
            *
            * B4206 把「未收录事项 ⇒ 按本局值使门取用神」的判定落进了 API
            * （`questionType` / `doorFallback`），但面板没有读者 —— b934 的
            * 「算了但不显示」闸门当场抓到（`奇门用神.YongshenResult: questionType, doorFallback`）。
            * 用户看到的仍然只是「平安 · 开门」，无法知道这个用神门是**按事项查表得来**，
            * 还是**查不到只好用值使门顶替**（这正是 B4076「缺数据给结论」那一类）。
            */}
          <div className="mt-0.5 text-[11px] text-slate-500">
            事项：{result.questionType}
            {result.doorFallback && (
              <span className="ml-1 text-amber-400" title="该事项未收录于用神门对应表，本次按本局值使门取用神">
                ⚠ 未收录事项，按值使门取用神
              </span>
            )}
          </div>
        </div>
        <div className="p-2 rounded bg-slate-900/50 border border-slate-800">
          <div className="text-slate-500 text-[11px] mb-0.5">用神落宫</div>
          <div className="text-slate-200 font-bold">{PALACE_NAMES[result.yongshenPalace] ?? `宫${result.yongshenPalace + 1}`}</div>
        </div>
        <div className="p-2 rounded bg-slate-900/50 border border-slate-800">
          <div className="text-slate-500 text-[11px] mb-0.5">九星 / 八神</div>
          <div className="text-slate-200">{result.yongshenStar} · {result.yongshenGod}</div>
        </div>
        <div className="p-2 rounded bg-slate-900/50 border border-slate-800">
          <div className="text-slate-500 text-[11px] mb-0.5">旺衰</div>
          <div className={`font-bold ${result.isWang === null ? "text-slate-500" : result.isWang ? "text-emerald-400" : "text-rose-400"}`}>
            {result.isWang === null ? "未判定" : result.isWang ? "旺相 ✓" : "休囚 ✗"}
          </div>
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{result.analysis}</p>
      <p className="mt-1 text-[10px] text-slate-500">
        日干（求测人）落 {result.dayGanYongshen}，时干（事体）落 {result.hourGanYongshen}
        ｜盘面格局：吉格 {jiCount} · 凶格 {xiongCount}
        <button onClick={() => setShowAll(!showAll)} className="ml-2 text-amber-400 hover:text-amber-300 underline underline-offset-2">
          {showAll ? "收起格局" : "查看格局"}
        </button>
      </p>
      {/* B934 显示补建：古籍条文证据链（classicAdjustment）此前算了不显示 */}
      {result.classicAdjustment && result.classicAdjustment.evidences.length > 0 && (
        <div className="mt-2 p-2 rounded bg-amber-950/20 border border-amber-900/30">
          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-amber-400 font-bold">📜 古籍校正（烟波钓叟歌等）</span>
            <span className={`font-mono font-bold ${result.classicAdjustment.netAdjustment >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {result.classicAdjustment.netAdjustment >= 0 ? '+' : ''}{result.classicAdjustment.netAdjustment}
            </span>
          </div>
          <div className="mt-1 flex flex-col gap-0.5">
            {result.classicAdjustment.evidences.map((e, i) => (
              <div key={`ce${i}`} className="text-[11px] text-slate-400" title={e.reasoning}>
                <span className="text-amber-500/80">{e.source}</span>
                {e.chapter ? <span className="text-slate-600">{`·${e.chapter}`}</span> : null}
                ：{e.passageText}
                <span className={e.scoreDelta >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                   　{e.scoreDelta >= 0 ? '+' : ''}{e.scoreDelta}
                </span>
                <span className="text-slate-600">（置信 {Math.round(e.confidence * 100)}%）</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {showAll && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {patterns.map(p => (
            <span
              key={p.name}
              title={p.description}
              className={`px-1.5 py-0.5 rounded text-[11px] border ${
                p.type === "吉格" ? "bg-emerald-950/40 border-emerald-700/40 text-emerald-300" : "bg-rose-950/40 border-rose-700/40 text-rose-300"
              }`}
            >
              {p.name}（{p.score}）
            </span>
          ))}
          {patterns.length === 0 && <span className="text-[11px] text-slate-600">无已匹配的核心格局</span>}
        </div>
      )}
    </div>
  );
}
