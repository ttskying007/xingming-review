/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import { Calendar, Plus, Trash2, ChevronDown, ChevronRight, BookOpen, Moon } from "lucide-react";
import { CITY_PRESETS } from "../../constants/cities.ts";
import { getSolarTermForLongitude } from "../../engine/bazi/solar_terms.ts";
import { solarToLunarAccurate, lunarToSolarAccurate, getLeapMonth, lunarDayLabelCN, lunarMonthDaysOf } from "../../engine/utils/lunar_calendar.ts";
import type { FullXMSYReport, SavedLifeEvent, KinshipInput } from "../../engine/types.ts";
// B2970：反推生辰对话框开才用，改 lazy 避免 bazi_reverse_birth→bazi_engine(2041行) 静态边进首屏 eager
const BaziReverseBirthDialog = React.lazy(() => import("../panels/name/BaziReverseBirthDialog.tsx"));

const LIFE_EVENT_TYPE_LABELS: Record<SavedLifeEvent["type"], string> = {
  marriage: "婚姻", childbirth: "生育", career_change: "事业变动",
  relocation: "迁居", illness: "疾病", education: "学业",
  wealth: "财富", loss: "丧事", other: "其他",
};

export interface BirthInputFormProps {
  birthDate: string;
  setBirthDate: (v: string) => void;
  birthTime: string;
  setBirthTime: (v: string) => void;
  selectedCity: { name: string; lng: number; lat: number };
  handleCityChange: (name: string) => void;
  customLng: number;
  setCustomLng: (v: number) => void;
  customLat: number;
  setCustomLat: (v: number) => void;
  gender: string;
  setGender: (v: string) => void;
  maritalStatus: string;
  setMaritalStatus: (v: string) => void;
  timeZone: string;
  setTimeZone: (v: string) => void;
  kidsCount: number;
  setKidsCount: (v: number) => void;
  pregnancyLossRisk: boolean;
  setPregnancyLossRisk: (v: boolean) => void;
  priorLossYearsText: string;
  setPriorLossYearsText: (v: string) => void;
  biochemicalYearsText: string;
  setBiochemicalYearsText: (v: string) => void;
  careerSector: string;
  setCareerSector: (v: string) => void;
  knownEventsText: string;
  setKnownEventsText: (v: string) => void;
  /** C3：客户资料手机号（可选，命理资料校验：六亲/属相/地址作关键事件参考） */
  profilePhone?: string;
  setProfilePhone?: (v: string) => void;
  report: FullXMSYReport | null;
  // 新增字段
  birthPlace?: string;
  setBirthPlace?: (v: string) => void;
  lifeEvents?: SavedLifeEvent[];
  addLifeEvent?: () => void;
  removeLifeEvent?: (id: string) => void;
  updateLifeEvent?: (id: string, patch: Partial<SavedLifeEvent>) => void;
  // 六亲信息
  kinship?: KinshipInput;
  updateKinship?: (patch: Partial<KinshipInput>) => void;
}

