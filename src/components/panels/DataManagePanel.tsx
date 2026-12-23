/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 数据管理可视化面板（R5 风水条文中枢）
 *
 * 三个 Tab：
 *  1. 条文浏览器：静态全集 + 自定义条文，按 source/school/dimension/verification 分面筛选 + 全文搜索，
 *     朴素限高分页渲染（无虚拟滚动库）；只读展示 rule 结构。
 *  2. 自定义条文编辑器：表单化构建 FengshuiPassage + PassageRule（六种 PassageCondition + PassageEffect），
 *     冲突防护（id 前缀/scoreDelta clamp/feature_match 词表校验），实时预演（evaluateCondition/executePassageRules）。
 *  3. 台账视图：buildSourceLedger 逐本台账 + runCoverageAudit 覆盖度审计表格化。
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  Database,
  Search,
  Plus,
  Trash2,
  Pencil,
  Download,
  Upload,
  FlaskConical,
  BookOpen,
  ClipboardList,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  HelpCircle,
} from 'lucide-react';
import { allFengshuiPassages } from '../../engine/fengshui/passages/index';
import type {
  FengshuiPassage,
  PassageCondition,
  PassageRule,
} from '../../engine/fengshui/passages/types';
import {
  executePassageRules,
  evaluateCondition,
  type PassageRuleContext,
} from '../../engine/fengshui/passage_rule_engine';
import { buildSourceLedger } from '../../engine/fengshui/passages/source_registry';
import { runCoverageAudit } from '../../engine/fengshui/passages/coverage_audit';
import { TWENTY_FOUR_MOUNTAINS } from '../../engine/fengshui/constants';
import {
  PRODUCED_TOKENS,
  DERIVE_RULES,
  KEYWORD_BRIDGES,
} from '../../engine/fengshui/feature_registry';
import {
  useCustomPassageStore,
  buildKnownFeatureTokens,
  MAX_SINGLE_DELTA,
} from '../../stores/customPassageStore';

// ─── 常量 ──────────────────────────────────────────────────────────────────

type Tab = 'browser' | 'editor' | 'ledger';

const VERIFICATION_LABELS: Record<string, string> = {
  verified_original: '古籍原文',
  paraphrased: '现代释义',
  inferred: '推断',
  modern_composition: '现代编纂',
};

const DIMENSION_LABELS: Record<string, string> = {
  dragon: '龙脉', sand: '砂手', water: '水法', xue: '穴场', facing: '朝向', overall: '综合',
};

const CONDITION_TYPES: { value: PassageCondition['type']; label: string }[] = [
  { value: 'always', label: '无条件（通用准则）' },
  { value: 'keyword_present', label: '关键词出现' },
  { value: 'score_range', label: '维度分数范围' },
  { value: 'feature_match', label: '特征匹配' },
  { value: 'direction_match', label: '朝向/坐山匹配' },
  { value: 'negation', label: '条件取反' },
];

const PAGE_SIZE = 60;

const KNOWN_TOKENS = [...buildKnownFeatureTokens()].sort();

// feature_match token 的中文标签选项（供可搜索下拉显示术语名）
const TOKEN_OPTIONS: { value: string; label: string }[] = (() => {
  const seen = new Set<string>();
  const out: { value: string; label: string }[] = [];
  const add = (value: string, label: string) => {
    if (seen.has(value)) return;
    seen.add(value);
    out.push({ value, label });
  };
  for (const c of PRODUCED_TOKENS) add(c.token, c.label);
  for (const d of DERIVE_RULES) add(d.token, d.label);
  for (const b of KEYWORD_BRIDGES) add(b.keyword, b.note || b.keyword);
  return out.sort((a, b) => a.value.localeCompare(b.value));
})();

const TOKEN_LABELS: Record<string, string> = Object.fromEntries(
  TOKEN_OPTIONS.map(o => [o.value, o.label]),
);

// 六维含义引导（板块6 字段级引导）
const DIMENSION_HINTS: Record<string, string> = {
  dragon: '龙脉：来龙起伏、剥换、入首等山体走势',
  sand: '砂手：左右护砂、朝案、禽星等环护砂体',
  water: '水法：来去水、水口、明堂聚水等',
  xue: '穴场：点穴真假、乘气、窝钳乳突等',
  facing: '朝向：坐山立向、二十四山吉凶',
  overall: '综合：跨维度的通用准则',
};

// 字段级引导文案（hover tooltip）
const FIELD_HINTS = {
  text: '古籍原文或现代释义正文，保存后作为证据展示。必填。',
  source: '古籍名称，如《葬经》《撼龙经》；自编条文可填"自定义"。必填。',
  keywords: '便于检索的标签词，逗号分隔，不参与规则求值。',
  scoreDelta: `条件命中时对该维度的加减分，正数加分负数扣分，单条上限 ±${MAX_SINGLE_DELTA}。`,
  confidence: '0-1，越高该条证据权重越大；最终得分 = scoreDelta × 置信 × 来源系数。',
  condition: '决定何时触发本条规则；不同类型对应不同的上下文匹配方式。',
  featureMatch: '要求上下文特征全部命中（AND）。token 须在校验词表内，可用下拉插入。',
  keywordPresent: '任一关键词出现在上下文特征中即命中（OR，支持子串双向匹配）。',
} as const;

