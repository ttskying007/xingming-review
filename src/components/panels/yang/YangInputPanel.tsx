/**
 * 阳宅左侧浮动输入面板（阶段2 W4 瘦身：自 FengshuiYangPanel.tsx JSX 原样平移）
 * 底图视图 / 地址搜索 / 坐向 / 基本参数 / 流派 / 六亲 / 事件 / 户型 / 图层控制。
 * 交互式定向罗盘已迁至地图叠加层 YangLuopanOverlay（需求①），本面板仅保留坐向数字精调。
 * 面板私有 UI 状态（地址搜索、六亲成员映射、事件录入表单、折叠开关）随 JSX 下沉。
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Compass, ChevronDown, ChevronUp, RefreshCw, MapPin, Search, Ruler } from 'lucide-react';
import { TWENTY_FOUR_MOUNTAINS, SCHOOL_NAMES } from '../../../engine/fengshui/constants';
import type { FengshuiSchool, KinshipInfo, HistoricalEvent } from '../../../engine/fengshui/types';
import type { FamilyMember } from '../../../engine/fengshui/yang/residential_layout_engine';
import { zodiacOfYear } from '../../../utils/zodiac_cn'; // B2985：轻量纯工具直连，引擎链不再入面板首开
import FamilyMemberInput from '../../forms/FamilyMemberInput';
import LuopanFineTuneBar from '../../visualizations/LuopanFineTuneBar';
import { PRESET_FLOORPLANS } from '../../../data/preset_floorplans.ts';
import FloorPlanThumbnail from '../../visualizations/FloorPlanThumbnail';
import type { FloorPlan } from '../../../engine/fengshui/yang/floorplan_models.ts';
import {
  geocodeAddress, YANG_SCHOOLS_PRIMARY, YANG_SCHOOLS_SECONDARY, SCHOOL_DESC, EVENT_TYPES,
} from './yang_constants';

interface YangInputPanelProps {
  selectedPoint: [number, number] | null;
  setSelectedPoint: (p: [number, number]) => void;
  sitting: string;
  facing: string;
  /** B4072：八宅「门主灶」三要方向（可选；空串=未采集） */
  doorDirection: string;
  setDoorDirection: (v: string) => void;
  masterDirection: string;
  setMasterDirection: (v: string) => void;
  stoveDirection: string;
  setStoveDirection: (v: string) => void;
  degree: number;
  setDegree: (d: number) => void;
  onSittingChange: (s: string) => void;
  applyDegreeToSitting: (deg: number) => void;
  floor: number;
  setFloor: (n: number) => void;
  moveInYear: number;
  setMoveInYear: (n: number) => void;
  ownerBirthYear: number;
  setOwnerBirthYear: (n: number) => void;
  selectedSchools: FengshuiSchool[];
  toggleSchool: (s: FengshuiSchool) => void;
  kinshipInfo: KinshipInfo;
  setKinshipInfo: React.Dispatch<React.SetStateAction<KinshipInfo>>;
  historicalEvents: HistoricalEvent[];
  setHistoricalEvents: React.Dispatch<React.SetStateAction<HistoricalEvent[]>>;
  floorPlan: FloorPlan;
  setFloorPlan: React.Dispatch<React.SetStateAction<FloorPlan>>;
  onOpenFloorPlan: () => void;
  onOpenHouse3D: () => void;
  loading: boolean;
  hasReport: boolean;
  onAnalyze: () => void;
  onReset: () => void;
}

