/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 合盘配对面板 — 八字合婚 + 紫微合盘
 */

import React, { useState, useCallback } from "react";
import { Heart, User, MapPin, CalendarClock, Activity, Briefcase, DollarSign, ShieldAlert, Sparkles } from "lucide-react";
import { calculateSynastry, type SynastryResult, type SynastryInput } from "../../engine/synastry_engine.ts";
import { evaluateHehunClassics, type HehunClassicResult } from "../../engine/hehun_classic_link.ts";
import ClassicEvidenceSection from "../common/ClassicEvidenceSection.tsx";
import SynastryPalaceChart from "../visualizations/SynastryPalaceChart.tsx";
import HepanChartSVG from "../visualizations/HepanChartSVG.tsx";

interface PersonForm {
  name: string;
  birthDateTime: string;
  gender: "male" | "female";
  birthPlace: string;
}

const INITIAL_PERSON: PersonForm = {
  name: "",
  birthDateTime: "",
  gender: "male",
  birthPlace: "",
};

function parseDateTimeLocal(value: string): Date | null {
  if (!value) return null;
  const [datePart, timePart] = value.split("T");
  if (!datePart || !timePart) return null;
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const d = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (isNaN(d.getTime())) return null;
  return d;
}

export default function SynastryPanel() {
  const [person1, setPerson1] = useState<PersonForm>({ ...INITIAL_PERSON, name: "甲方" });
  const [person2, setPerson2] = useState<PersonForm>({ ...INITIAL_PERSON, name: "乙方", gender: "female" });
  const [result, setResult] = useState<SynastryResult | null>(null);
  const [classicResult, setClassicResult] = useState<HehunClassicResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const updatePerson = useCallback(
    (idx: 1 | 2, patch: Partial<PersonForm>) => {
      if (idx === 1) setPerson1((p) => ({ ...p, ...patch }));
      else setPerson2((p) => ({ ...p, ...patch }));
    },
    []
  );

  const handleCalculate = useCallback(() => {
    setError(null);
    setResult(null);
    setClassicResult(null);
    const d1 = parseDateTimeLocal(person1.birthDateTime);
    const d2 = parseDateTimeLocal(person2.birthDateTime);
    if (!d1 || !d2) {
      setError("请填写双方完整的出生日期时间");
      return;
    }
    if (!person1.name.trim() || !person2.name.trim()) {
      setError("请填写双方姓名");
      return;
    }
    setLoading(true);
    try {
      const input: SynastryInput = {
        person1: {
          name: person1.name.trim(),
          birthDate: d1,
          gender: person1.gender,
          birthPlace: person1.birthPlace.trim() || undefined,
        },
        person2: {
          name: person2.name.trim(),
          birthDate: d2,
          gender: person2.gender,
          birthPlace: person2.birthPlace.trim() || undefined,
        },
      };
      const res = calculateSynastry(input);
      setResult(res);
      // 古籍依据（W5.2）：合盘结果 + 双方生年属相 → 合婚条文证据链
      setClassicResult(evaluateHehunClassics(res, d1.getFullYear(), d2.getFullYear()));
    } catch (err) {
      const message = err instanceof Error ? err.message : "合盘计算失败";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [person1, person2]);

  const inputCls =
    "w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500 font-mono";
  const selectCls =
    "w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500";

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-5 shadow-2xl">
        <h3 className="text-sm font-semibold tracking-wide text-slate-300 mb-4 flex items-center gap-2">
          <Heart className="w-4 h-4 text-rose-400" />
          双人合盘信息
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <PersonCard
            title="甲方"
            person={person1}
            onChange={(patch) => updatePerson(1, patch)}
            inputCls={inputCls}
            selectCls={selectCls}
          />
          <PersonCard
            title="乙方"
            person={person2}
            onChange={(patch) => updatePerson(2, patch)}
            inputCls={inputCls}
            selectCls={selectCls}
          />
        </div>
        <button
          type="button"
          onClick={handleCalculate}
          disabled={loading}
          className="mt-4 w-full md:w-auto px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {loading ? "正在排盘合婚…" : "开始合盘"}
        </button>
      </div>

      {error && (
        <div className="bg-red-950/40 border border-red-900 text-red-200 rounded-lg p-3 flex items-start gap-2.5 text-sm">
          <ShieldAlert className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="flex flex-col gap-4">
          <RadarSection result={result} />
          {/* 三体系 Tab */}
          <SynastryTabs result={result} person1={person1} person2={person2} />
          {/* 紫微十二宫落点合参盘 */}
          <SynastryPalaceChart
            entries={result.palaceOverlay}
            score={result.ziweiSynastry.score}
            aName={person1.name.trim() || "甲方"}
            bName={person2.name.trim() || "乙方"}
          />
          <SummaryCard result={result} />
          {classicResult && classicResult.evidences.length > 0 && (
            <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4 shadow-2xl">
              <ClassicEvidenceSection
                evidences={classicResult.evidences}
                title="古籍依据（合婚条文）"
                netAdjustment={classicResult.netAdjustment}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface PersonCardProps {
  title: string;
  person: PersonForm;
  onChange: (patch: Partial<PersonForm>) => void;
  inputCls: string;
  selectCls: string;
}

function PersonCard({ title, person, onChange, inputCls, selectCls }: PersonCardProps) {
  return (
    <div className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-4 flex flex-col gap-3">
      <div className="text-xs font-bold text-amber-400 tracking-wide">{title}</div>
      <div>
        <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">姓名</label>
        <div className="relative">
          <User className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-600" />
          <input
            type="text"
            value={person.name}
            onChange={(e) => onChange({ name: e.target.value })}
            className={`${inputCls} pl-9`}
            placeholder="姓名"
          />
        </div>
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">出生时间</label>
        <div className="relative">
          <CalendarClock className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-600" />
          <input
            type="datetime-local"
            value={person.birthDateTime}
            onChange={(e) => onChange({ birthDateTime: e.target.value })}
            className={`${inputCls} pl-9`}
          />
        </div>
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">性别</label>
        <select
          value={person.gender}
          onChange={(e) => onChange({ gender: e.target.value as "male" | "female" })}
          className={selectCls}
        >
          <option value="male">男</option>
          <option value="female">女</option>
        </select>
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">出生地（可选）</label>
        <div className="relative">
          <MapPin className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-600" />
          <input
            type="text"
            value={person.birthPlace}
            onChange={(e) => onChange({ birthPlace: e.target.value })}
            className={`${inputCls} pl-9`}
            placeholder="如：北京 / 上海 / 杭州"
          />
        </div>
      </div>
    </div>
  );
}

function RadarSection({ result }: { result: SynastryResult }) {
  const dims = result.dimensions;
  const values = [dims.emotion.score, dims.career.score, dims.health.score, dims.wealth.score];
  const labels = [
    { label: "感情", icon: Heart, color: "#fb7185" },
    { label: "事业", icon: Briefcase, color: "#38bdf8" },
    { label: "健康", icon: Activity, color: "#4ade80" },
    { label: "财富", icon: DollarSign, color: "#fbbf24" },
  ];
  const size = 260;
  const center = size / 2;
  const radius = 90;
  const angleOffset = -Math.PI / 2;
  const count = values.length;

  const points = values.map((v, i) => {
    const angle = angleOffset + (i * 2 * Math.PI) / count;
    const r = (v / 100) * radius;
    return `${center + r * Math.cos(angle)},${center + r * Math.sin(angle)}`;
  });

  const axisPoints = Array.from({ length: count }, (_, i) => {
    const angle = angleOffset + (i * 2 * Math.PI) / count;
    return { x: center + radius * Math.cos(angle), y: center + radius * Math.sin(angle) };
  });

  return (
    <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-5">
      <div className="flex flex-col md:flex-row items-center gap-6">
        <div className="flex flex-col items-center gap-2">
          <div className="text-4xl font-bold text-amber-400">{result.overallScore}</div>
          <div className="text-xs text-slate-400">合盘总分</div>
          {/* B934 显示补建：古籍条文校正分（classicAdjustment）此前算了不显示 */}
          {typeof result.classicAdjustment === 'number' && result.classicAdjustment !== 0 && (
            <div className={`text-[10px] font-mono ${result.classicAdjustment > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              📜 古籍校正 {result.classicAdjustment > 0 ? '+' : ''}{result.classicAdjustment}
            </div>
          )}
        </div>
        <svg width={size} height={size} className="shrink-0">
          {/* background webs */}
          {[20, 40, 60, 80, 100].map((level) => {
            const r = (level / 100) * radius;
            const pts = axisPoints.map((p) => `${center + (r / radius) * (p.x - center)},${center + (r / radius) * (p.y - center)}`).join(" ");
            return <polygon key={level} points={pts} fill="none" stroke="#1e293b" strokeWidth={1} />;
          })}
          {/* axes */}
          {axisPoints.map((p, i) => (
            <line key={i} x1={center} y1={center} x2={p.x} y2={p.y} stroke="#1e293b" strokeWidth={1} />
          ))}
          {/* data polygon */}
          <polygon points={points.join(" ")} fill="rgba(245, 158, 11, 0.25)" stroke="#f59e0b" strokeWidth={2} />
          {/* labels */}
          {labels.map((dim, i) => {
            const angle = angleOffset + (i * 2 * Math.PI) / count;
            const x = center + (radius + 22) * Math.cos(angle);
            const y = center + (radius + 22) * Math.sin(angle);
            return (
              <g key={dim.label}>
                <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" fill={dim.color} fontSize="11" fontWeight="bold">
                  {dim.label}
                </text>
                <text
                  x={x}
                  y={y + 12}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#94a3b8"
                  fontSize="9"
                >
                  {values[i]}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="flex-1 grid grid-cols-2 gap-3 w-full">
          {labels.map((dim, i) => (
            <div key={dim.label} className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-1">
                <dim.icon className="w-3.5 h-3.5" style={{ color: dim.color }} />
                <span className="text-xs font-semibold text-slate-300">{dim.label}</span>
              </div>
              <div className="text-lg font-bold" style={{ color: dim.color }}>
                {values[i]}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BaziCard({ result }: { result: SynastryResult }) {
  const b = result.baziSynastry;
  return (
    <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-5">
      <h4 className="text-sm font-bold text-amber-400 mb-3 flex items-center gap-2">
        <span className="text-base">🔥</span> 八字合婚
      </h4>
      <div className="flex flex-col gap-2 text-xs text-slate-300">
        <div className="flex justify-between border-b border-slate-800 pb-2">
          <span className="text-slate-500">综合得分</span>
          <span className="font-bold text-amber-300">{b.score}</span>
        </div>
        <div className="flex justify-between border-b border-slate-800 pb-2">
          <span className="text-slate-500">日主关系</span>
          <span>{b.dayMasterRelation}</span>
        </div>
        <div className="flex justify-between border-b border-slate-800 pb-2">
          <span className="text-slate-500">年命纳音</span>
          <span>{b.naYinMatch}</span>
        </div>
        <div className="flex justify-between border-b border-slate-800 pb-2">
          <span className="text-slate-500">用神互补</span>
          <span className={b.yongShenComplement ? "text-green-400" : "text-slate-400"}>
            {b.yongShenComplement ? "是" : "否"}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block mb-1">六冲六害六破</span>
          {b.sixClashes.length === 0 ? (
            <span className="text-green-400">无明显冲害破</span>
          ) : (
            <ul className="list-disc list-inside text-slate-400 space-y-0.5">
              {b.sixClashes.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

// B2578b 锚：传统八字合婚九维卡（bazi_hehun.analyzeHehun —— 此前 couple_engine 链路 hehunResult 全 9 字段 UI 零出口）
function HehunCard({ hehun }: { hehun: import("../../engine/bazi/bazi_hehun.ts").HehunResult }) {
  const row = (label: string, val: React.ReactNode) => (
    <div className="flex justify-between border-b border-slate-800 pb-2">
      <span className="text-slate-500">{label}</span>
      <span>{val}</span>
    </div>
  );
  return (
    <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-5">
      <h4 className="text-sm font-bold text-rose-300 mb-3 flex items-center gap-2">
        <span className="text-base">💞</span> 传统合婚九维
        <span className="ml-auto text-amber-300 font-bold">{hehun.totalScore} 分 · {hehun.level}</span>
      </h4>
      <div className="flex flex-col gap-2 text-xs text-slate-300">
        {row('天干合', `${hehun.tianganHe.hasHe ? hehun.tianganHe.heType : '无'}（${hehun.tianganHe.score}）`)}
        {row('地支合', `${hehun.dizhiHe.liuhe ? '六合 ' : ''}${hehun.dizhiHe.sanhe ? '三合' : ''}${!hehun.dizhiHe.liuhe && !hehun.dizhiHe.sanhe ? '无' : ''}（${hehun.dizhiHe.score}）`)}
        {row('纳音关系', `${hehun.nayinRelation.relation}（${hehun.nayinRelation.score}）`)}
        {row('用神互补', <span className={hehun.yongshenComplement.complementary ? 'text-green-400' : 'text-slate-400'}>{hehun.yongshenComplement.complementary ? '互补' : '不互补'}（{hehun.yongshenComplement.score}）</span>)}
        {row('日柱关系', `${hehun.dayPillarRelation.relation}（${hehun.dayPillarRelation.score}）`)}
        {row('刑冲害', hehun.xingchong.penalty < 0
          ? <span className="text-red-400">{[hehun.xingchong.hasXing && '刑', hehun.xingchong.hasChong && '冲', hehun.xingchong.hasHai && '害'].filter(Boolean).join('/') || '—'}（{hehun.xingchong.penalty}）</span>
          : <span className="text-green-400">无（0）</span>)}
      </div>
      {hehun.analysis && <p className="text-[11px] text-slate-400 leading-relaxed mt-2">{hehun.analysis}</p>}
    </div>
  );
}

function SummaryCard({ result }: { result: SynastryResult }) {
  return (
    <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-5">
      <h4 className="text-sm font-bold text-slate-200 mb-2">综合建议</h4>
      <p className="text-sm text-slate-300 leading-relaxed">{result.summary}</p>
    </div>
  );
}

/**
 * R7：三体系合盘 Tab（八字合婚 / 紫微合盘 / 七政四余合盘）
 */
type TabId = "bazi" | "ziwei" | "qizheng";

function SynastryTabs({ result, person1, person2 }: { result: SynastryResult; person1: PersonForm; person2: PersonForm }) {
  const [tab, setTab] = useState<TabId>("bazi");
  const tabs: { id: TabId; label: string; icon: string }[] = [
    { id: "bazi", label: "八字合婚", icon: "🔥" },
    { id: "ziwei", label: "紫微合盘", icon: "✨" },
    { id: "qizheng", label: "七政四余", icon: "🌌" },
  ];
  return (
    <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-5 shadow-2xl">
      <div className="flex gap-1 mb-4 border-b border-slate-800 pb-3">
        {tabs.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-t-lg text-xs font-semibold transition-colors cursor-pointer ${tab === t.id ? "bg-amber-600/20 text-amber-300 border-b-2 border-amber-500" : "text-slate-500 hover:text-slate-300"}`}
          >
            <span className="mr-1">{t.icon}</span>{t.label}
          </button>
        ))}
      </div>
      {tab === "bazi" && <BaziCard result={result} />}
      {tab === "bazi" && result.hehun && <HehunCard hehun={result.hehun} />}
      {tab === "ziwei" && <ZiweiDeepCard result={result} />}
      {tab === "qizheng" && <QizhengCard result={result} person1={person1} person2={person2} />}
    </div>
  );
}

function ZiweiDeepCard({ result }: { result: SynastryResult }) {
  const z = result.ziweiSynastry;
  const deep = result.ziweiDeepSynastry;
  return (
    <div className="flex flex-col gap-3">
      {/* 基础合盘（原有） */}
      <div className="flex flex-col gap-2 text-xs text-slate-300">
        <div className="flex justify-between border-b border-slate-800 pb-2">
          <span className="text-slate-500">基础得分</span>
          <span className="font-bold text-indigo-300">{z.score}</span>
        </div>
        <div>
          <span className="text-slate-500 block mb-1">夫妻宫主星互见</span>
          {z.spousePalaceCross.length === 0 ? <span className="text-slate-400">无互见</span> : (
            <ul className="list-disc list-inside text-slate-400 space-y-0.5">{z.spousePalaceCross.map((item, i) => <li key={i}>{item}</li>)}</ul>
          )}
        </div>
        <div>
          <span className="text-slate-500 block mb-1">四化飞入互动</span>
          {z.sihuaInteraction.length === 0 ? <span className="text-slate-400">无显著飞化互动</span> : (
            <ul className="list-disc list-inside text-slate-400 space-y-0.5">{z.sihuaInteraction.map((item, i) => <li key={i}>{item}</li>)}</ul>
          )}
        </div>
      </div>

      {/* 深层合盘（R7） */}
      {deep && (
        <div className="border-t border-slate-800 pt-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-indigo-300 flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> 紫微深层合盘</span>
            <span className="text-lg font-bold text-indigo-300">{deep.score}<span className="text-xs text-slate-500">分</span></span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2 text-center">
            {[['感情缘', deep.dimensions.emotion, '#fb7185'], ['精神契合', deep.dimensions.spirit, '#c4b5fd'], ['财帛互动', deep.dimensions.wealth, '#fbbf24'], ['子嗣缘分', deep.dimensions.progeny, '#4ade80']].map(([label, v, color]) => (
              <div key={label as string} className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-2">
                <div className="text-[10px] text-slate-500">{label}</div>
                <div className="text-sm font-bold" style={{ color: color as string }}>{v}</div>
              </div>
            ))}
          </div>
          <SectionList title="命宫对调" items={deep.mingGongSwap} empty="双方命宫主星无互落" />
          <SectionList title="对宫互参" items={deep.crossPalace} empty="无明显互参" />
          <SectionList title="四化飞星交集" items={deep.sihuaIntersection} empty="无显著四化交集" />
          <SectionList title="同宫星曜碰撞" items={deep.starCollisions} empty="无同宫碰撞" />
          <SectionList title="福德/子女互参" items={deep.spiritChildren} empty="无显著互参" />
          <div className="mt-2 text-[10px] text-slate-500 leading-relaxed">
            {deep.basis.map((b, i) => <p key={i}>📜 {b}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}

function SectionList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div className="mb-2">
      <span className="text-slate-500 text-xs block mb-1">{title}</span>
      {items.length === 0 ? (
        <span className="text-slate-500 text-xs">{empty}</span>
      ) : (
        <ul className="list-disc list-inside text-xs text-slate-400 space-y-0.5">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
      )}
    </div>
  );
}

function QizhengCard({ result, person1, person2 }: { result: SynastryResult; person1: PersonForm; person2: PersonForm }) {
  const q = result.qizhengSynastry;
  if (!q) {
    return <p className="text-xs text-slate-500">七政四余排盘不可用（无法生成双盘），请检查出生时间/地点后重试。</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col md:flex-row gap-4 items-start">
        <HepanChartSVG result={result} />
        <div className="flex-1 flex flex-col gap-2 text-xs">
          <div className="grid grid-cols-3 gap-2 text-center">
            {[['吸引力', q.dimensions.attraction, '#f9a8d4'], ['和谐度', q.dimensions.harmony, '#4ade80'], ['成长性', q.dimensions.growth, '#38bdf8']].map(([label, v, color]) => (
              <div key={label as string} className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-2">
                <div className="text-[10px] text-slate-500">{label}</div>
                <div className="text-base font-bold" style={{ color: color as string }}>{v}</div>
              </div>
            ))}
          </div>
          <div className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-2">
            <span className="text-slate-500 block mb-1">命度主关系</span>
            <span className="text-slate-300">{q.mingDuRelation}</span>
          </div>
          <div className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-2">
            <span className="text-slate-500 block mb-1">命宫主关系</span>
            <span className="text-slate-300">{q.mingGongRelation}</span>
          </div>
          <div className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-2">
            <span className="text-slate-500 block mb-1">身度主对照</span>
            <span className="text-slate-300">{q.shenDuNote}</span>
          </div>
        </div>
      </div>
      <SectionList title="行星相位" items={q.aspects} empty="无显著相位" />
      <SectionList title="星曜入对方宫位" items={q.crossHouse} empty="无关键星曜互落" />
      <div className="mt-1 text-[10px] text-slate-500 leading-relaxed">
        {q.basis.map((b, i) => <p key={i}>📜 {b}</p>)}
      </div>
    </div>
  );
}
