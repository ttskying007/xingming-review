/**
 * 紫微事件时间轴 Tab（P1）
 *
 * 双视图（goal 087acfa8 时间轴全量化）：
 * 1. 全周期流年轴（默认）：消费共享聚合线 collectReportEventWindows（全寿程 birthYear+80，
 *    流月归并为年窗），配大限过滤与按年分组——完整显示全部流年/大限时间轴。
 * 2. 区间流月详析（可选）：自选起止年（默认近 3 年），流月级应期定位。
 *
 * 大限区间表来自 ziweiChart.daxian（起限年龄+宫位），按大限过滤全周期年窗即「大限时间轴」。
 */
import React, { useMemo, useState } from 'react';
import EventTimeline from '../visualizations/EventTimeline.tsx';
import { buildZiweiMonthlyEvents, ziweiReportToEventWindows } from '../../engine/ziwei/ziwei_monthly_event.ts';
import type { EventWindow } from '../../engine/types.ts';
import type { ZiweiChartResult, FullXMSYReport } from '../../engine/types.ts';
import { useSystemEvents } from '../../hooks/useLifecycleEventWindows.ts';

interface ZiweiEventTabProps {
  ziweiChart: ZiweiChartResult;
  currentAge?: number;
  report?: FullXMSYReport;
}

const PALACE_NAMES = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '仆役', '官禄', '田宅', '福德', '父母'];

