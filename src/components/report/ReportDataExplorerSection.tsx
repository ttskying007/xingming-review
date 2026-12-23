/**
 * B940（用户指令③）：深度数据（引擎全量产出）——通用渲染区
 *
 * 背景：对拍 `FullXMSYReport` 全部 70 个顶层字段与 `src/components/` 消费面，
 * 有 21 个字段在**交互式 UI 中零引用**（其中多数仅见于导出报告/AI 文本，或完全不
 * 可见）。用户指令③要求「凡参与计算/新增进来的都要显示出来」。
 *
 * 设计：不逐个定制 UI，而是**通用递归渲染**——按分组列出每个字段的实际值
 * （原始结构：对象→键值、数组→逐项、标量→文本），空值自动跳过。这样任何后续
 * 新增的报告字段只要登记一行即可上屏，杜绝「算了不显示」断链再生。
 *
 * 安全：默认折叠；数组截断 20 项、对象按键数截断 30 键、递归深度上限 3，
 * 避免超大结构拖慢渲染；数值/布尔/字符串原样显示，不臆造解释。
 */
import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Database } from 'lucide-react';
import type { FullXMSYReport } from '../../engine/types.ts';

/** 报告字段 → 中文分组名（登记即显示；未登记的字段不在本区呈现） */
const DEEP_FIELDS: Array<[keyof FullXMSYReport, string]> = [
  ['natalEvidence', '本命证据层'],
  ['parallelTimeline', '并轨大限运限'],
  ['auditTrace', '证据全链路（审计轨迹）'],
  ['stabilityDetails', '稳定性边界测试'],
  ['monthlyTriggers', '流月触发分解'],
  ['domainDetailsMap', '领域细节'],
  ['siyuAlgsComparison', '四余算法对比'],
  ['qizhengXianShensha', '七政限运神煞（22 条判据·按大限）'],   // B4586
  ['qizhengRecentYears', '七政流年（近 10 年）'],   // B4632/B4635：导出与深度数据都有
  ['detailedReading', '详批段落'],
  ['periodReading', '运限详批'],
  ['patternReport', '格局报告'],
  ['huangjiBaziIntegration', '皇极·八字融合'],
  ['jointAnalysisResults', '多系统联合分析'],
  ['ziweiFlyingStar', '紫微飞星'],
  ['femaleDestinyResult', '女命专项分析'],
  ['liuqinDeepResult', '六亲深化'],
  ['liuqinShenfengResult', '六亲说（神峰通考）'],
  ['shangguanShilunResult', '伤官十论（神峰通考）'],
  ['shenruoResult', '身弱论（神峰通考）'],
  ['jinbuhuanResult', '金不换骨髓歌（神峰通考）'],
  ['jiechiResult', '捷驰千里马赋（神峰通考）'],
  ['luoyiResult', '络绎赋六亲宫位（神峰通考）'],
  ['bingyuanResult', '病源赋疾病倾向（神峰通考）'],
  ['daijiResult', '带疾歌身体特征（神峰通考）'],
  ['xingqiResult', '刑妻歌/克子歌婚偶子息（神峰通考）'],
  ['piaodangResult', '飘荡歌迁居家业婚妾（神峰通考）'],
  ['wuyinResult', '五阴歌福德秀气官禄名利（神峰通考）'],
  ['nvmingResult', '女命歌婚域桃花（神峰通考·仅女命）'],
  ['yuejianResult', '月建生克歌命局级（神峰通考·运级仅登记）'],
  ['sigongResult', '四宫全格（神峰通考·万尚书琼玑三盘赋）'],
  ['yaquanNvResult', '崖泉女命赋婚夫子域（神峰通考·仅女命）'],
  ['yaquanNanResult', '崖泉男命赋妻财子域（神峰通考·仅男命）'],
  ['jiangmingResult', '讲命捷径赋六则（神峰通考）'],
  ['siyanResult', '四言独步六则（神峰通考）'],
  ['jinshenResult', '四言独步金神与特例格（神峰通考）'],
  ['siyan2Result', '四言独步续批五则（神峰通考）'],
  ['siyan3Result', '四言独步续批二·身弱论（神峰通考）'],
  ['congshaResult', '身弱论补+弃命从杀格（神峰通考）'],
  ['wuyanResult', '五言独步首段（神峰通考）'],
  ['shishangResult', '时上格增量+二不冲一（神峰通考）'],
  ['xijiPianResult', '喜忌篇续·四孟+专旺食神（神峰通考）'],
  ['guiluResult', '归禄格·青云得路（神峰通考）'],
  ['gufaFumingResult', '古法富命四库查（渊海古法）'],
  ['gufaFemaleResult', '古法女命神煞查（仅女命）'],
  ['dayunFullReport', '大运全报告总评'],
  ['customerProfileRef', '客户资料库引用'],
  ['qimenResult', '奇门结果'],
  ['qimenChart', '奇门盘'],
  ['liuyaoChart', '六爻盘'],
  ['fengshuiResult', '风水结果'],
  ['_pendingRectification', '定盘自动校正标记'],
];

