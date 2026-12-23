/**
 * 八字反推生辰对话框（B10）
 * 输入四柱干支 → reverseSearchBirthBazi 反推候选 → 选择回填出生时间。
 */

import React, { useState } from "react";
import { Search, X, CalendarClock } from "lucide-react";
import { TIANGAN, BRANCHES } from "../../../engine/constants.ts";
import { reverseSearchBirthBazi, type ReverseBirthCandidate } from "../../../engine/bazi/bazi_reverse_birth.ts";
import { softErrorMessage } from '../../../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹

interface Props {
  open: boolean;
  onClose: () => void;
  /** 选择候选：date 'YYYY-MM-DD'、hour 时辰起点小时 */
  onPick: (date: string, hour: number) => void;
}

const GAN_OPTIONS = [...TIANGAN];
const ZHI_OPTIONS = [...BRANCHES];
const ZHISHI_LABEL = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

export default function BaziReverseBirthDialog({ open, onClose, onPick }: Props) {
  // 四柱天干/地支拆分选择（用户反馈：60 干支一列太难找，拆成 8 个下拉）
  const [yearGan, setYearGan] = useState("甲");
  const [yearZhi, setYearZhi] = useState("子");
  const [monthGan, setMonthGan] = useState("丙");
  const [monthZhi, setMonthZhi] = useState("寅");
  const [dayGan, setDayGan] = useState("甲");
  const [dayZhi, setDayZhi] = useState("子");
  const [hourGan, setHourGan] = useState("甲");
  const [hourZhi, setHourZhi] = useState("子");
  const [fromYear, setFromYear] = useState(new Date().getFullYear() - 100);
  const [toYear, setToYear] = useState(new Date().getFullYear() + 100);
  const [candidates, setCandidates] = useState<ReverseBirthCandidate[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ganSelect = (value: string, onChange: (v: string) => void, label: string) => (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md bg-slate-900/70 border border-slate-700 px-2 py-1.5 text-xs text-slate-200 outline-none w-full"
      aria-label={label}
    >
      {GAN_OPTIONS.map((g) => (
        <option key={g} value={g}>{g}</option>
      ))}
    </select>
  );

  const zhiSelect = (value: string, onChange: (v: string) => void, label: string) => (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md bg-slate-900/70 border border-slate-700 px-2 py-1.5 text-xs text-slate-200 outline-none w-full"
      aria-label={label}
    >
      {ZHI_OPTIONS.map((z) => (
        <option key={z} value={z}>{z}</option>
      ))}
    </select>
  );

  const handleSearch = () => {
      setSearching(true);
      setError(null);
      setCandidates(null);
      try {
        // 放到下一宏任务，让 loading 态先渲染
        setTimeout(() => {
          try {
            const out = reverseSearchBirthBazi({
              yearGan, yearZhi,
              monthGan, monthZhi,
              dayGan, dayZhi,
              hourGan, hourZhi,
              fromYear, toYear,
              maxResults: 50,
            });
            setCandidates(out);
            if (out.length === 0) setError("未找到匹配的候选，请核对干支或扩大年份范围");
          } catch (e) {
            setError(softErrorMessage("生辰反推", e));
          } finally {
            setSearching(false);
          }
        }, 10);
      } catch (e) {
        setError(softErrorMessage("生辰反推", e));
        setSearching(false);
      }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-[560px] max-w-[92vw] max-h-[80vh] overflow-auto rounded-xl border border-slate-700 bg-[#0d1225] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <CalendarClock className="w-4 h-4 text-amber-400" />
            八字反推生辰
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 cursor-pointer" aria-label="关闭">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-[11px] text-slate-400">
            输入目标四柱干支，反推可能的公历生辰候选（按距当前年排序）。月柱按节气黄经近似，节边界日可能 ±1 天，请人工核对。
          </p>

          <div className="grid grid-cols-4 gap-2">
            {([
              { label: '年柱', gan: yearGan, setGan: setYearGan, zhi: yearZhi, setZhi: setYearZhi },
              { label: '月柱', gan: monthGan, setGan: setMonthGan, zhi: monthZhi, setZhi: setMonthZhi },
              { label: '日柱', gan: dayGan, setGan: setDayGan, zhi: dayZhi, setZhi: setDayZhi },
              { label: '时柱', gan: hourGan, setGan: setHourGan, zhi: hourZhi, setZhi: setHourZhi },
            ] as const).map(({ label, gan, setGan, zhi, setZhi }) => (
              <div key={label}>
                <label className="text-[10px] text-slate-500 block mb-1">{label}</label>
                <div className="space-y-1">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-600 w-4 shrink-0">干</span>
                    {ganSelect(gan, setGan, `${label}天干`)}
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-600 w-4 shrink-0">支</span>
                    {zhiSelect(zhi, setZhi, `${label}地支`)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-slate-500 block mb-1">起始年份</label>
              <input
                type="number"
                value={fromYear}
                onChange={(e) => setFromYear(Number(e.target.value))}
                className="rounded-md bg-slate-900/70 border border-slate-700 px-2 py-1.5 text-xs text-slate-200 w-full outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block mb-1">结束年份</label>
              <input
                type="number"
                value={toYear}
                onChange={(e) => setToYear(Number(e.target.value))}
                className="rounded-md bg-slate-900/70 border border-slate-700 px-2 py-1.5 text-xs text-slate-200 w-full outline-none"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleSearch}
            disabled={searching}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-2"
          >
            <Search className="w-3.5 h-3.5" />
            {searching ? "反推中…" : "反推候选"}
          </button>

          {error && <div className="bg-red-950/40 border border-red-900 text-red-200 rounded-lg p-2.5 text-xs">{error}</div>}

          {candidates && (
            <div className="border border-slate-800 rounded-lg overflow-hidden">
              <div className="px-3 py-2 bg-slate-900/70 text-[11px] text-slate-300 flex items-center justify-between">
                <span>候选 {candidates.length} 条（点击回填出生时间）</span>
              </div>
              <div className="max-h-64 overflow-auto divide-y divide-slate-800/60">
                {candidates.map((c, i) => {
                  const zhishi = ZHISHI_LABEL[c.hour >= 23 ? 0 : Math.floor((c.hour + 1) / 2) % 12];
                  return (
                    <button
                      key={`${c.date}|${c.hour}|${i}`}
                      type="button"
                      onClick={() => onPick(c.date, c.hour)}
                      className="w-full flex items-center gap-3 px-3 py-2 hover:bg-slate-800/50 transition-colors text-left cursor-pointer"
                    >
                      <span className="font-mono text-xs text-slate-100">{c.date}</span>
                      <span className="text-[11px] text-amber-300">{zhishi}时</span>
                      <span className="text-[11px] text-slate-500">{c.hourGanzhi}时</span>
                      <span className="ml-auto text-[10px] text-slate-600">{c.note}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