// 每种 condition 类型的示例模板（一键填充完整条文）
const PASSAGE_TEMPLATES: { key: string; label: string; make: (id: string) => FengshuiPassage }[] = [
  {
    key: 'always',
    label: '通用准则（always）',
    make: (id) => ({
      id, text: '藏风聚气，得水为上，藏风次之。', source: '葬经',
      sourceVerification: 'paraphrased', keywords: ['藏风', '聚气', '得水'],
      rule: {
        dimension: 'overall', condition: { type: 'always' },
        effect: { scoreDelta: 3, confidence: 0.6, aspect: '整体格局', recommendation: '优先考量得水与藏风的平衡' },
        applicableTo: ['yin', 'yang'],
      },
    }),
  },
  {
    key: 'feature_match',
    label: '特征匹配（feature_match）',
    make: (id) => ({
      id, text: '水聚天心，财禄丰盈。', source: '水龙经',
      sourceVerification: 'paraphrased', keywords: ['水聚', '明堂'],
      rule: {
        dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering'] },
        effect: { scoreDelta: 6, confidence: 0.7, aspect: '财运', recommendation: '明堂宜开阔聚水' },
        applicableTo: ['yin', 'yang'],
      },
    }),
  },
  {
    key: 'keyword_present',
    label: '关键词出现（keyword_present）',
    make: (id) => ({
      id, text: '反弓水缠身，主破财退败。', source: '雪心赋',
      sourceVerification: 'paraphrased', keywords: ['反弓水'],
      rule: {
        dimension: 'water', condition: { type: 'keyword_present', keywords: ['reverse_bow', '反弓'] },
        effect: { scoreDelta: -6, confidence: 0.7, aspect: '破财', recommendation: '避开反弓水冲射之位' },
        applicableTo: ['yin', 'yang'],
      },
    }),
  },
  {
    key: 'score_range',
    label: '维度分数范围（score_range）',
    make: (id) => ({
      id, text: '龙真穴的，福泽绵长；龙弱则气散。', source: '撼龙经',
      sourceVerification: 'inferred', keywords: ['真龙'],
      rule: {
        dimension: 'dragon', condition: { type: 'score_range', dimension: 'dragon', min: 70 },
        effect: { scoreDelta: 5, confidence: 0.6, aspect: '气脉', recommendation: '龙脉旺盛可主贵' },
        applicableTo: ['yin'],
      },
    }),
  },
  {
    key: 'direction_match',
    label: '朝向/坐山匹配（direction_match）',
    make: (id) => ({
      id, text: '子山午向，坎宅得位。', source: '八宅明镜',
      sourceVerification: 'inferred', keywords: ['子山', '午向'],
      rule: {
        dimension: 'facing', condition: { type: 'direction_match', directions: ['子', '午'] },
        effect: { scoreDelta: 4, confidence: 0.55, aspect: '立向', recommendation: '合坐山则宜' },
        applicableTo: ['yin', 'yang'],
      },
    }),
  },
  {
    key: 'negation',
    label: '条件取反（negation）',
    make: (id) => ({
      id, text: '无水口关锁，则气随水去。', source: '入地眼',
      sourceVerification: 'inferred', keywords: ['水口'],
      rule: {
        dimension: 'water',
        condition: { type: 'negation', condition: { type: 'feature_match', features: ['water_gate_locked'] } },
        effect: { scoreDelta: -4, confidence: 0.6, aspect: '气聚', recommendation: '宜察水口有无关拦' },
        applicableTo: ['yin'],
      },
    }),
  },
];

// ─── 子组件：条文卡片 ────────────────────────────────────────────────────────