/**
 * B5288 —— **已在上方面板"人读"呈现的字段，这里不再重复展开原始 JSON**。
 *
 * 由来：B5275–B5287 把七政/奇门/六爻/六亲补进了「综合报告」；而本区仍把这几个字段的
 * 整棵原始对象再递归展开一遍（奇门四盘、六爻 6 爻、近 10 年流年…），既是重复，也容易两处不一致。
 * ⇒ 这些字段改为「指路」：写明对应面板名，不再渲染原始结构。
 * 注意：**仍保留在 DEEP_FIELDS 登记表里**（B940 的字段覆盖锁要它），只是渲染时跳过分组。
 */
const COVERED_BY: Partial<Record<keyof FullXMSYReport, string>> = {
  qizhengXianShensha: '七政四余',
  qizhengRecentYears: '七政四余',
  qimenResult: '奇门遁甲 · 六爻纳甲',
  qimenChart: '奇门遁甲 · 六爻纳甲',
  liuyaoChart: '奇门遁甲 · 六爻纳甲',
  liuqinDeepResult: '六亲 · 神煞 · 格局',
};

const MAX_ARR = 20;
const MAX_KEYS = 30;
const MAX_DEPTH = 3;

function isEmptyValue(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object') return Object.keys(v as object).length === 0;
  return false;
}

/** 通用结构渲染（不做语义解释，忠实呈现引擎产出） */
function Skeleton({ value, depth = 0 }: { value: unknown; depth?: number }): React.ReactElement {
  if (value === null || value === undefined) return <span className="text-slate-600">—</span>;
  if (typeof value === 'boolean') {
    return <span className={value ? 'text-emerald-400' : 'text-slate-500'}>{value ? '是' : '否'}</span>;
  }
  if (typeof value === 'number') {
    return <span className="font-mono text-slate-300">{Number.isInteger(value) ? value : value.toFixed(3)}</span>;
  }
  if (typeof value === 'string') {
    return <span className="text-slate-300 break-all whitespace-pre-wrap">{value}</span>;
  }
  if (Array.isArray(value)) {
    const shown = value.slice(0, MAX_ARR);
    return (
      <div className="flex flex-col gap-0.5 pl-1 border-l border-slate-800">
        {shown.map((v, i) => (
          <div key={i} className="flex gap-1.5">
            <span className="text-slate-600 shrink-0 font-mono text-[11px]">[{i}]</span>
            {depth < MAX_DEPTH
              ? <Skeleton value={v} depth={depth + 1} />
              : <span className="text-slate-600">…</span>}
          </div>
        ))}
        {value.length > MAX_ARR && (
          <span className="text-[11px] text-slate-600">…（共 {value.length} 项）</span>
        )}
      </div>
    );
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => !isEmptyValue(v));
    const shown = entries.slice(0, MAX_KEYS);
    return (
      <div className="flex flex-col gap-0.5 pl-1 border-l border-slate-800">
        {shown.map(([k, v]) => (
          <div key={k} className="flex gap-1.5">
            <span className="text-slate-500 shrink-0 font-mono text-[11px]">{k}</span>
            {depth < MAX_DEPTH
              ? <Skeleton value={v} depth={depth + 1} />
              : <span className="text-slate-600">…</span>}
          </div>
        ))}
        {entries.length > MAX_KEYS && (
          <span className="text-[11px] text-slate-600">…（共 {entries.length} 键）</span>
        )}
      </div>
    );
  }
  return <span className="text-slate-500">{String(value)}</span>;
}

