/**
 * 择日面板（R13 11流派）
 *
 * 功能：
 * 1. 事由选择、流派多选、坐山朝向、月份范围
 * 2. 调用 comprehensiveSelection 综合评分
 * 3. 流派 Tab + 综合推荐 Tab
 */
import React, { useState, useCallback } from 'react';
import { Calendar, Compass, Star, Filter, ChevronDown, ChevronUp } from 'lucide-react';
import { comprehensiveSelection, ALL_METHODS } from '../../engine/date_selection/index';
import type { ComprehensiveResult, DateSelectionContext, EventType, Mountain24 } from '../../engine/date_selection/types';
import { TIAN_GAN, DI_ZHI, MOUNTAINS_24 } from '../../engine/date_selection/types';
import { taiSuiZhiForYear, ZODIAC_LIST, summarizeFamilyFit, type FamilyDayFit } from '../../engine/family_members.ts';   // B4504
import { softErrorMessage } from '../../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹
import { buildZeriReportOptions, type ZeriReportMeta } from '../../utils/zeri_report_content.ts';   // B5593：择日完整报告
import { exportReport, type ReportExportFormat } from '../../utils/report_export_v2.ts';

const EVENTS: EventType[] = ['开业', '嫁娶', '安葬', '动土', '搬迁', '入宅', '出行'];
const ELEMENTS = ['金', '木', '水', '火', '土'];