function PassageCard({
  p, isCustom, onEdit, onDelete,
}: {
  p: FengshuiPassage;
  isCustom: boolean;
  onEdit?: (p: FengshuiPassage) => void;
  onDelete?: (id: string) => void;
}) {
  return (
    <div className="border border-slate-700/50 rounded-lg p-3 bg-slate-900/40">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap text-[11px]">
          <span className="font-mono text-slate-500">{p.id}</span>
          <span className="text-amber-300">《{p.source}{p.chapter ? `·${p.chapter}` : ''}》</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
            {VERIFICATION_LABELS[p.sourceVerification] ?? p.sourceVerification}
          </span>
          {p.school && <span className="px-1.5 py-0.5 rounded bg-indigo-900/40 text-indigo-300">{p.school}</span>}
          {isCustom && <span className="px-1.5 py-0.5 rounded bg-emerald-900/50 text-emerald-300">自定义</span>}
        </div>
        {isCustom && (
          <div className="flex items-center gap-1 shrink-0">
            <button onClick={() => onEdit?.(p)} className="p-1 text-slate-400 hover:text-amber-300 cursor-pointer" title="编辑">
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => onDelete?.(p.id)} className="p-1 text-slate-400 hover:text-red-400 cursor-pointer" title="删除">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
      <p className="text-[13px] text-slate-200 mt-1.5 leading-relaxed">{p.text}</p>
      {p.rule && (
        <div className="mt-2 text-[11px] text-slate-400 border-t border-slate-800 pt-1.5 flex flex-wrap gap-x-3 gap-y-1">
          <span>维度：<span className="text-slate-200">{DIMENSION_LABELS[p.rule.dimension] ?? p.rule.dimension}</span></span>
          <span>条件：<span className="text-slate-200">{p.rule.condition.type}</span></span>
          <span>评分：<span className={p.rule.effect.scoreDelta >= 0 ? 'text-emerald-400' : 'text-red-400'}>{p.rule.effect.scoreDelta >= 0 ? '+' : ''}{p.rule.effect.scoreDelta}</span></span>
          <span>置信：<span className="text-slate-200">{p.rule.effect.confidence}</span></span>
          <span>适用：<span className="text-slate-200">{p.rule.applicableTo.join('/')}</span></span>
        </div>
      )}
    </div>
  );
}

// ─── Tab 1：条文浏览器 ───────────────────────────────────────────────────────

function BrowserTab({
  custom, onEdit, onDelete,
}: {
  custom: FengshuiPassage[];
  onEdit: (p: FengshuiPassage) => void;
  onDelete: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');
  const [dimension, setDimension] = useState('');
  const [verification, setVerification] = useState('');
  const [page, setPage] = useState(1);

  const customIds = useMemo(() => new Set(custom.map(p => p.id)), [custom]);
  const all = useMemo(() => [...allFengshuiPassages, ...custom], [custom]);

  const sources = useMemo(() => {
    const set = new Set<string>();
    for (const p of all) set.add(p.source);
    return [...set].sort();
  }, [all]);

  const filtered = useMemo(() => {
    const kw = search.trim();
    return all.filter(p => {
      if (source && p.source !== source) return false;
      if (verification && p.sourceVerification !== verification) return false;
      if (dimension && p.rule?.dimension !== dimension) return false;
      if (kw && !(p.text.includes(kw) || p.id.includes(kw) || (p.keywords ?? []).some(k => k.includes(kw)))) return false;
      return true;
    });
  }, [all, search, source, verification, dimension]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE);

  const reset = useCallback(() => { setPage(1); }, []);

  return (
    <div className="flex flex-col gap-3">
      {/* 筛选栏 */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); reset(); }}
            placeholder="搜索原文 / id / 关键词"
            className="w-full pl-8 pr-2 py-1.5 text-[13px] bg-slate-900/60 border border-slate-700 rounded-lg text-slate-200"
          />
        </div>
        <select value={source} onChange={e => { setSource(e.target.value); reset(); }} className="py-1.5 px-2 text-[12px] bg-slate-900/60 border border-slate-700 rounded-lg text-slate-300">
          <option value="">全部来源（{sources.length}）</option>
          {sources.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={dimension} onChange={e => { setDimension(e.target.value); reset(); }} className="py-1.5 px-2 text-[12px] bg-slate-900/60 border border-slate-700 rounded-lg text-slate-300">
          <option value="">全部维度</option>
          {Object.entries(DIMENSION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={verification} onChange={e => { setVerification(e.target.value); reset(); }} className="py-1.5 px-2 text-[12px] bg-slate-900/60 border border-slate-700 rounded-lg text-slate-300">
          <option value="">全部验证等级</option>
          {Object.entries(VERIFICATION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="text-[11px] text-slate-500">
        共 {filtered.length} 条（静态 {allFengshuiPassages.length} + 自定义 {custom.length}）· 第 {curPage}/{totalPages} 页
      </div>

      {/* 限高列表（朴素分页，非虚拟滚动） */}
      <div className="flex flex-col gap-2 max-h-[560px] overflow-auto pr-1">
        {pageItems.map(p => (
          <PassageCard key={p.id} p={p} isCustom={customIds.has(p.id)} onEdit={onEdit} onDelete={onDelete} />
        ))}
        {pageItems.length === 0 && <div className="text-center text-slate-500 text-sm py-8">无匹配条文</div>}
      </div>

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 text-[12px]">
          <button disabled={curPage <= 1} onClick={() => setPage(curPage - 1)} className="px-3 py-1 rounded border border-slate-700 text-slate-300 disabled:opacity-40 cursor-pointer">上一页</button>
          <span className="text-slate-400">{curPage} / {totalPages}</span>
          <button disabled={curPage >= totalPages} onClick={() => setPage(curPage + 1)} className="px-3 py-1 rounded border border-slate-700 text-slate-300 disabled:opacity-40 cursor-pointer">下一页</button>
        </div>
      )}
    </div>
  );
}

// ─── Tab 3：台账视图 ─────────────────────────────────────────────────────────

function LedgerTab() {
  const ledger = useMemo(() => buildSourceLedger(), []);
  const audit = useMemo(() => runCoverageAudit(), []);

  return (
    <div className="flex flex-col gap-4">
      {/* 覆盖度总览 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <Stat label="条文总量" value={audit.total} />
        <Stat label="含规则条文" value={`${audit.ruleCoverage.withRule}（${(audit.ruleCoverage.ratio * 100).toFixed(0)}%）`} />
        <Stat label="来源数" value={ledger.totalSources} />
        <Stat label="零规则来源" value={ledger.zeroRuleSources.length} warn={ledger.zeroRuleSources.length > 0} />
      </div>

      {/**
        * B4839 —— 第三处消费点（B4837 分类 / B4838 优先级清单 之后）：
        * 面板原来直接用 `ledger.classicGaps`（含「原文容量到顶」的书）⇒ 用户看到琥珀色
        * 「六大经典缺口：青囊奥语 44/80（缺36）」会以为要去补 36 条——而原文只有 25 句（B1363）。
        * 现分两行：**真采集缺口**用琥珀警告；**容量到顶**用中性灰（明写“补不了”）。
        */}
      {(ledger.collectionGaps.length > 0 || ledger.capacityBoundGaps.length > 0) && (
        <div className={`text-[12px] rounded-lg p-2.5 border ${ledger.collectionGaps.length > 0
          ? 'text-amber-300 bg-amber-950/30 border-amber-900/40'
          : 'text-slate-400 bg-slate-950/40 border-slate-800'}`}
          data-testid="passage_classic_gaps">
          <div className="flex items-center gap-1.5 font-semibold mb-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            六大经典：待补 {ledger.collectionGaps.length} 本 ｜ 原文容量到顶 {ledger.capacityBoundGaps.length} 本
          </div>
          {ledger.collectionGaps.length > 0 && (
            <div data-testid="passage_collection_gaps">待补：{ledger.collectionGaps.join('　·　')}</div>
          )}
          {ledger.capacityBoundGaps.length > 0 && (
            <div className="text-[11px] opacity-80" data-testid="passage_capacity_bound">
              容量到顶（补不了，target 高估）：{ledger.capacityBoundGaps.join('　·　')}
            </div>
          )}
        </div>
      )}

      {/* 逐本台账 */}
      <div>
        <h4 className="text-[13px] font-semibold text-slate-300 mb-1.5">逐本台账（buildSourceLedger）</h4>
        <div className="max-h-[360px] overflow-auto border border-slate-800 rounded-lg">
          <table className="w-full text-[11px]">
            <thead className="sticky top-0 bg-slate-900 text-slate-400">
              <tr>
                <th className="text-left px-2 py-1.5">来源</th>
                <th className="text-right px-2 py-1.5">条数</th>
                <th className="text-right px-2 py-1.5">规则</th>
                <th className="text-right px-2 py-1.5">目标</th>
                <th className="text-right px-2 py-1.5">缺口</th>
                <th className="text-right px-2 py-1.5">完整度</th>
              </tr>
            </thead>
            <tbody>
              {ledger.entries.map(e => (
                <tr key={e.source} className={`border-t border-slate-800 ${e.zeroRule ? 'bg-red-950/20' : ''}`}>
                  <td className="px-2 py-1 text-slate-200">{e.source}</td>
                  <td className="px-2 py-1 text-right text-slate-300">{e.count}</td>
                  <td className={`px-2 py-1 text-right ${e.zeroRule ? 'text-red-400' : 'text-slate-300'}`}>{e.withRule}</td>
                  <td className="px-2 py-1 text-right text-slate-500">{e.target || '—'}</td>
                  <td className="px-2 py-1 text-right text-slate-500">{e.gap || '—'}</td>
                  <td className="px-2 py-1 text-right text-slate-300">{e.completeness}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 接线追溯 */}
      <div className="text-[12px] text-slate-400">
        <h4 className="text-[13px] font-semibold text-slate-300 mb-1.5">规则消费（coverage_audit.wiring）</h4>
        <div className="flex flex-wrap gap-3">
          <span>已消费规则：<span className="text-emerald-400">{audit.wiring.rulesConsumed}</span></span>
          <span>未消费规则：<span className="text-amber-400">{audit.wiring.rulesUnconsumed}</span></span>
          <span>接线点：<span className="text-slate-200">{audit.wiring.points.length}</span></span>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, warn }: { label: string; value: React.ReactNode; warn?: boolean }) {
  return (
    <div className={`rounded-lg border p-2.5 ${warn ? 'border-amber-800/50 bg-amber-950/20' : 'border-slate-800 bg-slate-900/40'}`}>
      <div className="text-[10px] text-slate-500">{label}</div>
      <div className={`text-lg font-bold ${warn ? 'text-amber-300' : 'text-slate-100'}`}>{value}</div>
    </div>
  );
}

export default function DataManagePanel() {
  const [tab, setTab] = useState<Tab>('browser');
  const passages = useCustomPassageStore(s => s.passages);
  const upsert = useCustomPassageStore(s => s.upsert);
  const remove = useCustomPassageStore(s => s.remove);
  const exportJSON = useCustomPassageStore(s => s.exportJSON);
  const importJSON = useCustomPassageStore(s => s.importJSON);
  const makeId = useCustomPassageStore(s => s.makeId);
  const lastError = useCustomPassageStore(s => s.lastError);

  const [editing, setEditing] = useState<FengshuiPassage | null>(null);

  const startEdit = useCallback((p: FengshuiPassage) => {
    setEditing(p);
    setTab('editor');
  }, []);

  const handleExport = useCallback(() => {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'custom_passages.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [exportJSON]);

  const handleImport = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => importJSON(String(reader.result));
    reader.readAsText(file);
    e.target.value = '';
  }, [importJSON]);

  const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'browser', label: '条文浏览器', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { key: 'editor', label: '自定义编辑器', icon: <Pencil className="w-3.5 h-3.5" /> },
    { key: 'ledger', label: '来源台账', icon: <ClipboardList className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="glass-card glow-border rounded-xl p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-amber-400" />
          <h3 className="text-base font-bold text-slate-100">数据管理 · 风水条文中枢</h3>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExport} className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] rounded-lg border border-slate-700 text-slate-300 hover:border-amber-600/50 cursor-pointer">
            <Download className="w-3.5 h-3.5" />导出自定义
          </button>
          <label className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] rounded-lg border border-slate-700 text-slate-300 hover:border-amber-600/50 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />导入
            <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
          </label>
        </div>
      </div>

      {/* Tab 切换 */}
      <div className="flex gap-1 border-b border-slate-800">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-2 text-[13px] border-b-2 -mb-px cursor-pointer transition-colors ${
              tab === t.key ? 'border-amber-500 text-amber-300' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {lastError && (
        <div className="text-[12px] text-red-300 bg-red-950/30 border border-red-900/40 rounded-lg p-2 flex items-start gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />{lastError}
        </div>
      )}

      {tab === 'browser' && <BrowserTab custom={passages} onEdit={startEdit} onDelete={remove} />}
      {tab === 'editor' && (
        <EditorTab
          editing={editing}
          onClearEdit={() => setEditing(null)}
          onSave={(p) => { const id = upsert(p); if (id) setEditing(null); }}
          custom={passages}
          onEdit={startEdit}
          onDelete={remove}
          makeId={makeId}
        />
      )}
      {tab === 'ledger' && <LedgerTab />}
    </div>
  );
}

// ─── Tab 2：自定义条文编辑器（含实时预演）──────────────────────────────────────
// 见下方 EditorTab 定义（拆分以控制单函数体积）

interface EditorTabProps {
  editing: FengshuiPassage | null;
  onClearEdit: () => void;
  onSave: (p: FengshuiPassage) => void;
  custom: FengshuiPassage[];
  onEdit: (p: FengshuiPassage) => void;
  onDelete: (id: string) => void;
  makeId: () => string;
}

function EditorTab(props: EditorTabProps) {
  return <EditorTabImpl {...props} />;
}

// 实现放在独立文件段落末尾，避免主组件过长
function EditorTabImpl({ editing, onClearEdit, onSave, custom, onEdit, onDelete, makeId }: EditorTabProps) {
  const blank = useCallback((): FengshuiPassage => ({
    id: makeId(),
    text: '',
    source: '自定义',
    sourceVerification: 'modern_composition',
    keywords: [],
  }), [makeId]);

  const [draft, setDraft] = useState<FengshuiPassage>(editing ?? blank());
  const [hasRule, setHasRule] = useState<boolean>(!!(editing?.rule));
  const [showGuide, setShowGuide] = useState(false);

  // 从模板一键填充（板块6 示例模板库）
  const applyTemplate = (key: string) => {
    const tpl = PASSAGE_TEMPLATES.find(t => t.key === key);
    if (!tpl) return;
    const filled = tpl.make(makeId());
    setDraft(filled);
    setHasRule(!!filled.rule);
  };

  // editing 变化时同步表单
  React.useEffect(() => {
    if (editing) { setDraft(editing); setHasRule(!!editing.rule); }
  }, [editing]);

  const setField = <K extends keyof FengshuiPassage>(k: K, v: FengshuiPassage[K]) =>
    setDraft(d => ({ ...d, [k]: v }));

  const rule: PassageRule = draft.rule ?? {
    dimension: 'overall',
    condition: { type: 'always' },
    effect: { scoreDelta: 0, confidence: 0.5, aspect: '' },
    applicableTo: ['yin'],
  };
  const setRule = (patch: Partial<PassageRule>) =>
    setDraft(d => ({ ...d, rule: { ...rule, ...patch } }));
  const setCondition = (c: PassageCondition) => setRule({ condition: c });
  const setEffect = (patch: Partial<PassageRule['effect']>) => setRule({ effect: { ...rule.effect, ...patch } });

  // ── 实时预演 ──
  const [ctxType, setCtxType] = useState<'yin' | 'yang'>('yin');
  const [ctxFeatures, setCtxFeatures] = useState('');
  const [ctxDirection, setCtxDirection] = useState('');
  const [ctxDragon, setCtxDragon] = useState(60);

  const previewCtx: PassageRuleContext = useMemo(() => ({
    type: ctxType,
    scores: { dragon: ctxDragon, sand: 60, water: 60, xue: 60, facing: 60 },
    terrainFeatures: ctxFeatures.split(/[，,\s]+/).filter(Boolean),
    sittingMountain: ctxDirection || undefined,
    facingDirection: ctxDirection || undefined,
  }), [ctxType, ctxDragon, ctxFeatures, ctxDirection]);

  const previewMatched = useMemo(() => {
    if (!hasRule) return null;
    try { return evaluateCondition(rule.condition, previewCtx); }
    catch { return null; }
  }, [hasRule, rule.condition, previewCtx]);

  const save = () => {
    const out: FengshuiPassage = { ...draft };
    if (hasRule) out.rule = rule;
    else delete out.rule;
    onSave(out);
  };

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {/* 左：表单 */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-[13px] font-semibold text-slate-300">{editing ? '编辑条文' : '新增条文'}</h4>
          <div className="flex items-center gap-2">
            {!editing && (
              <select
                value=""
                onChange={e => { applyTemplate(e.target.value); e.target.value = ''; }}
                className="px-2 py-1 text-[11px] bg-slate-900/60 border border-amber-700/50 rounded-lg text-amber-300 cursor-pointer"
                title="选择一种条件类型，一键填充完整示例条文"
              >
                <option value="">＋ 从模板开始…</option>
                {PASSAGE_TEMPLATES.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
            )}
            <button
              onClick={() => setShowGuide(g => !g)}
              className="flex items-center gap-1 text-[11px] text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />编写指南{showGuide ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            {editing && <button onClick={() => { onClearEdit(); setDraft(blank()); setHasRule(false); }} className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer">＋ 改为新增</button>}
          </div>
        </div>

        {showGuide && (
          <div className="border border-amber-800/40 rounded-lg p-3 bg-amber-950/10 text-[11px] text-slate-300 leading-relaxed flex flex-col gap-2">
            <div>
              <span className="text-amber-300 font-semibold">条文结构：</span>
              一条 FengshuiPassage 由「证据正文」（text/source/验证等级/关键词）与可选的「可执行规则」（PassageRule）组成。
              规则 = 维度 dimension + 触发条件 condition + 效果 effect（scoreDelta×confidence×来源系数 → 该维度加减分）。
            </div>
            <div>
              <span className="text-amber-300 font-semibold">六种条件：</span>
              always（恒真准则）、keyword_present（关键词 OR 命中）、score_range（维度分区间）、
              feature_match（特征 token 全命中 AND）、direction_match（坐山/朝向命中）、negation（子条件取反）。
            </div>
            <div className="text-slate-400">
              <span className="text-amber-300 font-semibold">范例：</span>
              ① <span className="text-slate-200">水聚天心（feature_match: water_gathering → 水法 +6）</span>；
              ② <span className="text-slate-200">反弓破财（keyword_present: 反弓 → 水法 −6）</span>；
              ③ <span className="text-slate-200">龙真穴的（score_range: dragon≥70 → 龙脉 +5）</span>。
              可直接用上方「从模板开始」一键载入这些范例后修改。
            </div>
          </div>
        )}

        <Field label="原文 text" hint={FIELD_HINTS.text}>
          <textarea value={draft.text} onChange={e => setField('text', e.target.value)} rows={2} className={inputCls} placeholder="如：藏风聚气，得水为上。" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="来源 source" hint={FIELD_HINTS.source}><input value={draft.source} onChange={e => setField('source', e.target.value)} className={inputCls} placeholder="如 葬经 / 自定义" /></Field>
          <Field label="章节 chapter"><input value={draft.chapter ?? ''} onChange={e => setField('chapter', e.target.value)} className={inputCls} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="验证等级">
            <select value={draft.sourceVerification} onChange={e => setField('sourceVerification', e.target.value as FengshuiPassage['sourceVerification'])} className={inputCls}>
              {Object.entries(VERIFICATION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="流派 school"><input value={draft.school ?? ''} onChange={e => setField('school', e.target.value)} className={inputCls} /></Field>
        </div>
        <Field label="关键词（逗号分隔）" hint={FIELD_HINTS.keywords}>
          <input value={(draft.keywords ?? []).join(',')} onChange={e => setField('keywords', e.target.value.split(/[，,]/).map(s => s.trim()).filter(Boolean))} className={inputCls} placeholder="如 藏风,聚气,得水" />
        </Field>

        <label className="flex items-center gap-2 text-[13px] text-slate-300 mt-1 cursor-pointer">
          <input type="checkbox" checked={hasRule} onChange={e => setHasRule(e.target.checked)} />
          附加可执行规则（PassageRule）
        </label>

        {hasRule && (
          <div className="border border-slate-700/60 rounded-lg p-3 flex flex-col gap-2.5 bg-slate-900/30">
            <div className="grid grid-cols-2 gap-2">
              <Field label="维度 dimension" hint={DIMENSION_HINTS[rule.dimension]}>
                <select value={rule.dimension} onChange={e => setRule({ dimension: e.target.value as PassageRule['dimension'] })} className={inputCls}>
                  {Object.entries(DIMENSION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
              <Field label="适用场景">
                <div className="flex gap-3 text-[12px] text-slate-300 pt-1.5">
                  {(['yin', 'yang'] as const).map(s => (
                    <label key={s} className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={rule.applicableTo.includes(s)}
                        onChange={e => setRule({ applicableTo: e.target.checked ? [...new Set([...rule.applicableTo, s])] : rule.applicableTo.filter(x => x !== s) })} />
                      {s === 'yin' ? '阴宅' : '阳宅'}
                    </label>
                  ))}
                </div>
              </Field>
            </div>

            <ConditionEditor condition={rule.condition} onChange={setCondition} />

            <div className="grid grid-cols-3 gap-2">
              <Field label={`scoreDelta（±${MAX_SINGLE_DELTA}）`} hint={FIELD_HINTS.scoreDelta}>
                <input type="number" value={rule.effect.scoreDelta} min={-MAX_SINGLE_DELTA} max={MAX_SINGLE_DELTA}
                  onChange={e => setEffect({ scoreDelta: Number(e.target.value) })} className={inputCls} />
              </Field>
              <Field label="confidence 0-1" hint={FIELD_HINTS.confidence}>
                <input type="number" step={0.1} min={0} max={1} value={rule.effect.confidence}
                  onChange={e => setEffect({ confidence: Number(e.target.value) })} className={inputCls} />
              </Field>
              <Field label="aspect 领域">
                <input value={rule.effect.aspect} onChange={e => setEffect({ aspect: e.target.value })} className={inputCls} />
              </Field>
            </div>
            <Field label="建议 recommendation（可选）">
              <input value={rule.effect.recommendation ?? ''} onChange={e => setEffect({ recommendation: e.target.value })} className={inputCls} />
            </Field>
          </div>
        )}

        <button onClick={save} className="mt-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600/80 hover:bg-amber-600 text-white text-[13px] font-semibold cursor-pointer">
          <Plus className="w-4 h-4" />{editing ? '保存修改' : '新增条文'}
        </button>
      </div>

      {/* 右：实时预演 + 自定义列表 */}
      <div className="flex flex-col gap-3">
        <div className="border border-emerald-800/40 rounded-lg p-3 bg-emerald-950/10">
          <h4 className="text-[13px] font-semibold text-emerald-300 flex items-center gap-1.5 mb-2"><FlaskConical className="w-3.5 h-3.5" />实时预演</h4>
          <div className="grid grid-cols-2 gap-2">
            <Field label="场景">
              <select value={ctxType} onChange={e => setCtxType(e.target.value as 'yin' | 'yang')} className={inputCls}>
                <option value="yin">阴宅</option><option value="yang">阳宅</option>
              </select>
            </Field>
            <Field label="坐山/朝向">
              <select value={ctxDirection} onChange={e => setCtxDirection(e.target.value)} className={inputCls}>
                <option value="">（不指定）</option>
                {TWENTY_FOUR_MOUNTAINS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
          </div>
          <Field label="terrainFeatures（逗号分隔特征 token）">
            <input value={ctxFeatures} onChange={e => setCtxFeatures(e.target.value)} placeholder="如 flat_terrain, water_gathering" className={inputCls} />
          </Field>
          <Field label={`龙脉分 dragon = ${ctxDragon}`}>
            <input type="range" min={0} max={100} value={ctxDragon} onChange={e => setCtxDragon(Number(e.target.value))} className="w-full accent-emerald-500" />
          </Field>
          <div className="mt-2 text-[13px]">
            {!hasRule ? (
              <span className="text-slate-500">未附加规则，无可预演条件</span>
            ) : previewMatched === null ? (
              <span className="text-amber-400">条件求值异常</span>
            ) : previewMatched ? (
              <span className="text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" />条件命中 → 预计 {rule.dimension} {rule.effect.scoreDelta >= 0 ? '+' : ''}{(rule.effect.scoreDelta * Math.min(1, rule.effect.confidence * verificationMult(draft.sourceVerification))).toFixed(1)} 分（已乘置信）</span>
            ) : (
              <div className="flex flex-col gap-1.5">
                <span className="text-slate-400">当前上下文条件不命中</span>
                <div className="rounded-md bg-slate-900/50 border border-slate-700/50 p-2 flex flex-col gap-0.5">
                  <span className="text-[11px] text-amber-300/80 mb-0.5">为什么没触发：</span>
                  {diagnoseCondition(rule.condition, previewCtx).map((line, i) => (
                    <span key={i} className={`text-[11px] font-mono whitespace-pre-wrap ${line.includes('✓') ? 'text-emerald-400/80' : line.includes('✗') ? 'text-rose-400/80' : 'text-slate-400'}`}>{line}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div>
          <h4 className="text-[13px] font-semibold text-slate-300 mb-1.5">自定义条文（{custom.length}）</h4>
          <div className="flex flex-col gap-2 max-h-[380px] overflow-auto pr-1">
            {custom.map(p => <PassageCard key={p.id} p={p} isCustom onEdit={onEdit} onDelete={onDelete} />)}
            {custom.length === 0 && <div className="text-center text-slate-500 text-sm py-6">暂无自定义条文</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

const VERIFICATION_MULT: Record<string, number> = {
  verified_original: 1.0, paraphrased: 0.8, inferred: 0.6, modern_composition: 0.4,
};
function verificationMult(v: string): number { return VERIFICATION_MULT[v] ?? 0.5; }

const inputCls = 'w-full px-2 py-1.5 text-[13px] bg-slate-900/60 border border-slate-700 rounded-lg text-slate-200';

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1 text-[11px] text-slate-400">
      <span className="flex items-center gap-1">
        {label}
        {hint && (
          <span title={hint} className="cursor-help text-slate-500 hover:text-amber-400" aria-label={hint}>
            <HelpCircle className="w-3 h-3" />
          </span>
        )}
      </span>
      {children}
    </label>
  );
}

// ─── 条件未触发诊断（板块6：预演"为什么没触发"逐项判定）──────────────────────
// 复刻 passage_rule_engine 各子求值器语义，返回人类可读的判定说明。
// 注意：面板预演直调 evaluateCondition，未做 expandFeatureContext 扩展，
// 故 feature_match/keyword_present 仅按上下文里显式填入的 token 判定。
function diagnoseCondition(condition: PassageCondition, ctx: PassageRuleContext): string[] {
  switch (condition.type) {
    case 'always':
      return ['无条件类型，任何场景恒命中。'];
    case 'keyword_present': {
      const pool = [...(ctx.terrainFeatures || []), ...(ctx.yangFeatures || []), ...(ctx.schools || [])];
      return condition.keywords.map(kw => {
        const hit = pool.some(f => f.includes(kw) || kw.includes(f));
        return `关键词「${kw}」：${hit ? '在上下文特征中找到 ✓' : '未在上下文特征中出现 ✗'}`;
      }).concat(condition.keywords.length === 0 ? ['未配置任何关键词，恒不命中。'] : []);
    }
    case 'score_range': {
      if (!ctx.scores) return ['上下文缺少 scores，恒不命中。'];
      const score = ctx.scores[condition.dimension as keyof typeof ctx.scores];
      if (score === undefined) return [`维度「${condition.dimension}」在上下文中无分值，恒不命中。`];
      const out: string[] = [`维度「${condition.dimension}」当前分 = ${score}`];
      if (condition.min !== undefined) out.push(`要求 ≥ ${condition.min}：${score >= condition.min ? '满足 ✓' : '不满足 ✗'}`);
      if (condition.max !== undefined) out.push(`要求 ≤ ${condition.max}：${score <= condition.max ? '满足 ✓' : '不满足 ✗'}`);
      if (condition.min === undefined && condition.max === undefined) out.push('未设 min/max，仅要求维度存在。');
      return out;
    }
    case 'feature_match': {
      const pool = [...(ctx.terrainFeatures || []), ...(ctx.yangFeatures || [])];
      if (condition.features.length === 0) return ['未配置任何特征 token，恒命中（every 空集为真）。'];
      return condition.features.map(f => {
        const hit = pool.some(af => af === f || af.includes(f));
        const name = TOKEN_LABELS[f] ? `${f}（${TOKEN_LABELS[f]}）` : f;
        return `特征「${name}」：${hit ? '命中 ✓' : '未在预演特征中提供 ✗（需全部命中）'}`;
      });
    }
    case 'direction_match': {
      const cur = [ctx.sittingMountain, ctx.facingDirection, ctx.sitting, ctx.facing].filter(Boolean) as string[];
      if (cur.length === 0) return ['预演未指定坐山/朝向，恒不命中。'];
      return [`当前坐山/朝向：${cur.join('、')}`, ...condition.directions.map(d =>
        `要求包含「${d}」：${cur.includes(d) ? '满足 ✓' : '不满足 ✗'}`)];
    }
    case 'negation': {
      const inner = evaluateCondition(condition.condition, ctx);
      return [`取反：内层条件当前${inner ? '命中' : '不命中'}，故本条${inner ? '不命中 ✗' : '命中 ✓'}`,
        ...diagnoseCondition(condition.condition, ctx).map(s => '  ↳ ' + s)];
    }
    default:
      return ['未知条件类型。'];
  }
}

// ─── 条件编辑器（六种 PassageCondition 变体）─────────────────────────────────

function ConditionEditor({ condition, onChange }: { condition: PassageCondition; onChange: (c: PassageCondition) => void }) {
  const [tokenQuery, setTokenQuery] = useState('');
  const changeType = (type: PassageCondition['type']) => {
    switch (type) {
      case 'always': onChange({ type: 'always' }); break;
      case 'keyword_present': onChange({ type: 'keyword_present', keywords: [] }); break;
      case 'score_range': onChange({ type: 'score_range', dimension: 'dragon' }); break;
      case 'feature_match': onChange({ type: 'feature_match', features: [] }); break;
      case 'direction_match': onChange({ type: 'direction_match', directions: [] }); break;
      case 'negation': onChange({ type: 'negation', condition: { type: 'always' } }); break;
    }
  };

  return (
    <div className="border border-slate-700/40 rounded-lg p-2.5 flex flex-col gap-2">
      <Field label="触发条件 condition" hint={FIELD_HINTS.condition}>
        <select value={condition.type} onChange={e => changeType(e.target.value as PassageCondition['type'])} className={inputCls}>
          {CONDITION_TYPES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </Field>

      {condition.type === 'keyword_present' && (
        <Field label="关键词（逗号分隔）" hint={FIELD_HINTS.keywordPresent}>
          <input value={condition.keywords.join(',')} onChange={e => onChange({ type: 'keyword_present', keywords: e.target.value.split(/[，,]/).map(s => s.trim()).filter(Boolean) })} className={inputCls} placeholder="如 反弓,水冲" />
        </Field>
      )}

      {condition.type === 'score_range' && (
        <div className="grid grid-cols-3 gap-2">
          <Field label="维度">
            <select value={condition.dimension} onChange={e => onChange({ ...condition, dimension: e.target.value })} className={inputCls}>
              {['dragon', 'sand', 'water', 'xue', 'facing'].map(d => <option key={d} value={d}>{DIMENSION_LABELS[d]}</option>)}
            </select>
          </Field>
          <Field label="min"><input type="number" value={condition.min ?? ''} onChange={e => onChange({ ...condition, min: e.target.value === '' ? undefined : Number(e.target.value) })} className={inputCls} /></Field>
          <Field label="max"><input type="number" value={condition.max ?? ''} onChange={e => onChange({ ...condition, max: e.target.value === '' ? undefined : Number(e.target.value) })} className={inputCls} /></Field>
        </div>
      )}

      {condition.type === 'feature_match' && (
        <div className="flex flex-col gap-2">
          <Field label="特征 token（须在校验词表内，需全部命中）" hint={FIELD_HINTS.featureMatch}>
            <input value={condition.features.join(',')} onChange={e => onChange({ type: 'feature_match', features: e.target.value.split(/[，,]/).map(s => s.trim()).filter(Boolean) })} className={inputCls} list="known-tokens" placeholder="如 water_gathering" />
          </Field>
          {/* 可搜索术语下拉：显示中文名，点选追加到 features */}
          <div className="rounded-lg border border-slate-700/40 bg-slate-900/40 p-2 flex flex-col gap-1.5">
            <input
              value={tokenQuery}
              onChange={e => setTokenQuery(e.target.value)}
              placeholder="🔍 搜索术语名 / token 后点选插入…"
              className="w-full px-2 py-1 text-[11px] bg-slate-900/60 border border-slate-700 rounded text-slate-200"
            />
            <div className="flex flex-wrap gap-1 max-h-[120px] overflow-auto">
              {TOKEN_OPTIONS
                .filter(o => {
                  const q = tokenQuery.trim().toLowerCase();
                  if (!q) return true;
                  return o.value.toLowerCase().includes(q) || o.label.toLowerCase().includes(q);
                })
                .slice(0, 40)
                .map(o => {
                  const selected = condition.features.includes(o.value);
                  return (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => onChange({
                        type: 'feature_match',
                        features: selected
                          ? condition.features.filter(f => f !== o.value)
                          : [...condition.features, o.value],
                      })}
                      title={o.value}
                      className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-emerald-700/50 border-emerald-500/50 text-emerald-200'
                          : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {o.label}
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {condition.type === 'direction_match' && (
        <Field label="朝向/坐山（逗号分隔二十四山名）">
          <input value={condition.directions.join(',')} onChange={e => onChange({ type: 'direction_match', directions: e.target.value.split(/[，,]/).map(s => s.trim()).filter(Boolean) })} className={inputCls} />
        </Field>
      )}

      {condition.type === 'negation' && (
        <div className="pl-3 border-l-2 border-slate-700">
          <div className="text-[10px] text-slate-500 mb-1">取反的子条件：</div>
          <ConditionEditor condition={condition.condition} onChange={c => onChange({ type: 'negation', condition: c })} />
        </div>
      )}

      <datalist id="known-tokens">
        {KNOWN_TOKENS.map(t => <option key={t} value={t} />)}
      </datalist>
    </div>
  );
}