export default function ReportDataExplorerSection({ report }: { report: FullXMSYReport }) {
  const [open, setOpen] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);

  // 仅列出实际有值的字段（空值不占位）
  const groups = useMemo(() => {
    const r = report as unknown as Record<string, unknown>;
    return DEEP_FIELDS
      .map(([k, label]) => [String(k), label, r[k as string]] as const)
      .filter(([, , v]) => !isEmptyValue(v));
  }, [report]);

  // B5288：已由上面板「人读」呈现的字段 → 指路；其余仍递归展开
  const covered = useMemo(
    () => groups
      .filter(([k]) => COVERED_BY[k as keyof FullXMSYReport])
      .map(([k, label]) => ({ key: k, label, target: COVERED_BY[k as keyof FullXMSYReport]! })),
    [groups],
  );
  const deepGroups = useMemo(
    () => groups.filter(([k]) => !COVERED_BY[k as keyof FullXMSYReport]),
    [groups],
  );

  if (groups.length === 0) return null;

  return (
    <div
      className="rounded-xl border overflow-hidden mt-2"
      style={{ backgroundColor: 'rgba(255,255,255,0.02)', borderColor: open ? 'rgba(255,215,0,0.15)' : 'rgba(255,255,255,0.06)' }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
      >
        <Database className="w-3.5 h-3.5 text-cyan-400" />
        <span className="text-xs font-bold text-slate-300">深度数据（引擎全量产出）</span>
        <span className="text-[11px] text-slate-500 ml-1">{deepGroups.length} 组{covered.length ? ` · ${covered.length} 组已在上面板呈现` : ''}</span>
        <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)' }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e] flex flex-col gap-1 mt-2">
          <p className="text-[11px] text-slate-600 leading-relaxed">
            本区展示引擎已计算但未进入图形化视图的原始产出（证据链/审计轨迹/融合与专项分析等），
            忠实呈现不做额外解释，供核验与追溯。
          </p>
          {covered.length > 0 && (
            <p className="text-[10px] text-slate-500 leading-relaxed border-l-2 border-emerald-800/40 pl-2">
              已在上方面板呈现（此处不重复展开）：{covered.map((c) => `${c.label} → ${c.target}`).join('；')}
            </p>
          )}
          {deepGroups.map(([key, label, value]) => (
            <div key={key} className="rounded border border-slate-800/60">
              <button
                type="button"
                onClick={() => setOpenKey((v) => (v === key ? null : key))}
                className="w-full flex items-center gap-1.5 px-2 py-1.5 text-left hover:bg-white/[0.03] cursor-pointer"
              >
                {openKey === key
                  ? <ChevronDown className="w-3 h-3 text-slate-500" />
                  : <ChevronRight className="w-3 h-3 text-slate-500" />}
                <span className="text-[10px] font-bold text-slate-300">{label}</span>
                <span className="text-[11px] text-slate-600 font-mono ml-1">{key}</span>
              </button>
              {openKey === key && (
                <div className="px-2 pb-2 text-[11px]">
                  <Skeleton value={value} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