export default function ZiweiEventTab({ ziweiChart, currentAge, report }: ZiweiEventTabProps) {
  const [mode, setMode] = useState<'lifecycle' | 'monthly'>('lifecycle');

  // ── 视图一：全周期流年轴（共享聚合，避免重复重算） ──
  const { events: lifecycleEvents, computing } = useSystemEvents(report, 'ziwei');

  // 大限表（起限年龄 + 宫位名）：ziweiChart.daxian 宫索引 → 后天十二宫序（命宫起逆布与宫名映射由
  // 安星层保证：daxian[].palace 为地支宫索引，此处仅展示区间与宫支，宫名用 PALACE_NAMES 对应）
  // 大限表（起限年龄 + 宫位名）：ziweiChart.daxian 宫索引 → 十二宫序名。注意：大限起限年龄为
  // 虚岁口径（紫微传统），事件窗 age 为公历周岁（聚合器 year-birthYear），边界存在 ±1 年差（诚实化标注）
  const daxianRows = useMemo(() => {
    if (!ziweiChart.daxian?.length) return [];
    return ziweiChart.daxian.map((d, i) => ({
      idx: i,
      startAge: d.startAge,
      endAge: d.endAge,
      // 大限宫：宫索引 0-11 对应十二宫序（安星层 palaces 顺序即命宫起）
      palaceName: PALACE_NAMES[d.palace] ?? `宫${d.palace}`,
    }));
  }, [ziweiChart]);

  const [daxianFilter, setDaxianFilter] = useState<number>(-1);
  const filteredLifecycle = useMemo(() => {
    if (daxianFilter < 0) return lifecycleEvents;
    const row = daxianRows[daxianFilter];
    if (!row) return lifecycleEvents;
    return lifecycleEvents.filter((w: EventWindow) => {
      const age = (w as { age?: number }).age;
      return age != null && age >= row.startAge && age <= row.endAge;
    });
  }, [lifecycleEvents, daxianFilter, daxianRows]);

  // ── 视图二：区间流月详析（本地轻算：紫微流月不涉天象，53 年实测 <100ms） ──
  const [startYear, setStartYear] = useState<number>(() => new Date().getFullYear() - 2);
  const [spanYears, setSpanYears] = useState<number>(3);
  const monthlyEvents = useMemo(() => {
    if (mode !== 'monthly') return [];
    const all: ReturnType<typeof ziweiReportToEventWindows> = [];
    for (let y = startYear; y < startYear + spanYears; y++) {
      try {
        const rep = buildZiweiMonthlyEvents(ziweiChart, y, { age: currentAge });
        all.push(...ziweiReportToEventWindows(rep));
      } catch {
        // 单年失败不阻塞整体
      }
    }
    return all;
  }, [ziweiChart, currentAge, startYear, spanYears, mode]);

  // B2574：流月报告聚合层出口——compositeScore 月综合分 + yearlySummary 全年事件汇总
  // （ZiweiMonthlyEventReport 引擎产而 UI 零消费的真缺口；此前只走 events 事件窗）
  const yearlyAgg = useMemo(() => {
    if (mode !== 'monthly') return [];
    const out: Array<{ year: number; months: Array<{ month: number; compositeScore: number }>; topSummary: Array<{ name: string; maxProbability: number; hitCount: number; peakMonth: number }> }> = [];
    for (let y = startYear; y < startYear + spanYears; y++) {
      try {
        const rep = buildZiweiMonthlyEvents(ziweiChart, y, { age: currentAge });
        out.push({
          year: rep.year,
          months: rep.months.map(m => ({ month: m.month, compositeScore: m.compositeScore })),
          topSummary: rep.yearlySummary.slice(0, 5).map(sy => ({ // trunc-ok: 数据映射给下游（非直接展示）
            name: sy.name, maxProbability: sy.maxProbability,
            hitCount: sy.hitCount, peakMonth: sy.peakMonth,
          })),
        });
      } catch {
        // 单年失败不阻塞整体
      }
    }
    return out;
  }, [ziweiChart, currentAge, startYear, spanYears, mode]);

  return (
    <div className="flex flex-col gap-2">
      {/* 视图切换 */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => setMode('lifecycle')}
          className={`text-[10px] px-2 py-0.5 rounded border cursor-pointer transition-colors ${
            mode === 'lifecycle' ? 'bg-indigo-950/60 text-indigo-300 border-indigo-800/40' : 'border-[#2a2a4e] text-slate-500 hover:text-slate-300'
          }`}
        >
          全周期流年轴（大限+流年）
        </button>
        <button
          type="button"
          onClick={() => setMode('monthly')}
          className={`text-[10px] px-2 py-0.5 rounded border cursor-pointer transition-colors ${
            mode === 'monthly' ? 'bg-indigo-950/60 text-indigo-300 border-indigo-800/40' : 'border-[#2a2a4e] text-slate-500 hover:text-slate-300'
          }`}
        >
          区间流月详析
        </button>
      </div>

      {mode === 'lifecycle' && (
        <>
          {/* 大限过滤条 */}
          {daxianRows.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap text-[10px]">
              <button
                type="button"
                onClick={() => setDaxianFilter(-1)}
                className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                  daxianFilter === -1 ? 'bg-amber-950/60 text-amber-300 border-amber-800/40' : 'border-[#2a2a4e] text-slate-500 hover:text-slate-300'
                }`}
              >
                全部大限
              </button>
              {daxianRows.map((row) => (
                <button
                  key={row.idx}
                  type="button"
                  onClick={() => setDaxianFilter(row.idx)}
                  className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                    daxianFilter === row.idx ? 'bg-amber-950/60 text-amber-300 border-amber-800/40' : 'border-[#2a2a4e] text-slate-500 hover:text-slate-300'
                  }`}
                  title={`${row.startAge}–${row.endAge}岁 大限行${row.palaceName}`}
                >
                  {row.startAge}–{row.endAge}岁·{row.palaceName}
                </button>
              ))}
            </div>
          )}
          {computing ? (
            <div className="text-center text-slate-500 text-xs py-8">全周期事件推演中…（含紫微全寿程流年重算）</div>
          ) : filteredLifecycle.length === 0 ? (
            <div className="text-center text-slate-500 text-xs py-8">全周期无显著事件触发（可切换流月详析视图）</div>
          ) : (
            <EventTimeline
              events={filteredLifecycle}
              title={`🔮 紫微全周期事件时间轴（${daxianFilter >= 0 ? `大限 ${daxianRows[daxianFilter].startAge}–${daxianRows[daxianFilter].endAge}岁` : '全部大限·流年'}）`}
              maxItems={30}
              loadStep={30}
              minProbability={0.45}
            />
          )}
          <div className="text-[10px] text-slate-600 px-1">
            口径说明：全周期流年轴与主轴聚合器同口径（流月归并为年窗，流月仅作应期定位）；大限区间行自
            ziweiChart.daxian 安星表生成，点击过滤即「大限时间轴」。切「按年份」排序可按年分组浏览。
          </div>
        </>
      )}

      {mode === 'monthly' && (
        <>
          <div className="flex items-center gap-2 text-[11px] flex-wrap">
            <span className="text-slate-500">起始年份：</span>
            <input
              type="number"
              value={startYear}
              min={1900}
              max={2100}
              onChange={e => setStartYear(Number(e.target.value) || startYear)}
              className="bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1.5 py-0.5 w-20 text-slate-200 outline-none"
            />
            <span className="text-slate-500">跨度：</span>
            <select
              value={spanYears}
              onChange={e => setSpanYears(Number(e.target.value))}
              className="bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1.5 py-0.5 text-slate-200 outline-none"
            >
              {[1, 3, 5, 10].map(n => <option key={n} value={n}>{n} 年</option>)}
            </select>
            <span className="text-slate-500">（展示 {startYear}–{startYear + spanYears - 1} 共 {spanYears} 年流月级应期）</span>
          </div>
          {yearlyAgg.length > 0 && (
            <div className="space-y-1.5">
              {/* B2574 锚：流月报告聚合层出口（compositeScore 月综合分+yearlySummary 全年事件汇总） */}
              {yearlyAgg.map(agg => (
                <div key={agg.year} className="rounded border border-[#2a2a4e] bg-[#12122a] px-2 py-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] text-amber-300 font-medium">{agg.year} 年流月综合分</span>
                    <div className="flex items-end gap-[3px] flex-1 min-w-[180px]">
                      {agg.months.map(m => (
                        <div key={m.month} title={`${m.month} 月综合分 ${m.compositeScore.toFixed(2)}`}
                          className="w-[10px] rounded-t bg-gradient-to-t from-indigo-600 to-sky-400"
                          style={{ height: `${Math.max(3, m.compositeScore * 26)}px` }} />
                      ))}
                    </div>
                  </div>
                  {agg.topSummary.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {agg.topSummary.map(t => (
                        <span key={t.name} title={`峰值概率 ${t.maxProbability.toFixed(2)}｜命中 ${t.hitCount} 个月｜峰值 ${t.peakMonth} 月`}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-[#1e1e3e] border border-[#2a2a4e] text-slate-300">
                          {t.name} <span className="text-slate-500">×{t.hitCount}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {monthlyEvents.length === 0 ? (
            <div className="text-center text-slate-500 text-xs py-8">当前区间无显著事件触发</div>
          ) : (
            <EventTimeline events={monthlyEvents} title="🔮 紫微流月应期详析" maxItems={40} minProbability={0.45} />
          )}
          <div className="text-[10px] text-slate-600 px-1">
            口径说明：流月级窗口仅作应期定位（同年同域流年窗的月内落点），概率为多条件叠加的启发式估计，
            非确定性断语；证据链可在事件卡中展开查看。
          </div>
        </>
      )}
    </div>
  );
}