export default function YangInputPanel({
  selectedPoint, setSelectedPoint,
  sitting, facing, degree, setDegree, onSittingChange, applyDegreeToSitting,
  doorDirection, setDoorDirection, masterDirection, setMasterDirection,
  stoveDirection, setStoveDirection,
  floor, setFloor, moveInYear, setMoveInYear, ownerBirthYear, setOwnerBirthYear,
  selectedSchools, toggleSchool, kinshipInfo, setKinshipInfo,
  historicalEvents, setHistoricalEvents, floorPlan, setFloorPlan,
  onOpenFloorPlan, onOpenHouse3D, loading, hasReport, onAnalyze, onReset,
}: YangInputPanelProps) {
  const [addressQuery, setAddressQuery] = useState('');
  const [addressSearching, setAddressSearching] = useState(false);
  const [addressError, setAddressError] = useState('');
  const [geocodedName, setGeocodedName] = useState('');
  const [showKinship, setShowKinship] = useState(false);
  // 六亲动态成员列表（W3：与 HomeLayout 共用 FamilyMemberInput，按角色推导 kinshipInfo 属相）
  const [kinMembers, setKinMembers] = useState<FamilyMember[]>([]);
  // 未匹配到六亲槽位的成员角色（用于 UI 提示，避免静默丢弃）
  const [unmatchedKin, setUnmatchedKin] = useState<string[]>([]);
  const [showEvents, setShowEvents] = useState(false);
  const [newEventYear, setNewEventYear] = useState(2024);
  const [newEventDesc, setNewEventDesc] = useState('');
  const [newEventType, setNewEventType] = useState('结婚');
  const [showEventInput, setShowEventInput] = useState(false);
  const [showFloorPlanSection, setShowFloorPlanSection] = useState(false);

  // 成员角色 → 六亲属相映射（宅主/配偶/父/母/子女），保持 kinship 引擎入参不变
  useEffect(() => {
    if (kinMembers.length === 0) {
      setUnmatchedKin([]);
      setKinshipInfo(prev => Object.values(prev).some(v => v !== undefined) ? {} : prev);
      return;
    }
    const zodiacOf = (m: FamilyMember) => m.zodiac || zodiacOfYear(m.birthYear);
    const find = (re: RegExp) => kinMembers.find(m => re.test(m.role));
    const master = find(/宅主|户主|本人|自己/);
    const spouse = find(/配偶|妻|丈夫|老公|老婆|先生|太太|爱人/);
    const father = find(/父|爸|爹/);
    const mother = find(/母|妈|娘/);
    const children = kinMembers.filter(m => /[子女儿孩]/.test(m.role) && !/父|母|妻|爸|妈|婆|太/.test(m.role));
    const matched = new Set<FamilyMember>([master, spouse, father, mother, ...children].filter(Boolean) as FamilyMember[]);
    setUnmatchedKin(kinMembers.filter(m => !matched.has(m)).map(m => m.role || '(空角色)'));
    setKinshipInfo({
      masterZodiac: master ? zodiacOf(master) : undefined,
      spouseZodiac: spouse ? zodiacOf(spouse) : undefined,
      fatherZodiac: father ? zodiacOf(father) : undefined,
      motherZodiac: mother ? zodiacOf(mother) : undefined,
      childrenZodiacs: children.length > 0 ? children.map(zodiacOf) : undefined,
    });
  }, [kinMembers, setKinshipInfo]);

  const handleAddressSearch = useCallback(async () => {
    const q = addressQuery.trim();
    if (!q) return;
    setAddressSearching(true);
    setAddressError('');
    const result = await geocodeAddress(q);
    setAddressSearching(false);
    if (result) {
      setSelectedPoint([result.lat, result.lng]);
      setGeocodedName(result.displayName);
    } else {
      setAddressError('未找到该地址，请尝试更详细的描述');
    }
  }, [addressQuery, setSelectedPoint]);

  return (
    <div
      className="flex flex-col gap-2 p-3 rounded-xl overflow-y-auto"
      style={{ background: 'rgba(10,10,26,0.88)', backdropFilter: 'blur(8px)', border: '1px solid rgba(42,42,78,0.6)', width: 220, maxHeight: 'calc(100vh - 180px)' }}
    >
      <div>
        <label className="text-[10px] text-slate-400 block mb-1">地址搜索定位</label>
        <div className="flex gap-1">
          <input
            type="text"
            value={addressQuery}
            onChange={e => { setAddressQuery(e.target.value); setAddressError(''); }}
            onKeyDown={e => { if (e.key === 'Enter') handleAddressSearch(); }}
            placeholder="输入地址，如：北京故宫"
            className="flex-1 bg-[#1a1a2e] border border-[#2a2a4e] rounded-lg px-2 py-1 text-xs text-slate-200 focus:border-emerald-500/50 outline-none placeholder:text-slate-600"
          />
          <button
            onClick={handleAddressSearch}
            disabled={addressSearching || !addressQuery.trim()}
            className="px-2 py-1 rounded-lg bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs hover:bg-emerald-600/50 disabled:opacity-40 cursor-pointer transition-colors"
          >
            {addressSearching ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
          </button>
        </div>
        {addressError && <div className="text-[11px] text-red-400 mt-0.5">{addressError}</div>}
        {geocodedName && selectedPoint && (
          <div className="text-[11px] text-emerald-400 mt-0.5 truncate" title={geocodedName}>
            <MapPin className="w-3 h-3 inline mr-0.5" />{geocodedName.slice(0, 40)}
          </div>
        )}
      </div>

      <div>
        <label className="text-[10px] text-slate-400 block mb-1">坐向设置</label>
        <div className="grid grid-cols-2 gap-1.5 mb-1.5">
          <div>
            <label className="text-[11px] text-slate-500 block mb-0.5">坐山</label>
            <select
              value={sitting}
              onChange={e => onSittingChange(e.target.value)}
              className="w-full bg-[#1a1a2e] border border-[#2a2a4e] rounded-lg px-2 py-1 text-xs text-slate-200 focus:border-amber-500/50 outline-none"
            >
              {TWENTY_FOUR_MOUNTAINS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block mb-0.5">朝向</label>
            <div className="bg-[#1a1a2e] border border-[#2a2a4e] rounded-lg px-2 py-1 text-xs text-amber-300 font-medium">{facing}</div>
          </div>
        </div>
        {/* B4072：八宅「门主灶」三要方向（可选采集）—— 引擎此前从不产出这三个字段，
            八宅盘上永远只标门位。空选项 = 未采集（面板会提示，不静默）。 */}
        <div className="mt-1.5">
          <label className="text-[10px] text-slate-400 block mb-1">门主灶三要（可选）</label>
          <div className="grid grid-cols-3 gap-1">
            {([
              ['门位', doorDirection, setDoorDirection],
              ['主卧', masterDirection, setMasterDirection],
              ['灶位', stoveDirection, setStoveDirection],
            ] as const).map(([label, val, set]) => (
              <div key={label}>
                <label className="text-[11px] text-slate-500 block mb-0.5">{label}</label>
                <select
                  value={val}
                  onChange={(e) => set(e.target.value)}
                  className="w-full bg-[#1a1a2e] border border-[#2a2a4e] rounded-lg px-1 py-1 text-[10px] text-slate-200 focus:border-amber-500/50 outline-none"
                  data-testid={`yang-${label}-select`}
                >
                  <option value="">未采集</option>
                  {TWENTY_FOUR_MOUNTAINS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
        <div>
          <label className="text-[11px] text-slate-500">角度: {degree.toFixed(1)}°</label>
          <input
            type="range" min={0} max={360} step={0.5} value={degree}
            onChange={e => setDegree(Number(e.target.value))}
            className="w-full h-1 accent-amber-500"
          />
          <div className="mt-1">
            <LuopanFineTuneBar
              degree={degree}
              onChange={setDegree}
              onCommit={applyDegreeToSitting}
              mountainLabel={`坐${sitting}向${facing}`}
            />
          </div>
        </div>
      </div>

      <div>
        <label className="text-[10px] text-slate-400 block mb-1">基本参数</label>
        <div className="grid grid-cols-3 gap-1">
          <div>
            <label className="text-[11px] text-slate-500 block">楼层</label>
            <input type="number" value={floor} onChange={e => setFloor(Number(e.target.value))} min={1} max={99}
              className="w-full bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1.5 py-1 text-xs text-slate-200 focus:border-amber-500/50 outline-none" />
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block">入住年</label>
            <input type="number" value={moveInYear} onChange={e => setMoveInYear(Number(e.target.value))} min={1900} max={2100}
              className="w-full bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1.5 py-1 text-xs text-slate-200 focus:border-amber-500/50 outline-none" />
          </div>
          <div>
            <label className="text-[11px] text-slate-500 block">出生年</label>
            <input type="number" value={ownerBirthYear} onChange={e => setOwnerBirthYear(Number(e.target.value))} min={1900} max={2100}
              className="w-full bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1.5 py-1 text-xs text-slate-200 focus:border-amber-500/50 outline-none" />
          </div>
        </div>
      </div>

      <div>
        <label className="text-[10px] text-slate-400 block mb-1">分析流派</label>
        <div className="flex flex-wrap gap-1">
          {YANG_SCHOOLS_PRIMARY.map(school => (
            <button
              key={school}
              onClick={() => toggleSchool(school)}
              title={SCHOOL_DESC[school] || ''}
              className={`px-1.5 py-0.5 rounded-full text-[11px] transition-colors cursor-pointer ${
                selectedSchools.includes(school)
                  ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40'
                  : 'bg-[#1a1a2e] text-slate-400 border border-[#2a2a4e] hover:text-slate-300'
              }`}
            >
              {SCHOOL_NAMES[school] || school}
            </button>
          ))}
        </div>
        <div className="border-t border-[#2a2a4e] mt-1.5 pt-1">
          <span className="text-[11px] text-slate-500 block mb-0.5">其他流派</span>
          <div className="flex flex-wrap gap-1">
            {YANG_SCHOOLS_SECONDARY.map(school => (
              <button
                key={school}
                onClick={() => toggleSchool(school)}
                title={SCHOOL_DESC[school] || ''}
                className={`px-1.5 py-0.5 rounded-full text-[11px] transition-colors cursor-pointer ${
                  selectedSchools.includes(school)
                    ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40'
                    : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
                }`}
              >
                {SCHOOL_NAMES[school] || school}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 六亲属相折叠块 */}
      <div className="border-t border-[#2a2a4e] pt-2">
        <button
          onClick={() => setShowKinship(!showKinship)}
          className="flex items-center gap-1.5 text-[11px] text-amber-300 font-medium cursor-pointer hover:text-amber-200 w-full mb-1"
        >
          <span>👪 六亲属相</span>
          {showKinship ? <ChevronUp className="w-3 h-3 ml-auto" /> : <ChevronDown className="w-3 h-3 ml-auto" />}
        </button>
        {showKinship && (
          <div className="space-y-1">
            <FamilyMemberInput members={kinMembers} onChange={setKinMembers} defaultRole="宅主" />
            <p className="text-[11px] text-slate-600 leading-relaxed">
              角色含"宅主/配偶/父/母/子/女"将自动映射六亲属相参与流派推算
            </p>
            {(kinshipInfo.masterZodiac || kinshipInfo.spouseZodiac || kinshipInfo.fatherZodiac || kinshipInfo.motherZodiac || kinshipInfo.childrenZodiacs) && (
              <p className="text-[11px] text-amber-300/80">
                已识别：
                {kinshipInfo.masterZodiac ? `宅主属${kinshipInfo.masterZodiac} ` : ''}
                {kinshipInfo.spouseZodiac ? `配偶属${kinshipInfo.spouseZodiac} ` : ''}
                {kinshipInfo.fatherZodiac ? `父属${kinshipInfo.fatherZodiac} ` : ''}
                {kinshipInfo.motherZodiac ? `母属${kinshipInfo.motherZodiac} ` : ''}
                {kinshipInfo.childrenZodiacs ? `子女属${kinshipInfo.childrenZodiacs.join('、')}` : ''}
              </p>
            )}
            {unmatchedKin.length > 0 && (
              <p className="text-[11px] text-orange-400/80">
                ⚠ 未识别角色：{unmatchedKin.join('、')}（不参与六亲推算，请改为"宅主/配偶/父/母/子/女"等称谓）
              </p>
            )}
          </div>
        )}
      </div>

      {/* 已知事件折叠块 */}
      <div className="border-t border-[#2a2a4e] pt-2">
        <button
          onClick={() => setShowEvents(!showEvents)}
          className="flex items-center gap-1.5 text-[11px] text-amber-300 font-medium cursor-pointer hover:text-amber-200 w-full mb-1"
        >
          <span>📅 已知事件 ({historicalEvents.length})</span>
          {showEvents ? <ChevronUp className="w-3 h-3 ml-auto" /> : <ChevronDown className="w-3 h-3 ml-auto" />}
        </button>
        {showEvents && (
          <div className="space-y-1">
            {historicalEvents.map((ev, i) => (
              <div key={i} className="flex items-center gap-1 bg-[#12122a] rounded px-1.5 py-1">
                <span className="text-[11px] text-amber-400 font-medium shrink-0">{ev.year}</span>
                <span className="text-[11px] text-slate-400 shrink-0">[{ev.eventType}]</span>
                <span className="text-[11px] text-slate-300 truncate flex-1">{ev.description}</span>
                <button
                  onClick={() => setHistoricalEvents(prev => prev.filter((_, idx) => idx !== i))}
                  className="text-red-500/60 hover:text-red-400 text-[10px] cursor-pointer shrink-0"
                >✕</button>
              </div>
            ))}
            {showEventInput ? (
              <div className="space-y-1 border border-[#2a2a4e] rounded p-1.5">
                <div className="flex gap-1">
                  <input
                    type="number" value={newEventYear} onChange={e => setNewEventYear(Number(e.target.value))}
                    min={1900} max={2100} placeholder="年份"
                    className="w-14 bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1 py-0.5 text-[11px] text-slate-200 outline-none"
                  />
                  <select
                    value={newEventType} onChange={e => setNewEventType(e.target.value)}
                    className="flex-1 bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1 py-0.5 text-[11px] text-slate-200 outline-none"
                  >
                    {EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <input
                  type="text" value={newEventDesc} onChange={e => setNewEventDesc(e.target.value)}
                  placeholder="事件描述"
                  className="w-full bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1 py-0.5 text-[11px] text-slate-200 outline-none"
                />
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      if (newEventDesc.trim()) {
                        setHistoricalEvents(prev => [...prev, { year: newEventYear, description: newEventDesc.trim(), eventType: newEventType }]);
                        setNewEventDesc('');
                        setShowEventInput(false);
                      }
                    }}
                    className="flex-1 px-1 py-0.5 rounded bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-[11px] cursor-pointer hover:bg-emerald-600/50"
                  >添加</button>
                  <button
                    onClick={() => { setShowEventInput(false); setNewEventDesc(''); }}
                    className="px-1 py-0.5 rounded border border-[#2a2a4e] text-slate-400 text-[11px] cursor-pointer hover:bg-[#1a1a2e]"
                  >取消</button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowEventInput(true)}
                className="w-full px-1 py-0.5 rounded border border-dashed border-[#2a2a4e] text-slate-500 text-[11px] cursor-pointer hover:text-amber-300 hover:border-amber-500/30"
              >+ 添加事件</button>
            )}
          </div>
        )}
      </div>

      {/* 户型分析折叠块 */}
      <div className="border-t border-[#2a2a4e] pt-2">
        <button
          onClick={() => setShowFloorPlanSection(!showFloorPlanSection)}
          className="flex items-center gap-1.5 text-[11px] text-emerald-300 font-medium cursor-pointer hover:text-emerald-200 w-full mb-1"
        >
          <Ruler className="w-3 h-3" />
          <span>🏠 户型分析 ({floorPlan.rooms.length}间)</span>
          {showFloorPlanSection ? <ChevronUp className="w-3 h-3 ml-auto" /> : <ChevronDown className="w-3 h-3 ml-auto" />}
        </button>
        {showFloorPlanSection && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1">
              <label className="text-[11px] text-slate-500 shrink-0">模板</label>
              <select
                value={floorPlan.id}
                onChange={e => {
                  const tpl = PRESET_FLOORPLANS.find(p => p.id === e.target.value);
                  if (tpl) setFloorPlan(JSON.parse(JSON.stringify(tpl)));
                }}
                className="flex-1 bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1.5 py-1 text-[11px] text-slate-200 outline-none cursor-pointer"
              >
                {PRESET_FLOORPLANS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="text-[11px] text-slate-500">
              当前: {floorPlan.name} · {floorPlan.rooms.length}个房间 · 朝向{floorPlan.orientation}°
            </div>
            {/* 内联平面图预览：选中预设立即可见，点击可打开编辑器 */}
            <FloorPlanThumbnail
              floorPlan={floorPlan}
              height={180}
              onClick={onOpenFloorPlan}
            />
            <button
              onClick={onOpenFloorPlan}
              className="w-full flex items-center justify-center gap-1 px-2 py-1 rounded bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 text-[11px] hover:bg-emerald-600/30 cursor-pointer transition-colors"
            >
              <Ruler className="w-3 h-3" /> 打开户型编辑器
            </button>
            <button
              onClick={onOpenHouse3D}
              className="w-full flex items-center justify-center gap-1 px-2 py-1 rounded bg-cyan-600/20 border border-cyan-500/30 text-cyan-300 text-[11px] hover:bg-cyan-600/30 cursor-pointer transition-colors"
            >
              <Compass className="w-3 h-3" /> 3D 科技预览
            </button>
          </div>
        )}
      </div>

      <div className="flex gap-1.5">
        <button
          onClick={onAnalyze}
          disabled={loading}
          className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-amber-600/80 hover:bg-amber-600 text-white text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
        >
          {loading ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Compass className="w-3 h-3" />}
          {loading ? '分析中...' : '开始分析'}
        </button>
        {hasReport && (
          <button onClick={onReset} className="px-2 py-1.5 rounded-lg border border-[#2a2a4e] text-slate-400 text-xs hover:bg-[#1a1a2e] cursor-pointer">重置</button>
        )}
      </div>

      <div className="text-[11px] text-slate-500 border-t border-[#2a2a4e] pt-1.5 leading-relaxed">
        1. 点击地图选择阳宅位置<br />2. 设置坐向和参数<br />3. 点击"开始分析"<br />
        <span className="text-slate-600">视图模式与图层开关见顶部「视图·图层」抽屉</span>
      </div>
    </div>
  );
}
