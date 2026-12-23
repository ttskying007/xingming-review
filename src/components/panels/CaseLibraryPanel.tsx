/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 命例库管理面板 — 增删改查、安星码、导入导出
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  BookUser, Plus, Trash2, Edit3, Search, Download, Upload,
  Copy, Check, Star, X, FileJson, Tag, Scale,
} from "lucide-react";
import type { BirthCase } from "../../engine/case_library.ts";
import {
  loadCaseLibrary, addCase, updateCase, deleteCase,
  searchCases, exportCases, importCases,
  generateStarCode, parseStarCode, importFromStarCode,
  exportCaseAsText, getAllTags, ensureSeedCases,
  syncCaseLibrary, getCaseSyncState, subscribeCaseSync, getLastCaseSyncAt,
  type CaseSyncState,
} from "../../engine/case_library.ts";
import { RichTextEditor, RichTextRenderer, htmlToPlainText } from "../ui/RichTextEditor.tsx";
import CaseComparisonView from "./case/CaseComparisonView.tsx";
import { Button } from "../ui/button.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select.tsx";
import { localDateOnly } from '../../utils/local_time';   // B5100：本地日期（toISOString 是 UTC）

const HOUR_DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

// ============ 子组件：来源如实标注（P2） ============
// constructed=按断语月令构造的示范命例（出生日时占位）；original=原书真实命例
function ProvenanceBadge({ c }: { c: BirthCase }) {
  if (c.provenance === "original") {
    return (
      <span
        className="text-[11px] px-1.5 py-0.5 rounded-full border border-emerald-800/60 bg-emerald-950/30 text-emerald-300 shrink-0"
        title="原书真实命例：出生日时与原文一致"
      >
        原书命例
      </span>
    );
  }
  if (c.provenance === "constructed") {
    return (
      <span
        className="text-[11px] px-1.5 py-0.5 rounded-full border border-amber-800/60 bg-amber-950/30 text-amber-300 shrink-0"
        title="构造示范：出生日时按断语月令统一占位（非原书真实命例），用于验证断语条件与命局对应关系"
      >
        构造示范
      </span>
    );
  }
  return null;
}

// ============ 子组件：命例表单 ============

interface CaseFormProps {
  initial?: BirthCase;
  onSubmit: (data: Omit<BirthCase, "id" | "createdAt" | "updatedAt">) => void;
  onCancel: () => void;
  submitLabel: string;
}