export default function FengshuiOpenDatePanel() {
  // 八字输入
  const [yearStem, setYearStem] = useState('甲');
  const [yearBranch, setYearBranch] = useState('子');
  const [monthStem, setMonthStem] = useState('丙');
  const [monthBranch, setMonthBranch] = useState('寅');
  const [dayStem, setDayStem] = useState('戊');
  const [dayBranch, setDayBranch] = useState('辰');
  const [hourStem, setHourStem] = useState('庚');
  const [hourBranch, setHourBranch] = useState('午');
  /** B4504：家庭成员（择日支持家人的八字/属相）——只产提示，不参与流派评分 */
  const [familyMembers, setFamilyMembers] = useState<Array<{ label: string; kind: 'zodiac' | 'birth'; value: string }>>([]);
  const [sitting, setSitting] = useState<Mountain24>('子');
  const [facing, setFacing] = useState<Mountain24>('午');
  const [targetYear, setTargetYear] = useState(new Date().getFullYear());
  const [monthStart, setMonthStart] = useState(1);
  const [monthEnd, setMonthEnd] = useState(12);
  const [favorableElements, setFavorableElements] = useState<string[]>([]);
  const [eventType, setEventType] = useState<EventType>('开业');
  const [selectedMethods, setSelectedMethods] = useState<string[]>(ALL_METHODS.map(m => m.id));
  const [showMethodSelect, setShowMethodSelect] = useState(false);

  // 结果
  const [result, setResult] = useState<ComprehensiveResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'comprehensive' | string>('comprehensive');
  const [expandedDate, setExpandedDate] = useState<number | null>(null);
  /** B5638：被"只显示未来"过滤掉的候选日数（如实展示，不静默删） */
  const [filteredPastCount, setFilteredPastCount] = useState(0);

  /**
   * B5593 —— 择日**完整报告**导出（HTML / WORD / PDF）。
   * 内容由 `buildZeriReportOptions` 生成：全部候选日 + 各派全部候选 + 家属提示 + 古籍依据（不截断）。
   * PDF 失败（浏览器 canvas 限制等）时降级到 window.print，与命理/风水导出同口径。
   */
  const [exporting, setExporting] = useState<ReportExportFormat | null>(null);
  const handleExport = useCallback(async (format: ReportExportFormat) => {
    if (!result) return;
    setExporting(format);
    setError('');
    try {
      const meta: ZeriReportMeta = {
        eventType,
        sitting,
        facing,
        yearRange: [targetYear, targetYear],
        monthRange: [monthStart, monthEnd],
        ownerBazi: { year: { stem: yearStem as string, branch: yearBranch as string }, month: { stem: monthStem as string, branch: monthBranch as string }, day: { stem: dayStem as string, branch: dayBranch as string }, hour: { stem: hourStem as string, branch: hourBranch as string } },
        methodNames: result.methodResults.map((m) => m.methodName),
        favorableElements: favorableElements.length > 0 ? favorableElements.map(String) : undefined,
      };
      await exportReport(format, buildZeriReportOptions(result, meta) as never);
    } catch (err) {
      // 降级：打印当前页（浏览器打印对话框可另存为 PDF）
      try { window.print(); } catch { /* 忽略 */ }
      setError(`导出失败，已切换到浏览器打印：${softErrorMessage('择日导出', err, '浏览器不支持自动导出')}`);
    } finally {
      setExporting(null);
    }
  }, [result, eventType, sitting, facing, targetYear, monthStart, monthEnd, yearStem, yearBranch, monthStem, monthBranch, dayStem, dayBranch, hourStem, hourBranch, favorableElements]);

  const handleSelect = useCallback(() => {
    setLoading(true);
    setError('');
    try {
      const ctx: DateSelectionContext = {
        ownerBazi: {
          year: { stem: yearStem as any, branch: yearBranch as any },
          month: { stem: monthStem as any, branch: monthBranch as any },
          day: { stem: dayStem as any, branch: dayBranch as any },
          hour: { stem: hourStem as any, branch: hourBranch as any },
        },
        sitting,
        facing,
        eventType,
        yearRange: [targetYear, targetYear],
        monthRange: [monthStart, monthEnd],
        favorableElements: favorableElements.length > 0 ? favorableElements as any : undefined,
        /**
         * B4504 → **B4601 修正**：此前这里 `.filter()` 掉"没填值"的成员，
         * 于是引擎的 `skipped → familyFit.unresolved` 通道**从 UI 永远走不到**
         * （真机取证：加 2 位成员、其中 1 位留空 ⇒ 结果里既没有 `zeri_family_fit` 也没有"资料不全"徽标）。
         * 现在**原样传出去**（空的 `zodiac/birthDateTime` 由 `resolveFamilyMembers` 判 skipped 并在面板点名）。
         */
        familyMembers: familyMembers.map((m) => (m.kind === 'birth'
          ? { label: m.label || undefined, birthDateTime: m.value.trim() }
          : { label: m.label || undefined, zodiac: m.value.trim() })),
        taiSuiZhi: taiSuiZhiForYear(targetYear) ?? undefined,
      };
      let res = comprehensiveSelection(ctx, selectedMethods.length > 0 && selectedMethods.length < ALL_METHODS.length ? selectedMethods : undefined);
      /**
       * B5638 —— **只显示未来日期**（用户 P2："择日演示日期别用过去的日期"）。
       * 引擎按年份/月范围出候选，范围里天然含已过去的日期；展示层此前照单全收。
       * 现在按"今天 00:00"过滤，并把过滤掉的数量如实说出来（不是静默删除）。
       */
      const today = new Date();
      const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const isFuture = (d: unknown) => typeof d === 'string' && d.replace(/\//g, '-') >= todayKey;
      const pastCount = res.candidates.filter((c) => !isFuture(c.date)).length;
      if (pastCount > 0) {
        res = { ...res, candidates: res.candidates.filter((c) => isFuture(c.date)) };
      }
      setFilteredPastCount(pastCount);
      setResult(res);
      setActiveTab('comprehensive');
    } catch (err: any) {
      setError(softErrorMessage('开业择日', err, '可更换日期范围后重试'));
    } finally {
      setLoading(false);
    }
  }, [yearStem, yearBranch, monthStem, monthBranch, dayStem, dayBranch, hourStem, hourBranch, sitting, facing, targetYear, monthStart, monthEnd, favorableElements, eventType, selectedMethods, familyMembers]);

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* 标题 */}
      <div className="glass-card glow-border rounded-xl p-4">
        <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-rose-400" />
          择日（11流派）
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          三合/三元/丛辰/禄命/天星/紫白/正五行/洪范/斗首/三式/纳音 — 多流派综合评分
        </p>
      </div>

      {/* 八字输入 */}
      <div className="glass-card rounded-xl p-4">
        <h3 className="text-sm font-bold text-slate-200 mb-3">命主八字</h3>
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: '年柱', stem: yearStem, branch: yearBranch, setStem: setYearStem, setBranch: setYearBranch },
            { label: '月柱', stem: monthStem, branch: monthBranch, setStem: setMonthStem, setBranch: setMonthBranch },
            { label: '日柱', stem: dayStem, branch: dayBranch, setStem: setDayStem, setBranch: setDayBranch },
            { label: '时柱', stem: hourStem, branch: hourBranch, setStem: setHourStem, setBranch: setHourBranch },
          ].map(({ label, stem, branch, setStem, setBranch }) => (
            <div key={label}>
              <label className="text-[10px] text-slate-500 block mb-1">{label}</label>
              <div className="flex gap-1">
                <select value={stem} onChange={e => setStem(e.target.value)} className="w-1/2 px-1 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-[10px]">
                  {TIAN_GAN.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
                <select value={branch} onChange={e => setBranch(e.target.value)} className="w-1/2 px-1 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-[10px]">
                  {DI_ZHI.map(z => <option key={z} value={z}>{z}</option>)}
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 参数 */}
      <div className="glass-card rounded-xl p-4">
        <h3 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-2">
          <Compass className="w-4 h-4 text-amber-400" />
          择日参数
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="text-[10px] text-slate-500 block mb-1">事由</label>
            <select value={eventType} onChange={e => setEventType(e.target.value as EventType)} className="w-full px-2 py-1.5 rounded-lg bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-xs">
              {EVENTS.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-500 block mb-1">坐山</label>
            <select value={sitting} onChange={e => setSitting(e.target.value as Mountain24)} className="w-full px-2 py-1.5 rounded-lg bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-xs">
              {MOUNTAINS_24.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-500 block mb-1">朝向</label>
            <select value={facing} onChange={e => setFacing(e.target.value as Mountain24)} className="w-full px-2 py-1.5 rounded-lg bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-xs">
              {MOUNTAINS_24.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-500 block mb-1">目标年份</label>
            <input type="number" value={targetYear} onChange={e => setTargetYear(+e.target.value)} className="w-full px-2 py-1.5 rounded-lg bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-xs" />
          </div>
          <div>
            <label className="text-[10px] text-slate-500 block mb-1">月份范围</label>
            <div className="flex gap-1 items-center">
              <input type="number" value={monthStart} onChange={e => setMonthStart(+e.target.value)} min={1} max={12} className="w-12 px-1 py-1.5 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-[10px]" />
              <span className="text-slate-500 text-[10px]">至</span>
              <input type="number" value={monthEnd} onChange={e => setMonthEnd(+e.target.value)} min={1} max={12} className="w-12 px-1 py-1.5 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-[10px]" />
            </div>
          </div>
        </div>

        {/* B4504：家庭成员（属相 / 出生时间）——冲煞提示，不改评分 */}
        <div className="mt-3" data-testid="zeri_family_block">
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] text-slate-500">家庭成员（可选，最多 8 人）· 仅作冲煞提示，不改变日课评分</label>
            <button
              onClick={() => setFamilyMembers((prev) => (prev.length >= 8 ? prev : [...prev, { label: '', kind: 'zodiac', value: '' }]))}
              className="text-[10px] text-rose-300 hover:text-rose-200 cursor-pointer"
            >+ 添加成员</button>
          </div>
          {familyMembers.length === 0 && (
            <p className="text-[11px] text-slate-600">未添加时不产出冲煞提示（与旧行为一致）</p>
          )}
          <div className="flex flex-col gap-1.5">
            {familyMembers.map((m, i) => (
              <div key={i} className="flex items-center gap-1.5" data-testid={`zeri_family_row_${i}`}>
                <input
                  value={m.label}
                  onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                  placeholder="称谓（父/母/子）"
                  className="w-28 px-1.5 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-[10px]"
                />
                <select
                  value={m.kind}
                  onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, kind: e.target.value as 'zodiac' | 'birth' } : x)))}
                  className="px-1.5 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-300 text-[10px]"
                >
                  <option value="zodiac">属相</option>
                  <option value="birth">出生时间</option>
                </select>
                {m.kind === 'zodiac' ? (
                  <select
                    value={m.value}
                    onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                    className="px-1.5 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-[10px]"
                  >
                    <option value="">选择属相</option>
                    {ZODIAC_LIST.map((z) => <option key={z} value={z}>{z}</option>)}
                  </select>
                ) : (
                  <input
                    value={m.value}
                    onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                    placeholder="1990-05-12 10:30"
                    className="w-40 px-1.5 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-[10px]"
                  />
                )}
                <button
                  onClick={() => setFamilyMembers((prev) => prev.filter((_, j) => j !== i))}
                  className="text-[10px] text-slate-500 hover:text-rose-300 cursor-pointer"
                >移除</button>
              </div>
            ))}
          </div>
        </div>

        {/* 喜用神 */}
        <div className="mt-3">
          <label className="text-[10px] text-slate-500 block mb-1">喜用五行</label>
          <div className="flex gap-1.5">
            {ELEMENTS.map(el => (
              <button
                key={el}
                onClick={() => setFavorableElements(prev => prev.includes(el) ? prev.filter(e => e !== el) : [...prev, el])}
                className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-colors ${favorableElements.includes(el) ? 'bg-rose-600/40 text-rose-200 border border-rose-500/50' : 'bg-[#1a1a2e] text-slate-400 border border-[#2a2a4e]'}`}
              >
                {el}
              </button>
            ))}
          </div>
        </div>

        {/* 流派选择 */}
        <div className="mt-3">
          <button
            onClick={() => setShowMethodSelect(!showMethodSelect)}
            className="flex items-center gap-1.5 text-[11px] text-blue-400 hover:text-blue-300 cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
            流派选择（已选 {selectedMethods.length}/{ALL_METHODS.length}）
            {showMethodSelect ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          {showMethodSelect && (
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {ALL_METHODS.map(m => (
                <label key={m.id} className="flex items-center gap-1.5 text-[10px] text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedMethods.includes(m.id)}
                    onChange={() => setSelectedMethods(prev => prev.includes(m.id) ? prev.filter(id => id !== m.id) : [...prev, m.id])}
                    className="accent-rose-500"
                  />
                  {m.name}
                </label>
              ))}
              <button
                onClick={() => setSelectedMethods(ALL_METHODS.map(m => m.id))}
                className="text-[10px] text-blue-400 hover:text-blue-300 cursor-pointer col-span-2"
              >
                全选
              </button>
            </div>
          )}
        </div>

        {/* 择日按钮 */}
        <button
          onClick={handleSelect}
          disabled={loading}
          className="mt-4 w-full py-2.5 rounded-lg bg-gradient-to-r from-rose-600 to-pink-600 text-white text-sm font-bold hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 cursor-pointer transition-all"
        >
          {loading ? '正在筛选吉日（11流派综合评分）...' : '📅 开始择日'}
        </button>
        {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
      </div>

      {/* 结果区 */}
      {filteredPastCount > 0 && (
        <div className="text-[11px] text-slate-500 px-1" data-testid="zeri-past-filtered">
          已隐藏 {filteredPastCount} 个已过去的日期（只展示今天及以后）
        </div>
      )}
      {result && result.candidates.length > 0 && (
        <div className="glass-card rounded-xl p-4">
          {/* B5593：完整报告导出（全部候选日/全部流派，不截断） */}
          <div className="flex items-center gap-1.5 mb-2 flex-wrap" data-testid="zeri_export_bar">
            <span className="text-[10px] text-slate-500">导出完整报告：</span>
            {(['html', 'word', 'pdf'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => void handleExport(fmt)}
                disabled={exporting !== null}
                data-testid={`zeri_export_${fmt}`}
                className="px-2 py-0.5 rounded text-[10px] border border-[#2a2a4e] bg-[#1a1a2e] text-slate-300 hover:text-white hover:border-rose-500/50 disabled:opacity-50 cursor-pointer"
                title={fmt === 'pdf' ? 'PDF 为逐章截图，100+ 页可能较慢' : undefined}
              >
                {exporting === fmt ? '生成中…' : fmt.toUpperCase()}
              </button>
            ))}
            <span className="text-[10px] text-slate-600">（含全部 {(result.totalDays ?? result.candidates.length)} 天与各派全量，非面板截断版）</span>
          </div>

          {/* Tab 切换 */}
          <div className="flex gap-1 mb-3 overflow-x-auto">
            <button
              onClick={() => setActiveTab('comprehensive')}
              className={`px-2.5 py-1 rounded text-[10px] cursor-pointer whitespace-nowrap ${activeTab === 'comprehensive' ? 'bg-rose-600/30 text-rose-200 border border-rose-500/50' : 'bg-[#1a1a2e] text-slate-400 border border-[#2a2a4e]'}`}
            >
              综合推荐
            </button>
            {result.methodResults.map(mr => (
              <button
                key={mr.methodId}
                onClick={() => setActiveTab(mr.methodId)}
                className={`px-2.5 py-1 rounded text-[10px] cursor-pointer whitespace-nowrap ${activeTab === mr.methodId ? 'bg-rose-600/30 text-rose-200 border border-rose-500/50' : 'bg-[#1a1a2e] text-slate-400 border border-[#2a2a4e]'}`}
              >
                {mr.methodName}
                <span className="ml-1 text-[11px]">{Math.round(mr.overallScore)}分</span>
              </button>
            ))}
          </div>

          {/* 综合推荐 Tab */}
          {activeTab === 'comprehensive' && (
            <div>
              <h3 className="text-sm font-bold text-slate-200 mb-2">
                综合推荐（共 {result.totalDays ?? result.candidates.length} 日
                {(result.totalDays ?? 0) > result.candidates.length ? `，列前 ${result.candidates.length}` : ''}）
              </h3>
              {/* B4542：合家小结（"综合"不只是逐日备注；仍不改分） */}
              {(() => {
                const fits = result.candidates.map((c) => (c as unknown as { familyFit?: FamilyDayFit }).familyFit);
                if (!fits.some(Boolean)) return null;
                const sum = summarizeFamilyFit(fits);
                return (
                  <>
                    <p data-testid="zeri_family_summary" className="mb-2 text-[10px] text-slate-400 rounded border border-slate-800 bg-slate-950/40 px-2 py-1">
                      👨‍👩‍👧 {sum.note}（仅提示，不改日课评分）
                    </p>
                    {/* B4600：资料不全的成员显式成徽标（与阴宅/阳宅同口径，别只写在长文案里） */}
                    {Array.isArray(sum.unresolved) && sum.unresolved.length > 0 && (
                      <div
                        data-testid="zeri_family_unresolved"
                        className="mb-2 -mt-1 text-[11px] text-slate-500"
                        title={sum.unresolved.map((u) => `${u.label}：${u.reason}`).join('　')}
                      >
                        ⚠ {sum.unresolved.length} 人资料不全未参与判定（{sum.unresolved.map((u) => u.label).join('、')}）
                      </div>
                    )}
                  </>
                );
              })()}
              {/* 冲突裁决 */}
              {result.conflicts.length > 0 && (
                <div className="mb-3 p-2 rounded bg-amber-950/20 border border-amber-800/30">
                  <p className="text-[10px] text-amber-400 font-bold">流派分歧提醒</p>
                  {result.conflicts.slice(0, 3).map((c, i) => (
                    <p key={i} className="text-[11px] text-amber-300/70 mt-1">{c.date}: {c.reason}</p>
                  ))}
                  {/* B4816：分歧提醒只列 3 条 —— 必须给总数（择日决策依赖它） */}
                  {result.conflicts.length > 3 && (
                    <p className="text-[11px] text-amber-300/60 italic mt-1" data-testid="zeri_conflicts_more">
                      …另有 {result.conflicts.length - 3} 条分歧
                    </p>
                  )}
                </div>
              )}
              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                {result.candidates.map((c, i) => (
                  <div key={i} className="border border-[#2a2a4e] rounded-lg overflow-hidden">
                    <button
                      onClick={() => setExpandedDate(expandedDate === i ? null : i)}
                      className="w-full flex items-center justify-between px-3 py-2.5 bg-[#1a1a2e] cursor-pointer hover:bg-[#222244] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-amber-300">{c.date}</span>
                        <span className="text-[10px] text-slate-400">{c.lunarDate}</span>
                        <span className="text-[10px] text-slate-500">{c.dayPillar.stem}{c.dayPillar.branch}日</span>
                      </div>
                      <span className={`text-xs font-bold ${c.score >= 80 ? 'text-emerald-400' : c.score >= 60 ? 'text-amber-400' : 'text-red-400'}`}>
                        {c.score}分
                        {/* B2561：古籍条文调整参考分（Phase C adjustedScore，限幅±3；与基础分差=古籍调整量） */}
                        {typeof (c as { adjustedScore?: number }).adjustedScore === 'number' && (c as { adjustedScore?: number }).adjustedScore !== c.score && (
                          <span className="ml-0.5 text-[11px] text-violet-400 font-normal" title="《協紀辨方書》义例/宜忌调整（限幅±3）">
                            ({(c as { adjustedScore?: number }).adjustedScore! > c.score ? '+' : ''}{(c as { adjustedScore?: number }).adjustedScore! - c.score})
                          </span>
                        )}
                      </span>
                      {/* B4504：家人冲煞**折叠时也要能看见**（这是"要不要避开这天"的第一眼信号） */}
                      {(() => {
                        const ff = (c as unknown as { familyFit?: { level: string; hits: Array<{ label: string; type: string }> } }).familyFit;
                        if (!ff || ff.level === 'none') return null;
                        return (
                          <span
                            data-testid="zeri_family_badge"
                            className={`ml-2 text-[11px] px-1.5 py-0.5 rounded border ${ff.level === 'avoid' ? 'border-rose-500/40 text-rose-300' : 'border-amber-500/40 text-amber-300'}`}
                            title={ff.hits.map((h) => `${h.label}${h.type}`).join('、')}
                          >
                            👨‍👩‍👧 {ff.level === 'avoid' ? '家人冲' : '家人刑害'} {ff.hits.length}
                          </span>
                        );
                      })()}
                    </button>
                    {expandedDate === i && (
                      <div className="px-3 py-2.5 space-y-2 text-[11px]">
                        {c.methods && c.methods.length > 0 && (
                          <div>
                            <span className="text-indigo-400 font-bold">符合择日体系:</span>
                            {c.methods.map((m, mi) => (
                              <span key={`${m}-${mi}`} className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-950/30 text-indigo-300 text-[10px] inline-block mt-0.5">{m}</span>
                            ))}
                          </div>
                        )}
                        {c.auspiciousFactors.length > 0 && (
                          <div>
                            <span className="text-emerald-400 font-bold">吉:</span>
                            {c.auspiciousFactors.map((f, fi) => (
                              <span key={fi} className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-950/30 text-emerald-300 text-[10px] inline-block mt-0.5">{f}</span>
                            ))}
                          </div>
                        )}
                        {c.inauspiciousFactors.length > 0 && (
                          <div>
                            <span className="text-red-400 font-bold">忌:</span>
                            {c.inauspiciousFactors.map((f, fi) => (
                              <span key={fi} className="ml-1.5 px-1.5 py-0.5 rounded bg-red-950/30 text-red-300 text-[10px] inline-block mt-0.5">{f}</span>
                            ))}
                          </div>
                        )}
                        {c.recommendedHours && c.recommendedHours.length > 0 && (
                          <div>
                            <span className="text-amber-400 font-bold">推荐时辰:</span>
                            {c.recommendedHours.map((h, hi) => (
                              <span key={`${h.branch}-${hi}`} title={h.reason} className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-950/30 text-amber-300 text-[10px] inline-block mt-0.5">
                                {h.branch}时 {h.timeRange}（{h.score}分）
                              </span>
                            ))}
                          </div>
                        )}
                        {/* B4504：家庭成员冲煞提示（advisory，已明确不算分） */}
                        {(c as unknown as { familyFit?: { level: string; hits: Array<{ label: string; type: string; detail: string }>; note: string } }).familyFit && (() => {
                          const ff = (c as unknown as { familyFit?: { level: string; hits: Array<{ label: string; type: string; detail: string }>; note: string } }).familyFit!;
                          const cls = ff.level === 'avoid'
                            ? 'border-rose-500/30 bg-rose-500/[0.07] text-rose-200'
                            : ff.level === 'caution'
                              ? 'border-amber-500/30 bg-amber-500/[0.07] text-amber-200'
                              : 'border-slate-700 bg-slate-800/30 text-slate-400';
                          return (
                            <div data-testid="zeri_family_fit" className={`mt-1 rounded border px-1.5 py-1 text-[10px] leading-relaxed ${cls}`}>
                              👨‍👩‍👧 家人冲煞：{ff.note}
                              {ff.hits.length > 0 && (
                                <span className="block text-[11px] text-slate-400 mt-0.5">
                                  {ff.hits.map((h) => `${h.detail}（${h.type}）`).join('；')}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                        {c.overallAnalysis && <p className="text-slate-400 leading-relaxed mt-1">{c.overallAnalysis}</p>}
                        {c.clauses && c.clauses.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {/* B2577 锚：候选日条文引用出口（DateCandidate.clauses 引擎产 UI 零消费） */}
                            {c.clauses.slice(0, 3).map((cl, ci) => (
                              <span key={ci} title={cl}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-[#15202e] border border-[#24404f] text-sky-300/80 max-w-[320px] truncate">
                                📜 {cl}
                              </span>
                            ))}
                            {c.clauses.length > 3 && (
                              <span className="text-[10px] text-slate-500 self-center">等 {c.clauses.length} 条</span>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 流派 Tab */}
          {activeTab !== 'comprehensive' && (
            <div>
              {result.methodResults.filter(mr => mr.methodId === activeTab).map(mr => (
                <div key={mr.methodId}>
                  <h3 className="text-sm font-bold text-slate-200 mb-1">{mr.methodName}</h3>
                  <p className="text-[10px] text-slate-500 mb-2">{mr.description}</p>
                  <p className="text-[10px] text-slate-400 mb-2">流派总体评分: {Math.round(mr.overallScore)}分</p>
                  {/*
                    B4816 → **B5591 修正**：此前判据是 `mr.candidates.length > 10`，但引擎返回的
                    `candidates` 已是 `slice(0,10)` ⇒ 条件**永远不成立**，这行提示从未显示过。
                    现在用引擎给的 `totalCandidates`（截断前的真实数量）。
                  */}
                  {(mr.totalCandidates ?? mr.candidates.length) > 10 && (
                    <p className="text-[10px] text-slate-500 mb-1" data-testid="zeri_school_candidates_more">
                      共 {mr.totalCandidates ?? mr.candidates.length} 个候选日，列前 10
                    </p>
                  )}
                  <div className="space-y-2 max-h-[500px] overflow-y-auto">
                    {mr.candidates.slice(0, 10).map((c, i) => (
                      <div key={i} className="border border-[#2a2a4e] rounded-lg p-2.5">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-amber-300">{c.date}</span>
                          <span className={`text-xs font-bold ${c.score >= 80 ? 'text-emerald-400' : c.score >= 60 ? 'text-amber-400' : 'text-red-400'}`}>
                            {c.score}分
                            {/* B2561：古籍条文调整参考分（Phase C adjustedScore，限幅±3） */}
                            {typeof (c as { adjustedScore?: number }).adjustedScore === 'number' && (c as { adjustedScore?: number }).adjustedScore !== c.score && (
                              <span className="ml-0.5 text-[11px] text-violet-400 font-normal" title="《協紀辨方書》义例/宜忌调整（限幅±3）">
                                ({(c as { adjustedScore?: number }).adjustedScore! > c.score ? '+' : ''}{(c as { adjustedScore?: number }).adjustedScore! - c.score})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {c.dayPillar.stem}{c.dayPillar.branch}日{c.hourPillar ? ` · ${c.hourPillar.stem}${c.hourPillar.branch}时柱` : ''} · {c.lunarDate}
                        </div>
                        {c.auspiciousFactors.length > 0 && (
                          <div className="mt-1">
                            {c.auspiciousFactors.map((f, fi) => (
                              <span key={fi} className="mr-1 px-1.5 py-0.5 rounded bg-emerald-950/30 text-emerald-300 text-[11px] inline-block mt-0.5">{f}</span>
                            ))}
                          </div>
                        )}
                        {c.inauspiciousFactors.length > 0 && (
                          <div className="mt-1">
                            {c.inauspiciousFactors.map((f, fi) => (
                              <span key={fi} className="mr-1 px-1.5 py-0.5 rounded bg-red-950/30 text-red-300 text-[11px] inline-block mt-0.5">{f}</span>
                            ))}
                          </div>
                        )}
                        {c.recommendedHours && c.recommendedHours.length > 0 && (
                          <div className="mt-1">
                            <span className="text-amber-400 font-bold">推荐时辰:</span>
                            {c.recommendedHours.map((h, hi) => (
                              <span key={`${h.branch}-${hi}`} title={h.reason} className="mr-1 px-1.5 py-0.5 rounded bg-amber-950/30 text-amber-300 text-[11px] inline-block mt-0.5">
                                {h.branch}时 {h.timeRange}（{h.score}分）
                              </span>
                            ))}
                          </div>
                        )}
                        {c.overallAnalysis && <p className="text-[10px] text-slate-400 mt-1">{c.overallAnalysis}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}