export default function BirthInputForm({
  birthDate, setBirthDate, birthTime, setBirthTime,
  selectedCity, handleCityChange,
  customLng, setCustomLng, customLat, setCustomLat,
  gender, setGender, maritalStatus, setMaritalStatus,
  timeZone, setTimeZone,
  kidsCount, setKidsCount, pregnancyLossRisk, setPregnancyLossRisk,
  priorLossYearsText, setPriorLossYearsText,
  biochemicalYearsText, setBiochemicalYearsText,
  careerSector, setCareerSector,
  knownEventsText, setKnownEventsText,
  profilePhone, setProfilePhone,
  report,
  birthPlace, setBirthPlace,
  lifeEvents, addLifeEvent, removeLifeEvent, updateLifeEvent,
  kinship, updateKinship,
}: BirthInputFormProps) {
  const inputCls = "w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500 font-mono";
  const smallInputCls = "w-full bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500";
  const selectCls = "w-full bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500";

  const ZODIAC_OPTIONS = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"];
  const [showKinship, setShowKinship] = useState(false);
  // 八字反推生辰对话框（手工录入四柱 → 反推公历候选 → 回填）
  const [reverseOpen, setReverseOpen] = useState(false);

  // ── B304：农历直录与双历回显 ──
  const [inputMode, setInputMode] = useState<"solar" | "lunar">("solar");
  const parseDate = (s: string) => {
    const [y, m, d] = (s || "").split("-").map((x) => parseInt(x, 10));
    return { y: y || 0, m: m || 1, d: d || 1 };
  };
  const solar = parseDate(birthDate);
  // 公历回显农历（输入为公历时）
  const lunarEcho = useMemo(() => {
    if (!solar.y) return null;
    try {
      return solarToLunarAccurate(new Date(solar.y, solar.m - 1, solar.d));
    } catch {
      return null;
    }
  }, [solar.y, solar.m, solar.d]);
  // 农历直录状态
  const [lunarYear, setLunarYear] = useState<number>(solar.y || new Date().getFullYear());
  const [lunarMonth, setLunarMonth] = useState<number>(1);
  const [lunarDay, setLunarDay] = useState<number>(1);
  const [lunarLeap, setLunarLeap] = useState(false);
  const lunarLeapMonth = lunarYear >= 1900 && lunarYear <= 2100 ? getLeapMonth(lunarYear) : 0;
  const lunarDayMax = lunarMonthDaysOf(lunarYear, lunarMonth, lunarLeap);
  /** 农历直录 → 公历回填（非法输入不回填） */
  const applyLunarInput = () => {
    const back = lunarToSolarAccurate(lunarYear, lunarMonth, lunarDay, lunarLeap);
    if (!back) return;
    const pad = (n: number) => n.toString().padStart(2, "0");
    setBirthDate(`${back.getUTCFullYear()}-${pad(back.getUTCMonth() + 1)}-${pad(back.getUTCDate())}`);
  };

  return (
    <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-5 shadow-2xl">
      <h3 className="text-sm font-semibold tracking-wide text-slate-300 mb-4 flex items-center gap-2">
        <Calendar className="w-4 h-4 text-amber-400" />
        生辰极星时空定位
      </h3>
      <div className="flex flex-col gap-4">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs text-slate-500 font-sans font-medium">
              {inputMode === "solar" ? "出生日期 (公历)" : "出生日期 (农历直录)"}
            </label>
            {/* B304：双历输入切换 */}
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setInputMode("solar")}
                className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                  inputMode === "solar"
                    ? "bg-amber-500/10 border-amber-500/40 text-amber-300"
                    : "bg-transparent border-slate-800 text-slate-500 hover:text-slate-300"
                }`}
              >
                公历
              </button>
              <button
                type="button"
                onClick={() => setInputMode("lunar")}
                className={`px-2 py-0.5 rounded text-[10px] border transition-colors flex items-center gap-0.5 ${
                  inputMode === "lunar"
                    ? "bg-amber-500/10 border-amber-500/40 text-amber-300"
                    : "bg-transparent border-slate-800 text-slate-500 hover:text-slate-300"
                }`}
              >
                <Moon className="w-2.5 h-2.5" /> 农历
              </button>
            </div>
          </div>
          {inputMode === "solar" ? (
            <>
              <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={inputCls} id="birth_date_input" />
              {/* B304：农历回显（精确查表法，含闰月） */}
              {lunarEcho && (
                <div className="text-[10px] text-indigo-300/80 mt-1 flex items-center gap-1">
                  <Moon className="w-2.5 h-2.5" />
                  农历 {lunarEcho.year}年 {lunarDayLabelCN(lunarEcho.month, lunarEcho.day, lunarEcho.isLeap)}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="grid grid-cols-4 gap-1.5">
                <input
                  type="number" min={1900} max={2100} value={lunarYear}
                  onChange={(e) => setLunarYear(parseInt(e.target.value, 10) || 1900)}
                  className={smallInputCls} placeholder="年" title="农历年份（1900-2100）"
                />
                <select value={lunarMonth} onChange={(e) => { setLunarMonth(parseInt(e.target.value, 10)); setLunarLeap(false); }} className={selectCls}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>{["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"][m - 1]}月</option>
                  ))}
                </select>
                <select
                  value={lunarLeap ? lunarMonth : ""}
                  onChange={(e) => setLunarLeap(e.target.value !== "")}
                  disabled={lunarLeapMonth !== lunarMonth}
                  className={selectCls}
                  title={lunarLeapMonth === lunarMonth ? `该年闰${["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"][lunarLeapMonth - 1]}月` : "该年此月无闰"}
                >
                  <option value="">平月</option>
                  {lunarLeapMonth === lunarMonth && <option value={lunarMonth}>闰此月</option>}
                </select>
                <select value={lunarDay} onChange={(e) => setLunarDay(parseInt(e.target.value, 10))} className={selectCls}>
                  {Array.from({ length: lunarDayMax }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>{["初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十", "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十", "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十"][d - 1]}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={applyLunarInput}
                className="mt-1.5 w-full flex items-center justify-center gap-1.5 bg-[#0a0f1e] border border-slate-700/50 hover:border-amber-500/40 rounded-lg px-3 py-1.5 text-xs text-slate-300 hover:text-amber-300 transition-colors"
              >
                <Moon className="w-3 h-3" /> 农历转公历并回填
              </button>
              {lunarEcho && (
                <div className="text-[10px] text-slate-500 mt-1">当前公历：{birthDate}（农历 {lunarEcho.year}年 {lunarDayLabelCN(lunarEcho.month, lunarEcho.day, lunarEcho.isLeap)}）</div>
              )}
            </>
          )}
        </div>
        {/* 手工录入四柱：反推候选后自动回填出生日期与时间 */}
        <div>
          <button
            type="button"
            onClick={() => setReverseOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 bg-[#0a0f1e] border border-slate-700/50 hover:border-amber-500/40 rounded-lg px-3 py-2 text-xs text-slate-300 hover:text-amber-300 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            📜 手工录入四柱（干支反推生辰）
          </button>
          <div className="text-[10px] text-slate-600 mt-1">
            已知四柱干支（如年月日时），反推可能的公历生辰候选，选择后自动回填
          </div>
        </div>
        {/* B3732b：**只在真的要开时才渲染**。
            B2970 已把它改成 React.lazy，但组件一直被渲染（open=false）→ React.lazy 在**首次渲染时**就
            触发 import → `BaziReverseBirthDialog → NamingTab → engine-bazi` 整链（约 3MB）在**每次首页加载**都会被拉。
            实测（saveData 模式，预取已禁用）load 之后仍有 2 个引擎 chunk：engine-common + engine-bazi。 */}
        {reverseOpen && (
        <React.Suspense fallback={null}>
          <BaziReverseBirthDialog
            open={reverseOpen}
            onClose={() => setReverseOpen(false)}
            onPick={(date, hour) => {
              const pad = (n: number) => n.toString().padStart(2, "0");
              setBirthDate(date);
              setBirthTime(`${pad(hour)}:00`);
              setReverseOpen(false);
            }}
          />
        </React.Suspense>
        )}
        <div>
          <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">出生时间 (分秒精确校订)</label>
          <input type="time" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} className={inputCls} id="birth_time_input" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">基准极星坐标 Preset</label>
          <select value={selectedCity.name} onChange={(e) => handleCityChange(e.target.value)} className={selectCls} id="city_preset_select">
            {CITY_PRESETS.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1.5 font-mono">本命经度(Longitude)</label>
            <input type="number" step="0.01" value={customLng} onChange={(e) => setCustomLng(Number(e.target.value))} className="w-full bg-[#030612] border border-slate-800 rounded px-3 py-1 text-xs text-slate-100 focus:outline-none focus:border-amber-500 font-mono" id="longitude_input" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1.5 font-mono">本命纬度(Latitude)</label>
            <input type="number" step="0.01" value={customLat} onChange={(e) => setCustomLat(Number(e.target.value))} className="w-full bg-[#030612] border border-slate-800 rounded px-3 py-1 text-xs text-slate-100 focus:outline-none focus:border-amber-500 font-mono" id="latitude_input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">本命性别</label>
            <select value={gender} onChange={(e) => setGender(e.target.value)} className={selectCls} id="gender_input">
              <option value="男">乾造 (男)</option><option value="女">坤造 (女)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">婚姻状态</label>
            <select value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value)} className={selectCls} id="marital_status_input">
              <option value="未婚">未婚</option><option value="已婚">已婚</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">出生参考时区 (Time Zone)</label>
          <select value={timeZone} onChange={(e) => setTimeZone(e.target.value)} className={`${selectCls} font-mono`} id="timezone_select">
            <option value="Asia/Shanghai">Asia/Shanghai (中国标准时 UTC+8)</option>
            <option value="Asia/Hong_Kong">Asia/Hong_Kong (香港 HKT UTC+8)</option>
            <option value="Asia/Taipei">Asia/Taipei (台北标准时 UTC+8)</option>
            <option value="Asia/Singapore">Asia/Singapore (新加坡时区 UTC+8)</option>
            <option value="America/New_York">America/New_York (纽约时区 EST/EDT)</option>
            <option value="Europe/London">Europe/London (伦敦/格林威治 UTC+0/1)</option>
            <option value="UTC">Universal Time Coordinated (UTC)</option>
          </select>
        </div>

        {/* Solar Term Reference */}
        {report && report.astrometricData?.stars && report.astrometricData.stars["太阳"] && (() => {
          const sunObj = report.astrometricData.stars["太阳"];
          const sunLongVal = typeof sunObj?.longitude === "number" && !isNaN(sunObj.longitude) ? sunObj.longitude : 0;
          const sTermInfo = getSolarTermForLongitude(sunLongVal);
          return (
            <div className="bg-[#030612]/60 border border-slate-900/60 rounded p-3 text-[11px] font-mono leading-normal mt-1 flex flex-col gap-1.5" id="solar_term_coord_reference">
              <div className="flex items-center justify-between text-amber-500 font-bold border-b border-indigo-950 pb-1 font-sans">
                <span className="flex items-center gap-1">🌞 节气坐标参证 (Solar Term Clock)</span>
                <span className="text-[10px] text-slate-500 font-normal">宿度黄经</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div><span className="text-slate-500">当前节气 (JieQi):</span><span className="text-amber-300 font-bold block">{sTermInfo.currentTerm}</span></div>
                <div><span className="text-slate-500">太阳黄经 (Sun Long·出生时刻):</span><span className="text-slate-300 block">{sunObj.longitude.toFixed(2)}°</span></div>
              </div>
              <div className="text-slate-400 font-sans border-t border-slate-950 pt-1 text-[10px]">
                <span>已入 <strong className="text-slate-200">{sTermInfo.currentTerm}</strong> 经轨 ({sTermInfo.prevTermDifference.toFixed(1)}°)，</span>
                <span>距下一节气 <strong className="text-amber-400">{sTermInfo.nextTermName}</strong> 仍余 {sTermInfo.nextTermDifference.toFixed(1)}° 经旅。</span>
              </div>
            </div>
          );
        })()}

        {/* 出生地名称 */}
        {setBirthPlace && (
          <div>
            <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">出生地名称</label>
            <input
              type="text"
              value={birthPlace ?? ""}
              onChange={(e) => setBirthPlace(e.target.value)}
              placeholder="如：北京市朝阳区"
              className={inputCls}
            />
          </div>
        )}

        {/* 人生大事件列表 */}
        {lifeEvents && addLifeEvent && removeLifeEvent && updateLifeEvent && (
          <div className="border-t border-slate-900 pt-3.5 mt-2.5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 font-sans tracking-wide">人生大事件 (Life Events)</span>
              <button
                type="button"
                onClick={addLifeEvent}
                className="flex items-center gap-1 px-2 py-1 rounded border border-amber-500/30 bg-amber-950/20 text-amber-300 hover:bg-amber-950/30 text-[10px] cursor-pointer"
              >
                <Plus className="w-3 h-3" /> 添加事件
              </button>
            </div>
            {lifeEvents.length === 0 && (
              <p className="text-[10px] text-slate-600 italic">暂无大事件记录，点击“添加事件”开始录入</p>
            )}
            {lifeEvents.map((evt) => (
              <div key={evt.id} className="bg-[#030612]/60 border border-slate-900/60 rounded p-2.5 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <label className="block text-[10px] text-slate-500 mb-0.5">年份</label>
                    <input
                      type="number"
                      value={evt.year}
                      onChange={(e) => updateLifeEvent(evt.id, { year: parseInt(e.target.value) || 0 })}
                      className="w-full bg-[#030612] border border-slate-800 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-[10px] text-slate-500 mb-0.5">月份(选填)</label>
                    <input
                      type="number"
                      min="1" max="12"
                      value={evt.month ?? ""}
                      onChange={(e) => updateLifeEvent(evt.id, { month: parseInt(e.target.value) || undefined })}
                      placeholder="—"
                      className="w-full bg-[#030612] border border-slate-800 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-[10px] text-slate-500 mb-0.5">类型</label>
                    <select
                      value={evt.type}
                      onChange={(e) => updateLifeEvent(evt.id, { type: e.target.value as SavedLifeEvent["type"] })}
                      className="w-full bg-[#030612] border border-slate-800 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-amber-500"
                    >
                      {Object.entries(LIFE_EVENT_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLifeEvent(evt.id)}
                    className="mt-4 p-1 rounded hover:bg-red-950/40 text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div>
                  <input
                    type="text"
                    value={evt.description}
                    onChange={(e) => updateLifeEvent(evt.id, { description: e.target.value })}
                    placeholder="事件描述（如：结婚、考入公务员…）"
                    className="w-full bg-[#030612] border border-slate-800 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1 text-[10px] text-slate-500">
                    <input
                      type="checkbox"
                      checked={evt.usedForVerification ?? false}
                      onChange={(e) => updateLifeEvent(evt.id, { usedForVerification: e.target.checked })}
                      className="w-3 h-3 accent-indigo-500"
                    />
                    用于时辰验证
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-slate-500">确定度:</span>
                    <input
                      type="range"
                      min="0" max="1" step="0.1"
                      value={evt.confidence ?? 0.8}
                      onChange={(e) => updateLifeEvent(evt.id, { confidence: parseFloat(e.target.value) })}
                      className="w-16 h-1 accent-amber-500"
                    />
                    <span className="text-[10px] text-amber-400 font-mono w-6">{((evt.confidence ?? 0.8) * 100).toFixed(0)}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 六亲属相信息折叠面板 */}
        {kinship && updateKinship && (
          <div className="border-t border-slate-900 pt-3.5 mt-2.5">
            <button
              type="button"
              onClick={() => setShowKinship(v => !v)}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-400 font-sans tracking-wide cursor-pointer hover:text-slate-300 mb-2"
            >
              {showKinship ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              六亲属相信息 (Kinship)
            </button>
            {showKinship && (
              <div className="flex flex-col gap-3 animate-fade-in">
                {/* 父母属相 */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">父亲属相</label>
                    <select
                      value={kinship.fatherZodiac ?? ""}
                      onChange={(e) => updateKinship({ fatherZodiac: e.target.value || undefined })}
                      className={selectCls}
                    >
                      <option value="">未知</option>
                      {ZODIAC_OPTIONS.map(z => <option key={z} value={z}>{z}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">母亲属相</label>
                    <select
                      value={kinship.motherZodiac ?? ""}
                      onChange={(e) => updateKinship({ motherZodiac: e.target.value || undefined })}
                      className={selectCls}
                    >
                      <option value="">未知</option>
                      {ZODIAC_OPTIONS.map(z => <option key={z} value={z}>{z}</option>)}
                    </select>
                  </div>
                </div>
                {/* 配偶信息 */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">配偶属相</label>
                    <select
                      value={kinship.spouseZodiac ?? ""}
                      onChange={(e) => updateKinship({ spouseZodiac: e.target.value || undefined })}
                      className={selectCls}
                    >
                      <option value="">未知</option>
                      {ZODIAC_OPTIONS.map(z => <option key={z} value={z}>{z}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">配偶出生年</label>
                    <input
                      type="number"
                      value={kinship.spouseBirthYear ?? ""}
                      onChange={(e) => updateKinship({ spouseBirthYear: parseInt(e.target.value) || undefined })}
                      placeholder="如 1995"
                      className="w-full bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>
                </div>
                {/* 兄弟姐妹 */}
                <div>
                  <label className="block text-[10px] text-slate-500 mb-1">兄弟姐妹数量</label>
                  <input
                    type="number"
                    min="0"
                    value={kinship.siblingCount ?? ""}
                    onChange={(e) => updateKinship({ siblingCount: parseInt(e.target.value) || undefined })}
                    placeholder="包含自己"
                    className="w-full bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
                {/* 子女信息 */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">子女数量</label>
                    <input
                      type="number"
                      min="0"
                      value={kinship.childrenCount ?? ""}
                      onChange={(e) => updateKinship({ childrenCount: parseInt(e.target.value) || undefined })}
                      className="w-full bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">子女属相（逗号分隔）</label>
                    <input
                      type="text"
                      value={(kinship.childrenZodiacs ?? []).join(",")}
                      onChange={(e) => updateKinship({ childrenZodiacs: e.target.value ? e.target.value.split(",").map(s => s.trim()).filter(Boolean) : undefined })}
                      placeholder="如：鼠,龙"
                      className="w-full bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Reality Calibration */}
        <div className="border-t border-slate-900 pt-3.5 mt-2.5 flex flex-col gap-3">
          <span className="text-xs font-bold text-slate-400 font-sans tracking-wide block">实历经历与流年校测 (Reality Calibration)</span>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1 font-sans">现今行业领域</label>
              <select value={careerSector} onChange={(e) => setCareerSector(e.target.value)} className="w-full bg-[#030612] border border-slate-800 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-amber-500">
                <option value="技术">科学技术</option><option value="金融">金融财会</option><option value="公职">公职行政</option>
                <option value="学术">古典学术</option><option value="艺术">文化艺术</option><option value="商贸">商贸物流</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1 font-sans">现存子嗣数量</label>
              <input type="number" min="0" value={kidsCount} onChange={(e) => setKidsCount(Math.max(0, parseInt(e.target.value) || 0))} className="w-full bg-[#030612] border border-slate-800 rounded px-2.5 py-1 text-xs text-slate-300 focus:outline-none focus:border-amber-500 font-mono" />
            </div>
          </div>
          <div className="flex items-center justify-between py-1 px-1">
            <span className="text-[11px] text-slate-400 font-sans">曾有胎停/流产病史</span>
            <input type="checkbox" checked={pregnancyLossRisk} onChange={(e) => setPregnancyLossRisk(e.target.checked)} className="w-3.5 h-3.5 bg-[#030612] accent-indigo-500 rounded border-slate-800" />
          </div>
          {pregnancyLossRisk && (
            <div className="flex flex-col gap-2 animate-fade-in bg-[#030612]/40 p-2.5 rounded border border-slate-900">
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">胎停折损年份 (逗号隔开)</label>
                <input type="text" placeholder="如: 2020, 2022" value={priorLossYearsText} onChange={(e) => setPriorLossYearsText(e.target.value)} className="w-full bg-[#030612] border border-slate-800 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-amber-500 font-mono" />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">生化妊娠发生年份</label>
                <input type="text" placeholder="如: 2019, 2021" value={biochemicalYearsText} onChange={(e) => setBiochemicalYearsText(e.target.value)} className="w-full bg-[#030612] border border-slate-800 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-amber-500 font-mono" />
              </div>
            </div>
          )}
          <div>
            <label className="block text-[11px] text-slate-500 mb-1 font-sans flex items-center justify-between">
              <span>客户资料手机号（可选）</span>
              <span className="text-[10px] text-indigo-400">资料库校验六亲/属相/地址</span>
            </label>
            <input
              value={profilePhone ?? ''}
              onChange={(e) => setProfilePhone?.(e.target.value)}
              placeholder="11 位手机号（对应 server/data/customer_profiles/{手机号}.txt）"
              className="w-full bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500 font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1 font-sans flex items-center justify-between">
              <span>已知历史大事回测自检 (流年 : 事件)</span>
              <span className="text-[10px] text-indigo-400">一行一条</span>
            </label>
            <textarea rows={3} value={knownEventsText} onChange={(e) => setKnownEventsText(e.target.value)}
              placeholder="格式: 年份: 大事说明&#10;2018: 结婚&#10;2021: 生女儿"
              className="w-full bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500 font-mono leading-normal custom-scrollbar" />
          </div>
        </div>
      </div>
    </div>
  );
}