function CaseForm({ initial, onSubmit, onCancel, submitLabel }: CaseFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [gender, setGender] = useState<"male" | "female">(initial?.gender ?? "male");
  const [birthYear, setBirthYear] = useState(initial?.birthYear ?? 1990);
  const [birthMonth, setBirthMonth] = useState(initial?.birthMonth ?? 1);
  const [birthDay, setBirthDay] = useState(initial?.birthDay ?? 1);
  const [birthHour, setBirthHour] = useState(initial?.birthHour ?? 0);
  const [locationName, setLocationName] = useState(initial?.locationName ?? "");
  // D2 富文本备注：优先 notesHtml，旧纯文本数据直接作 HTML（无标签即安全纯文本）
  const [notesHtml, setNotesHtml] = useState(initial?.notesHtml ?? initial?.notes ?? "");
  const [tagsStr, setTagsStr] = useState(initial?.tags?.join(",") ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const plain = htmlToPlainText(notesHtml).trim();
    onSubmit({
      name: name.trim(),
      gender,
      birthYear,
      birthMonth,
      birthDay,
      birthHour,
      locationName: locationName.trim() || undefined,
      notes: plain || undefined,
      notesHtml: notesHtml.trim() ? notesHtml.trim() : undefined,
      tags: tagsStr.split(",").map((t) => t.trim()).filter(Boolean),
    });
  };

  const inputCls = "w-full bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500";
  const labelCls = "block text-[10px] text-slate-500 font-sans font-medium mb-0.5";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
      <div>
        <label className={labelCls}>命例名称 *</label>
        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="如：张三" required />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={labelCls}>性别</label>
          <Select value={gender} onValueChange={(v) => setGender(v as "male" | "female")}>
            <SelectTrigger size="sm" className="w-full rounded-lg bg-[#030612] border-slate-800 text-slate-200 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="male">男</SelectItem>
              <SelectItem value="female">女</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className={labelCls}>出生年</label>
          <input type="number" className={inputCls} value={birthYear} onChange={(e) => setBirthYear(Number(e.target.value))} min={1900} max={2100} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className={labelCls}>月</label>
          <input type="number" className={inputCls} value={birthMonth} onChange={(e) => setBirthMonth(Number(e.target.value))} min={1} max={12} />
        </div>
        <div>
          <label className={labelCls}>日</label>
          <input type="number" className={inputCls} value={birthDay} onChange={(e) => setBirthDay(Number(e.target.value))} min={1} max={31} />
        </div>
        <div>
          <label className={labelCls}>时辰</label>
          <Select value={String(birthHour)} onValueChange={(v) => setBirthHour(Number(v))}>
            <SelectTrigger size="sm" className="w-full rounded-lg bg-[#030612] border-slate-800 text-slate-200 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HOUR_DIZHI.map((z, i) => <SelectItem key={i} value={String(i)}>{z}时 ({i})</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <label className={labelCls}>出生地</label>
        <input className={inputCls} value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder="如：北京" />
      </div>
      <div>
        <label className={labelCls}>标签（逗号分隔）</label>
        <input className={inputCls} value={tagsStr} onChange={(e) => setTagsStr(e.target.value)} placeholder="如：名人,客户" />
      </div>
      <div>
        <label className={labelCls}>备注（支持富文本：加粗/标题/列表/图片）</label>
        <RichTextEditor
          value={notesHtml}
          onChange={setNotesHtml}
          placeholder="记录命主背景、断语依据、引用资料…"
          minHeight={120}
        />
      </div>
      <div className="flex gap-2 mt-1">
        <Button type="submit" variant="outline" className="flex-1 h-auto bg-indigo-600 hover:bg-indigo-500 hover:text-white text-white text-xs font-semibold py-1.5 rounded transition-colors border-transparent">{submitLabel}</Button>
        <Button type="button" onClick={onCancel} variant="outline" className="flex-1 h-auto bg-slate-800 hover:bg-slate-700 hover:text-slate-300 text-slate-300 text-xs font-semibold py-1.5 rounded transition-colors border-transparent">取消</Button>
      </div>
    </form>
  );
}

// ============ 主面板 ============

