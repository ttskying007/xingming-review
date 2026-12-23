/**
 * 七政四余「交叉印证」事件 Tab（B3004 lazy 拆分）
 *
 * 双视图（与 ZiweiEventTab 同构）：
 * 1. 全周期年轴：共享聚合器 collectReportEventWindows（全寿程 birthYear+80，流月归并年窗），
 *    经 useSystemEvents(report,'qizheng') 取七政体系事件窗。
 * 2. 流月应期详析（近3年，含当年）：月粒度应期定位视图，与年轴区间语义有意分离。
 *
 * B3004：本 Tab 整体 React.lazy 化——useSystemEvents→cross_system→九系聚合链（~3.5MB 条文桶）
 * 与流月星历重算链出 QizhengPanel 首开闭包，点击「交叉印证」Tab 时加载。
 */
import React, { useMemo } from 'react';
import EventTimeline from '../visualizations/EventTimeline.tsx';
import { getQizhengMonthlyEventWindowsRange } from '../../engine/qizheng/qizheng_monthly_transit.ts';
import { useSystemEvents } from '../../hooks/useLifecycleEventWindows.ts';
import type { AstroChart, FullXMSYReport } from '../../engine/types.ts';

interface QizhengEventsTabProps {
  astroChart: AstroChart;
  report?: FullXMSYReport | null;
}

export default function QizhengEventsTab({ astroChart: chart, report }: QizhengEventsTabProps) {
  // 全周期年轴：共享聚合器 rollup 年窗（全寿程 birthYear+80），与主轴同口径
  const { events: qizhengYearlyEvents, computing: qizhengAxisComputing } = useSystemEvents(report, "qizheng");

  // 七政流月过宫事件（近3年，含当年）
  const qizhengEvents = useMemo(() => {
    try {
      const now = new Date().getFullYear();
      const birthYear = Number(String(chart.birthTime).slice(0, 4)) || now - 30;
      // 多年批量调用：跨年同质复现降权需连续年份上下文（see getQizhengMonthlyEventWindowsRange）
      // 口径注：此处 ±1 年为专属面板流月应期视图（月粒度，用户既定口径）；聚合器主轴另走
      // 41 年年窗口径（collectReportEventWindows），两处区间语义有意分离、勿“对齐”
      return getQizhengMonthlyEventWindowsRange(chart, birthYear, now - 1, now + 1);
    } catch {
      return [];
    }
  }, [chart]);

  return (
    <div className="flex flex-col gap-2">
      {/* 全周期年轴：每条事件卡均显式标注公历年份，按年排序时分组渲染 */}
      {(() => {
        if (!report) return null;
        if (qizhengAxisComputing) {
          return <div className="text-center text-slate-500 text-xs py-6">全周期年轴推演中…（含七政流月星历重算，冷缓存 ~2-4s）</div>;
        }
        if (qizhengYearlyEvents.length === 0) return null;
        return (
          <EventTimeline
            events={qizhengYearlyEvents}
            title="🪐 七政四余全周期事件年轴（流月归并年窗·年份已标注）"
            maxItems={30}
            loadStep={30}
          />
        );
      })()}
      {/* 流月应期详析（近3年，含当年）：月粒度应期定位视图，与年轴区间语义有意分离 */}
      <EventTimeline
        events={qizhengEvents}
        title="🪐 七政流月过宫应期详析（近3年）"
        maxItems={40}
      />
      <div className="text-[10px] text-slate-600 px-1">
        口径说明：逐月计算七政四余真实黄经落入本命十二宫（误差 &lt;0.1°），吉曜为正向事件、凶曜转为风险事件；概率为启发式估计，非必然断语。出窗门槛：同月同宫 ≥2 颗流曜汇聚（主曜亦须伴曜）；同质事件连续 3 年以上重复则概率递减；年轴为流月归并年窗（流月仅作应期定位）；概率量程结构性低于 0.45，故不设显示门槛。切「按年份」排序可按年分组浏览。
      </div>
    </div>
  );
}