export default function CaseLibraryPanel() {
  const [cases, setCases] = useState<BirthCase[]>([]);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingCase, setEditingCase] = useState<BirthCase | null>(null);
  const [starCodeInput, setStarCodeInput] = useState("");
  const [starCodeName, setStarCodeName] = useState("");
  const [showStarCodeImport, setShowStarCodeImport] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  // P2 系统批算比对：当前展开比对的命例（null=收起）
  const [comparingCase, setComparingCase] = useState<BirthCase | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [syncState, setSyncState] = useState<CaseSyncState>(getCaseSyncState());
  const [lastSyncAt, setLastSyncAt] = useState(getLastCaseSyncAt());

  const refresh = useCallback(() => {
    const lib = loadCaseLibrary();
    setCases(lib.cases);
  }, []);

  // C3 内置示范案例：仅首次启动写入（source=book），随后刷新列表
  useEffect(() => {
    ensureSeedCases();
    refresh();
  }, [refresh]);

  // C2 双轨同步：启动拉取合并；订阅状态用于状态条与空态（无登录态内部降级 offline）
  useEffect(() => {
    const unsub = subscribeCaseSync((s) => {
      setSyncState(s);
      setLastSyncAt(getLastCaseSyncAt());
      if (s === "synced") refresh();
    });
    void syncCaseLibrary();
    return unsub;
  }, [refresh]);

  // 同步状态条文案/配色
  const syncMeta: Record<CaseSyncState, { label: string; cls: string }> = {
    idle: { label: "未同步", cls: "text-slate-500 border-slate-800" },
    syncing: { label: "同步中…", cls: "text-amber-300 border-amber-900/50 bg-amber-950/20" },
    synced: { label: "已同步", cls: "text-emerald-300 border-emerald-900/50 bg-emerald-950/20" },
    offline: { label: "离线模式", cls: "text-slate-500 border-slate-800" },
    error: { label: "同步失败·本地", cls: "text-red-300 border-red-900/50 bg-red-950/20" },
  };

  const flash = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  // 搜索过滤
  const filtered = query.trim()
    ? searchCases(query)
    : selectedTag
      ? cases.filter((c) => c.tags?.includes(selectedTag))
      : cases;

  const allTags = getAllTags();

  // CRUD
  const handleAdd = (data: Omit<BirthCase, "id" | "createdAt" | "updatedAt">) => {
    addCase(data);
    refresh();
    setShowForm(false);
    flash("success", `命例「${data.name}」已添加`);
  };

  const handleUpdate = (data: Omit<BirthCase, "id" | "createdAt" | "updatedAt">) => {
    if (!editingCase) return;
    updateCase(editingCase.id, data);
    refresh();
    setEditingCase(null);
    flash("success", `命例「${data.name}」已更新`);
  };

  const handleDelete = (c: BirthCase) => {
    if (!confirm(`确定删除命例「${c.name}」？`)) return;
    deleteCase(c.id);
    refresh();
    flash("success", `已删除「${c.name}」`);
  };

  // 安星码复制
  const handleCopyStarCode = async (c: BirthCase) => {
    const code = c.starCode ?? generateStarCode(c);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(c.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      flash("error", "复制失败");
    }
  };

  // 导出 JSON
  const handleExportJson = () => {
    const json = exportCases(filtered);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `命例库_${localDateOnly()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash("success", `已导出 ${filtered.length} 个命例`);
  };

  // 导出单个文本
  const handleExportText = (c: BirthCase) => {
    const text = exportCaseAsText(c);
    navigator.clipboard.writeText(text).then(
      () => flash("success", `已复制「${c.name}」文本到剪贴板`),
      () => flash("error", "复制失败")
    );
  };

  // 导入 JSON
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const result = importCases(ev.target?.result as string);
        refresh();
        flash("success", `成功导入 ${result.cases.length} 个命例${result.skipped ? `，跳过 ${result.skipped} 个` : ""}`);
      } catch (err: any) {
        flash("error", err.message || "导入失败");
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // 安星码导入
  const handleStarCodeImport = () => {
    if (!starCodeInput.trim() || !starCodeName.trim()) {
      flash("error", "请填写安星码和名称");
      return;
    }
    try {
      importFromStarCode(starCodeInput.trim(), starCodeName.trim());
      refresh();
      setStarCodeInput("");
      setStarCodeName("");
      setShowStarCodeImport(false);
      flash("success", "安星码命例已导入");
    } catch (err: any) {
      flash("error", err.message || "安星码解析失败");
    }
  };

  return (
    <div className="glass-card glow-border rounded-xl p-5 shadow-2xl flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold tracking-wide text-slate-300 flex items-center gap-2 font-serif">
          <BookUser className="w-4 h-4 text-amber-400" />
          命例库管理
          <span className="text-[10px] text-slate-500 font-mono ml-1">本地 {cases.length} 条</span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full border font-mono ${syncMeta[syncState].cls}`}
            title={lastSyncAt ? `上次同步：${new Date(lastSyncAt).toLocaleString()}` : "尚未完成首次同步"}
          >
            {syncMeta[syncState].label}
          </span>
        </h3>
        <div className="flex gap-1.5">
          <Button onClick={() => { setShowForm(true); setEditingCase(null); }} variant="outline" className="flex items-center gap-1 px-2.5 py-1 h-auto rounded-lg border-indigo-500/30 bg-indigo-950/20 text-indigo-300 hover:bg-indigo-950/30 hover:border-indigo-500/30 hover:text-indigo-300 transition-colors text-[10px]">
            <Plus className="w-3 h-3" /> 新建
          </Button>
          <Button onClick={() => setShowStarCodeImport((v) => !v)} variant="outline" className="flex items-center gap-1 px-2.5 py-1 h-auto rounded-lg border-amber-500/30 bg-amber-950/20 text-amber-300 hover:bg-amber-950/30 hover:border-amber-500/30 hover:text-amber-300 transition-colors text-[10px]">
            <Star className="w-3 h-3" /> 安星码
          </Button>
          <Button onClick={handleExportJson} disabled={!cases.length} variant="outline" className="flex items-center gap-1 px-2.5 py-1 h-auto rounded-lg border-emerald-500/30 bg-emerald-950/20 text-emerald-300 hover:bg-emerald-950/30 hover:border-emerald-500/30 hover:text-emerald-300 transition-colors text-[10px] disabled:opacity-40">
            <Download className="w-3 h-3" /> 导出
          </Button>
          <Button onClick={() => fileInputRef.current?.click()} variant="outline" className="flex items-center gap-1 px-2.5 py-1 h-auto rounded-lg border-sky-500/30 bg-sky-950/20 text-sky-300 hover:bg-sky-950/30 hover:border-sky-500/30 hover:text-sky-300 transition-colors text-[10px]">
            <Upload className="w-3 h-3" /> 导入
          </Button>
          <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleImportFile} />
        </div>
      </div>

      {/* Message */}
      {message && (
        <div className={`text-xs rounded-lg px-3 py-2 ${message.type === "success" ? "bg-emerald-950/40 border border-emerald-800 text-emerald-300" : "bg-red-950/40 border border-red-900 text-red-300"}`}>
          {message.text}
        </div>
      )}

      {/* Star Code Import */}
      {showStarCodeImport && (
        <div className="bg-[#0a0a1f] border border-amber-900/40 rounded-lg p-3 flex flex-col gap-2">
          <span className="text-xs font-bold text-amber-300">通过安星码导入命例</span>
          <p className="text-[10px] text-slate-500">安星码格式：年份后2位 + 月天干 + 2位日 + 时辰地支 + 性别(M/F)，如 <code className="text-amber-400">90甲15午M</code></p>
          <div className="flex gap-2">
            <input className="flex-1 bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500" placeholder="安星码" value={starCodeInput} onChange={(e) => setStarCodeInput(e.target.value)} />
            <input className="flex-1 bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500" placeholder="命例名称" value={starCodeName} onChange={(e) => setStarCodeName(e.target.value)} />
            <Button onClick={handleStarCodeImport} variant="outline" className="bg-amber-600 hover:bg-amber-500 hover:text-white text-white text-xs font-semibold px-3 py-1.5 h-auto rounded transition-colors border-transparent">导入</Button>
          </div>
        </div>
      )}

      {/* Search & Tag Filter */}
      <div className="flex gap-2 items-center">
        <div className="flex-1 relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600" />
          <input
            className="w-full bg-[#030612] border border-slate-800 rounded pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
            placeholder="搜索名称、标签、安星码..."
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedTag(null); }}
          />
        </div>
      </div>

      {/* Tags */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          <Button
            onClick={() => setSelectedTag(null)}
            variant="outline"
            className={`text-[10px] px-2 py-0.5 h-auto rounded-full border transition-colors ${!selectedTag ? "border-amber-500/50 bg-amber-950/30 text-amber-300 hover:bg-amber-950/30 hover:border-amber-500/50 hover:text-amber-300" : "border-slate-800 text-slate-500 hover:text-slate-300 hover:border-slate-700 hover:bg-transparent"}`}
          >
            全部
          </Button>
          {allTags.map((tag) => (
            <Button
              key={tag}
              onClick={() => { setSelectedTag(tag); setQuery(""); }}
              variant="outline"
              className={`text-[10px] px-2 py-0.5 h-auto rounded-full border transition-colors flex items-center gap-0.5 ${selectedTag === tag ? "border-amber-500/50 bg-amber-950/30 text-amber-300 hover:bg-amber-950/30 hover:border-amber-500/50 hover:text-amber-300" : "border-slate-800 text-slate-500 hover:text-slate-300 hover:border-slate-700 hover:bg-transparent"}`}
            >
              <Tag className="w-2.5 h-2.5" />{tag}
            </Button>
          ))}
        </div>
      )}

      {/* New / Edit Form */}
      {(showForm || editingCase) && (
        <div className="bg-[#0a0a1f] border border-slate-800 rounded-lg p-3">
          <h4 className="text-xs font-bold text-slate-300 mb-2">{editingCase ? "编辑命例" : "新建命例"}</h4>
          <CaseForm
            initial={editingCase ?? undefined}
            onSubmit={editingCase ? handleUpdate : handleAdd}
            onCancel={() => { setShowForm(false); setEditingCase(null); }}
            submitLabel={editingCase ? "保存修改" : "添加"}
          />
        </div>
      )}

      {/* P2 系统批算 vs 原书批语 比对视图 */}
      {comparingCase && (
        <CaseComparisonView caseData={comparingCase} onClose={() => setComparingCase(null)} />
      )}

      {/* Case List */}
      <div className="flex flex-col gap-2 max-h-[480px] overflow-y-auto pr-1 custom-scrollbar">
        {filtered.length === 0 && (
          <div className="text-center text-xs text-slate-600 py-8">
            {cases.length === 0
              ? (syncState === "syncing" ? "正在从云端同步命例…" : "命例库为空，点击「新建」添加第一个命例")
              : "无匹配结果"}
          </div>
        )}
        {filtered.map((c) => (
          <div key={c.id} className="bg-[#04060f] border border-slate-900 hover:border-slate-800 rounded-lg p-3 transition-all flex flex-col gap-1.5">
            {/* Top row */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-slate-200 truncate">{c.name}</span>
                <span className="text-[11px] font-mono text-slate-500 shrink-0">{c.gender === "male" ? "乾造" : "坤造"}</span>
                <ProvenanceBadge c={c} />
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button onClick={() => { setEditingCase(c); setShowForm(false); }} variant="ghost" size="icon" className="p-1 h-6 w-6 rounded hover:bg-slate-800 text-slate-500 hover:text-slate-300 transition-colors" title="编辑">
                  <Edit3 className="w-3 h-3" />
                </Button>
                <Button onClick={() => handleDelete(c)} variant="ghost" size="icon" className="p-1 h-6 w-6 rounded hover:bg-red-950 text-slate-500 hover:text-red-400 transition-colors" title="删除">
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            </div>
            {/* Birth info */}
            <p className="text-[10px] text-slate-500 font-mono">
              {c.birthYear}年{c.birthMonth}月{c.birthDay}日 {HOUR_DIZHI[c.birthHour] ?? ""}时
              {c.locationName && <span className="ml-2 text-slate-600">{c.locationName}</span>}
            </p>
            {/* Star code & tags */}
            <div className="flex items-center justify-between gap-2 mt-0.5 pt-1.5 border-t border-slate-950">
              <div className="flex items-center gap-1.5 min-w-0">
                {c.starCode && (
                  <Button
                    onClick={() => handleCopyStarCode(c)}
                    variant="outline"
                    className="flex items-center gap-1 text-[10px] font-mono text-amber-400/80 hover:text-amber-300 hover:bg-amber-950/20 hover:border-amber-900/30 bg-amber-950/20 px-1.5 py-0.5 h-auto rounded border-amber-900/30 transition-colors shrink-0"
                    title="点击复制安星码"
                  >
                    <Star className="w-2.5 h-2.5" />
                    {c.starCode}
                    {copiedId === c.id ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                  </Button>
                )}
                {c.tags && c.tags.length > 0 && (
                  <div className="flex gap-1 overflow-hidden">
                    {c.tags.map((t) => (
                      <span key={t} className="text-[11px] px-1.5 py-0.5 rounded-full bg-slate-900 text-slate-400 border border-slate-800 shrink-0">{t}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  onClick={() => handleExportText(c)}
                  variant="ghost"
                  className="text-[10px] text-slate-500 hover:text-slate-300 hover:bg-transparent flex items-center gap-0.5 shrink-0 transition-colors p-0 h-auto"
                  title="复制为文本"
                >
                  <FileJson className="w-2.5 h-2.5" /> 文本
                </Button>
                <Button
                  onClick={() => setComparingCase(c)}
                  variant="ghost"
                  className={`text-[10px] flex items-center gap-0.5 shrink-0 transition-colors p-0 h-auto hover:bg-transparent ${comparingCase?.id === c.id ? "text-indigo-300 hover:text-indigo-300" : "text-indigo-400/70 hover:text-indigo-300"}`}
                  title="系统批算 vs 原书批语 比对研究"
                >
                  <Scale className="w-2.5 h-2.5" /> 批算
                </Button>
              </div>
            </div>
            {/* Notes：优先富文本（白名单渲染），纯文本走旧样式 */}
            {(c.notesHtml || c.notes) && (
              c.notesHtml
                ? <RichTextRenderer html={c.notesHtml} className="text-[10px] text-slate-600 mt-0.5 max-h-[52px] overflow-hidden" />
                : <p className="text-[10px] text-slate-600 mt-0.5 line-clamp-2">{c.notes}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
