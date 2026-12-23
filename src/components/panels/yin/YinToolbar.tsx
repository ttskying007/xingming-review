/**
 * 阴宅面板 · 左侧浮动工具栏（top-left 插槽）
 *
 * 从 FengshuiYinPanel 拆出（阶段1-11 面板拆分）：
 * 城市选择 / DEM 参数 / 网格精度 / 寻龙范围 / 视图模式 / 寻龙点穴按钮 /
 * 进度条 / 选中点信息 / 重置 / 手动修正录入 / 罗盘控制 / 操作提示。
 * 私有 UI 状态（罗盘控制折叠）内聚于本组件；bbox 联动等业务逻辑留在父级回调。
 *
 * P3（需求4）：
 * - 整体收起：收起态缩为 36px 竖排图标条，状态持久化 localStorage yin_toolbar_collapsed；
 * - 区块分组手风琴：基础（城市/名墓/DEM/网格/范围）+ 视图（视图模式/图层控制）+ 修正（手动修正/罗盘控制）；
 * - 宽度 220→260；基础组输入类双列 grid 缓解拥挤。
 */

import React, { useEffect, useRef, useState } from 'react';
import { MapPin, ChevronDown, ChevronUp, RefreshCw, Search, Navigation, Compass, Layers, PanelLeftClose, Pencil } from 'lucide-react';
import { zoomHintFor } from '../../visualizations/terrain_map/terrain_map_helpers';   // B4664：缩放门槛提示
import { Button } from '../../ui/button.tsx';
import { Input } from '../../ui/input.tsx';
import { Label } from '../../ui/label.tsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../../ui/dialog.tsx';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '../../ui/select.tsx';
import { CITY_PRESETS } from '../../../engine/fengshui/city_presets';
import { TOMB_PRESETS, getTombsByDynasty } from '../../../data/tomb_presets';
import { useFamilyTombStore } from '../../../stores/familyTombStore';
import type { DEMSourcePreference, DEMGridSize } from '../../../engine/fengshui/dem_client';
import ManualEditControls from './ManualEditControls';
import { OverlaySlot } from './OverlayLayout';
import { useLayerDisplayStore, LAYER_DISPLAY_CONFIGS, effectiveDensity } from '../../../stores/layerDisplayStore';
// G62b：罗盘盘色预置表（色块选择）

/** 与主面板一致的视图模式联合类型 */
export type YinViewMode = '2d' | 'enhanced' | 'satellite' | '3d' | '3d-dragon' | 'cesium3d';

/**
 * 图层分组全量开关配置（板块3b 阴宅可视化全量化）
 * key 必须与 TerrainMap layerGroupsRef 注册的图层组名严格一致，
 * 覆盖 useYinDerived 已算的全部叠加层（龙法/砂法/水法/穴法/理气/地图）。
 * B4666：删掉两个**没有任何渲染消费者**的开关（龙脉热力 / 明堂热力）——
 * 切换它们不会改变画布，属 B4372 同族「开关无内容」。
 * （`湖泊` 一度被误判为死开关：它在 `yin/layer_sync.ts` 里映射到 3D 的 water 层，属真消费者。）
 */
const LAYER_GROUPS: { group: string; items: { key: string; label: string; accent: string }[] }[] = [
  { group: '龙法', items: [
    { key: '龙脉', label: '龙脉线', accent: 'accent-emerald-500' },
    // B4726：DEM 脊/谷带（含洼地积水）独立开关——此前挂在「龙脉」组下，想关骨架只能连龙脉一起关
    { key: '脊谷', label: '脊/谷带', accent: 'accent-amber-600' },
    // B4727：洼地积水单独一个开关（与 3D `depressions` 对齐）
    { key: '洼地', label: '洼地积水', accent: 'accent-sky-600' },
    // B4754：标签去重（默认开）——关掉可看全部标签（截图/核对用）
    { key: '标注去重', label: '标签去重', accent: 'accent-slate-500' },
    { key: '寻龙', label: '入首龙', accent: 'accent-emerald-500' },
  ] },
  { group: '砂法', items: [
    { key: '砂手', label: '砂体', accent: 'accent-lime-500' },
    { key: '四象', label: '四象', accent: 'accent-lime-500' },
    { key: '朝案山', label: '案朝山', accent: 'accent-lime-500' },
  ] },
  { group: '水法', items: [
    { key: '水法', label: '元辰/随龙', accent: 'accent-blue-500' },
    { key: '河流', label: '河流', accent: 'accent-blue-500' },
    { key: '湖泊', label: '湖泊', accent: 'accent-cyan-500' },
    { key: '罗城', label: '水口罗城', accent: 'accent-sky-500' },
  ] },
  { group: '穴法', items: [
    { key: '穴位', label: '穴点热力', accent: 'accent-rose-500' },
    { key: '寻穴范围', label: '寻穴范围圈', accent: 'accent-amber-400' },
    { key: '明堂', label: '明堂', accent: 'accent-amber-500' },
  ] },
  { group: '理气', items: [
    { key: '黄泉九星', label: '黄泉/九星', accent: 'accent-red-500' },
    { key: '禄马贵人', label: '禄马贵人', accent: 'accent-purple-500' },
  ] },
  { group: '地图', items: [
    { key: '水系', label: '水系', accent: 'accent-sky-500' },
    { key: '道路', label: '道路', accent: 'accent-gray-500' },
    // B3290：人工地物 2D 图层（塔类/铁路/高建筑——此前只在 3D 与清单可见）
    { key: '铁路', label: '铁路', accent: 'accent-slate-500' },
    { key: '塔类', label: '塔类/风塔', accent: 'accent-cyan-500' },
    { key: '高建筑', label: '高建筑', accent: 'accent-pink-400' },
    // B4665：B4644 新加的 2D 桥梁层与「寻穴范围」此前**没有任何开关**（引擎图层有、界面无 ⇒ 只能全显）
    { key: '桥梁', label: '桥梁', accent: 'accent-cyan-400' },
    // B5635：2D 补的 5 个图层（形家/龙真伪/水文流向/风场/流动尾迹），此前只有 3D 有
    { key: '形家', label: '形家要素', accent: 'accent-violet-500' },
    { key: '龙真伪', label: '龙真伪角标', accent: 'accent-emerald-500' },
    { key: '水文流向', label: '水文流向(静态箭头)', accent: 'accent-sky-400' },
    { key: '风场', label: '风场(静态箭头)', accent: 'accent-cyan-400' },
    { key: '流动尾迹', label: '流动尾迹(静态虚线)', accent: 'accent-teal-300' },
    // B3302：影像识别结果叠加
    { key: '影像建筑', label: '影像建筑框', accent: 'accent-pink-300' },
    { key: '影像道路', label: '影像道路段', accent: 'accent-amber-400' },
    { key: '影像水缘', label: '影像水缘', accent: 'accent-cyan-300' },
    { key: '山体阴影', label: '山体阴影', accent: 'accent-slate-400' },
    { key: '标注', label: '标注', accent: 'accent-teal-500' },
  ] },
  // R10-5.2：热力分组（2D/3D/卫星3D 共用同一开关 key）
  { group: '热力', items: [
    { key: '穴场热力', label: '穴场热力', accent: 'accent-rose-500' },
  ] },
  // R15-T1.9：寻龙深化分组（1.4-1.8 引擎新特征，key 与 TerrainMap renderDragonDeepFeatures 注册名严格同名）
  { group: '寻龙深化', items: [
    { key: '出脉', label: '出脉三格', accent: 'accent-purple-500' },
    { key: '入首', label: '入首五格', accent: 'accent-purple-500' },
    { key: '星峰', label: '星峰九星', accent: 'accent-purple-500' },
    { key: '龙格', label: '龙之四格', accent: 'accent-purple-500' },
    { key: '三落', label: '三势三落', accent: 'accent-purple-500' },
    { key: '七要', label: '龙法七要', accent: 'accent-purple-500' },
    { key: '水口砂', label: '水口砂六类', accent: 'accent-purple-500' },
    { key: '官鬼禽曜', label: '官鬼禽曜', accent: 'accent-purple-500' },
  ] },
];

interface YinToolbarProps {
  selectedCity: string;
  onCityChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onLocateMe: () => void;
  resolution: number;
  setResolution: (n: number) => void;
  demSource: DEMSourcePreference;
  setDemSource: (s: DEMSourcePreference) => void;
  gridSize: DEMGridSize;
  setGridSize: (g: DEMGridSize) => void;
  searchRadiusKm: number;
  /** 切换寻龙范围（父级负责同步重算 bbox） */
  onSearchRadiusChange: (km: number) => void;
  /** B3287：范围模式（strict=严格圆内；prefer=圆内优先、可就近外扩） */
  searchRangeMode?: 'strict' | 'prefer';
  onSearchRangeModeChange?: (m: 'strict' | 'prefer') => void;
  /** B3312：粗 DEM 一键复评（范围档位下方 CTA；null=当前精度足够） */
  coarseDem?: { resolutionM: number; onRerunSmallerRange: () => void } | null;
  /** B3288：评估模式（对既有穴/坟评估——与寻穴同一计算链） */
  evaluateMode?: boolean;
  onEvaluateModeChange?: (v: boolean) => void;
  evaluateFacing?: number;
  onEvaluateFacingChange?: (deg: number) => void;
  viewMode: YinViewMode;
  setViewMode: (m: YinViewMode) => void;
  /** 是否已有完整 DEM（决定 3D 寻龙按钮可用性） */
  hasDem: boolean;
  loading: boolean;
  progress: { percent: number; message: string } | null;
  selectedPoint: [number, number] | null;
  bbox: [number, number, number, number] | null;
  hasReport: boolean;
  onStartAnalysis: () => void;
  onReset: () => void;
  /** 手动修正录入透传（ManualEditControls） */
  autoFacing?: number;
  autoEntry?: string;
  autoExit?: string;
  onCreateSkeleton: () => void;
  /**
   * B5099 —— **已移除 6 个「罗盘控制」prop**（`luopanLayers/setLuopanLayers/luopanOpacity/setLuopanOpacity/luopanSize/setLuopanSize`）。
   * 右侧罗盘浮层（`YinLuopanDock`）接手了「大小/层数/透明度/盘色」四项控制后，
   * 工具栏这边**只解构不使用**（8 个 prop 传进来一个都不读）——
   * 它让"工具栏有罗盘控制"这个印象一直成立，而参数实际是死的（B4781 死 prop 同族）。
   * 盘色两个见下方说明。
   */
  /** 形峦线稿风格（参考图复刻）：hand-drawn 手绘风 / vector 数字矢量风 / null 关闭 */
  sketchStyle: 'hand-drawn' | 'vector' | null;
  setSketchStyle: (s: 'hand-drawn' | 'vector' | null) => void;
  /**
   * 盘色（G62b）也已随罗盘控制一并移除：`YinLuopanDock` 负责切换，
   * 工具栏传进来同样**从未使用**。
   */
  layers: Record<string, boolean>;
  toggleLayer: (layer: string, visible: boolean) => void;
  /** R7-1: 历史名墓选择回调 */
  onTombSelect?: (tombId: string, coord: [number, number]) => void;
  /**
   * B5638 —— **经纬度直接输入**（用户 P0：点选会吸附网格，同一块地三次三个分，复现不了）。
   * 输入十进制经纬度后回车/点「定位」⇒ 设为选中点（父级同步 bbox 并居中）。
   */
  onCoordinatesEnter?: (lat: number, lng: number) => void;
}

/** P3 区块手风琴标题栏（基础/视图/修正三组共用） */
function SectionHeader({
  title, open, onToggle,
}: { title: string; open: boolean; onToggle: () => void }) {
  return (
    <Button
      onClick={onToggle}
      variant="ghost"
      className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-amber-300 w-full h-auto px-1 py-1"
    >
      <span>{title}</span>
      {open ? <ChevronUp className="w-3 h-3 ml-auto" /> : <ChevronDown className="w-3 h-3 ml-auto" />}
    </Button>
  );
}

/**
 * B1222：家族墓录入/管理弹窗（表单 + 列表删除）。
 * 独立子组件（不依赖父级回调）；坐标经纬度手输（v1），后续可接地图选点回填。
 */
function FamilyTombManageDialog() {
  const add = useFamilyTombStore(s => s.add);
  const remove = useFamilyTombStore(s => s.remove);
  const records = useFamilyTombStore(s => s.records);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', lat: '', lng: '', zuoShan: '', xiangShan: '', facingDeg: '', terrainDesc: '', verifyEvents: '' });
  const [err, setErr] = useState<string | null>(null);
  const setF = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = () => {
    const errMsg = add({
      name: form.name,
      coord: [Number(form.lat), Number(form.lng)],
      zuoShan: form.zuoShan || undefined,
      xiangShan: form.xiangShan || undefined,
      facingDeg: form.facingDeg ? Number(form.facingDeg) : undefined,
      terrainDesc: form.terrainDesc || undefined,
      verifyEvents: form.verifyEvents || undefined,
    });
    if (errMsg) { setErr(errMsg); return; }
    setErr(null);
    setForm({ name: '', lat: '', lng: '', zuoShan: '', xiangShan: '', facingDeg: '', terrainDesc: '', verifyEvents: '' });
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="w-full mt-1 text-xs border-[#2a2a4e] text-slate-300">＋录入家族墓</Button>
      </DialogTrigger>
      <DialogContent className="bg-[#0d0d1f] border-[#2a2a4e] text-slate-200 max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm">⛰ 家族墓真值录入</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-[11px] text-slate-400">墓名 *</Label><Input value={form.name} onChange={setF('name')} placeholder="如：李氏祖茔" className="bg-[#1a1a2e] border-[#2a2a4e]" /></div>
            <div className="grid grid-cols-2 gap-1">
              <div><Label className="text-[11px] text-slate-400">纬度 *</Label><Input value={form.lat} onChange={setF('lat')} placeholder="34.38" className="bg-[#1a1a2e] border-[#2a2a4e]" /></div>
              <div><Label className="text-[11px] text-slate-400">经度 *</Label><Input value={form.lng} onChange={setF('lng')} placeholder="109.27" className="bg-[#1a1a2e] border-[#2a2a4e]" /></div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div><Label className="text-[11px] text-slate-400">坐山（24山）</Label><Input value={form.zuoShan} onChange={setF('zuoShan')} placeholder="如：丁" className="bg-[#1a1a2e] border-[#2a2a4e]" /></div>
            <div><Label className="text-[11px] text-slate-400">向山（24山）</Label><Input value={form.xiangShan} onChange={setF('xiangShan')} placeholder="如：癸" className="bg-[#1a1a2e] border-[#2a2a4e]" /></div>
            <div><Label className="text-[11px] text-slate-400">度数（兜底）</Label><Input value={form.facingDeg} onChange={setF('facingDeg')} placeholder="15" className="bg-[#1a1a2e] border-[#2a2a4e]" /></div>
          </div>
          <div><Label className="text-[11px] text-slate-400">地形描述（来龙/砂水/明堂）</Label><Input value={form.terrainDesc} onChange={setF('terrainDesc')} className="bg-[#1a1a2e] border-[#2a2a4e]" /></div>
          <div><Label className="text-[11px] text-slate-400">应验事件自述（人工审计对照）</Label><Input value={form.verifyEvents} onChange={setF('verifyEvents')} className="bg-[#1a1a2e] border-[#2a2a4e]" /></div>
          {err && <div className="text-red-400">{err}</div>}
          <Button size="sm" className="w-full" onClick={submit}>保存</Button>
          {records.length > 0 && (
            <div className="pt-1 border-t border-[#2a2a4e]">
              <div className="text-[11px] text-slate-400 mb-1">已录入 {records.length} 座：</div>
              {records.map(r => (
                <div key={r.id} className="flex items-center justify-between py-0.5">
                  <span>{r.name}（{r.coord[0].toFixed(4)}, {r.coord[1].toFixed(4)}）</span>
                  <button className="text-red-400 hover:text-red-300" onClick={() => remove(r.id)}>删除</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function YinToolbar({
  selectedCity, onCityChange, onLocateMe,
  resolution, setResolution, demSource, setDemSource, gridSize, setGridSize,
  searchRadiusKm, onSearchRadiusChange, searchRangeMode, onSearchRangeModeChange, coarseDem, evaluateMode, onEvaluateModeChange, evaluateFacing, onEvaluateFacingChange, viewMode, setViewMode, hasDem,
  loading, progress, selectedPoint, bbox, hasReport, onStartAnalysis, onReset,
  autoFacing, autoEntry, autoExit, onCreateSkeleton,
  layers, toggleLayer,
  sketchStyle, setSketchStyle,
  onTombSelect,
  onCoordinatesEnter,
}: YinToolbarProps) {
  // 深度设计 M1：密度控制（layerDisplayStore）；滑块拖动高频触发 → 300ms debounce
  // （阶段六性能项：拖动过程仅同步本地展示值，停 300ms 才写入 store 触发图层重渲染）
  const setLayerDensity = useLayerDisplayStore((s) => s.setDensity);
  const densityDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setDensityDebounced = (key: string, pct: number) => {
    if (densityDebounceRef.current) clearTimeout(densityDebounceRef.current);
    densityDebounceRef.current = setTimeout(() => setLayerDensity(key, pct), 300);
  };
  const resetLayerDensities = useLayerDisplayStore((s) => s.resetAll);
  // 过峡/剥换手工开关 + 龙穴相关性过滤（用户反馈：数量太多，默认只显示与龙穴/龙脉相关的）
  const gorgeVisible = useLayerDisplayStore((s) => s.featureLayerVisible['过峡'] !== false);
  const peelVisible = useLayerDisplayStore((s) => s.featureLayerVisible['剥换'] !== false);
  const toggleFeatureLayer = useLayerDisplayStore((s) => s.toggleFeatureLayer);
  const gorgeRelatedOnly = useLayerDisplayStore((s) => s.relatedOnly['过峡'] !== false);
  const peelRelatedOnly = useLayerDisplayStore((s) => s.relatedOnly['剥换'] !== false);
  const setRelatedOnly = useLayerDisplayStore((s) => s.setRelatedOnly);
  // P3 整体收起（持久化；收起态缩为 36px 竖排图标条）
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('yin_toolbar_collapsed') === '1');
  // 密度滑块拖动草稿（阶段六 debounce：拖动中用本地值即时反馈，300ms 后落 store）
  const [densityDraft, setDensityDraft] = useState<Record<string, number>>({});
  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem('yin_toolbar_collapsed', c ? '0' : '1');
      return !c;
    });
  };
  // P3 区块手风琴（基础/视图/修正；默认展开，罗盘/图层子折叠保留原语义）
  const [showBaseGroup, setShowBaseGroup] = useState(true);
  const [showViewGroup, setShowViewGroup] = useState(true);
  const [showFixGroup, setShowFixGroup] = useState(true);
  // 历史名墓选择值（受控后每次选完重置回占位项）
  const [tombValue, setTombValue] = useState('');
  // B1222 家族墓：选择值 + store 记录（挂载时从 localStorage 恢复）
  const [familyTombValue, setFamilyTombValue] = useState('');
  const familyRecords = useFamilyTombStore(s => s.records);
  const hydrateFamilyTombs = useFamilyTombStore(s => s.hydrate);
  useEffect(() => { hydrateFamilyTombs(); }, [hydrateFamilyTombs]);
  // 罗盘控制折叠（私有 UI 状态）
  // R10-5.2：图层控制独立区块，默认展开
  const [showLayerControls, setShowLayerControls] = useState(true);

  const panelStyle = { background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', border: '1px solid rgba(42,42,78,0.6)' };

  // 收起态：36px 竖排图标条，点击展开
  if (collapsed) {
    return (
      <OverlaySlot slot="top-left" style={{ width: 36 }}>
        <div
          className="flex flex-col items-center gap-2 py-2 rounded-xl"
          style={panelStyle}
        >
          <Button onClick={toggleCollapsed} title="展开工具栏" variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-amber-300 hover:bg-[#1a1a2e]">
            <ChevronDown className="w-4 h-4" />
          </Button>
          <Button onClick={toggleCollapsed} title="数据输入（城市/DEM/网格/范围）" variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-amber-300 hover:bg-[#1a1a2e]">
            <MapPin className="w-4 h-4" />
          </Button>
          <Button onClick={toggleCollapsed} title="视图模式 / 图层控制" variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-amber-300 hover:bg-[#1a1a2e]">
            <Layers className="w-4 h-4" />
          </Button>
          <Button onClick={toggleCollapsed} title="寻龙点穴" variant="ghost" size="icon" className="h-7 w-7 text-amber-400/80 hover:text-amber-300 hover:bg-[#1a1a2e]">
            <Search className="w-4 h-4" />
          </Button>
          <Button onClick={toggleCollapsed} title="手动修正 / 罗盘控制" variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-amber-300 hover:bg-[#1a1a2e]">
            <Pencil className="w-4 h-4" />
          </Button>
          <Button onClick={toggleCollapsed} title="罗盘控制" variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-amber-300 hover:bg-[#1a1a2e]">
            <Compass className="w-4 h-4" />
          </Button>
        </div>
      </OverlaySlot>
    );
  }

  return (
    <OverlaySlot slot="top-left" style={{ width: 280 }}>
      <div
        className="flex flex-col gap-2 p-3 rounded-xl overflow-y-auto"
        style={{ ...panelStyle, maxHeight: '100%' }}
      >
        {/* P3 顶部标题栏：数据输入 + 整体收起 */}
        <div className="flex items-center justify-between shrink-0">
          <span className="text-xs font-medium text-slate-300 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            数据输入
          </span>
          <Button
            onClick={toggleCollapsed}
            title="收起工具栏"
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-slate-400 hover:text-amber-300 hover:bg-[#1a1a2e]"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </Button>
        </div>

        {/* ── 基础组：城市 / 历史名墓 / DEM / 网格 / 范围（输入类双列） ── */}
        <div className="border-t border-[#2a2a4e] pt-2">
          <SectionHeader title="基础数据" open={showBaseGroup} onToggle={() => setShowBaseGroup(!showBaseGroup)} />
          {showBaseGroup && (
            <div className="mt-1.5 space-y-2">
              {/* 城市选择器 */}
              <div>
                <label className="text-xs text-slate-400 block mb-1">选择城市</label>
                <div className="flex gap-1">
                  <Select
                    value={selectedCity}
                    onValueChange={(v) => onCityChange({ target: { value: v } } as React.ChangeEvent<HTMLSelectElement>)}
                  >
                    <SelectTrigger size="sm" className="flex-1 min-w-0 rounded-lg bg-[#1a1a2e] border-[#2a2a4e] text-xs text-slate-200">
                      <SelectValue placeholder="选择城市" />
                    </SelectTrigger>
                    <SelectContent>
                      {CITY_PRESETS.map(city => (
                        <SelectItem key={city.name} value={city.name}>
                          {city.province} - {city.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={onLocateMe}
                    title="定位当前位置"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0 rounded-lg bg-[#1a1a2e] border-[#2a2a4e] text-slate-400 hover:text-amber-400 hover:border-amber-500/40"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  步骤1: 选城市 → 步骤2: 点击地图选点分析
                </div>
              </div>

              {/* R7-1: 历史名墓快速选择器 */}
              {onTombSelect && (
                <div>
                  <label className="text-xs text-slate-400 block mb-1">🏛 历史名墓</label>
                  <Select
                    value={tombValue}
                    onValueChange={(v) => {
                      const tomb = TOMB_PRESETS.find(t => t.id === v);
                      if (tomb) {
                        onTombSelect(tomb.id, tomb.coord);
                      }
                      setTombValue(''); // 重置回占位项（支持重复选择同一名墓）
                    }}
                  >
                    <SelectTrigger size="sm" className="w-full rounded-lg bg-[#1a1a2e] border-[#2a2a4e] text-xs text-slate-200">
                      <SelectValue placeholder="选择历史名墓…" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(getTombsByDynasty()).map(([dynasty, tombs]) => (
                        <SelectGroup key={dynasty}>
                          <SelectLabel>{dynasty}</SelectLabel>
                          {tombs.map(t => (
                            <SelectItem key={t.id} value={t.id}>{t.name}（{t.occupant}）</SelectItem>
                          ))}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    选名墓 → 自动定位并触发寻龙
                  </div>
                </div>
              )}

              {/* B1222: 家族墓录入与快速选择（用户真值通道） */}
              {onTombSelect && (
                <div>
                  <label className="text-xs text-slate-400 block mb-1">⛰ 家族墓</label>
                  <Select
                    value={familyTombValue}
                    onValueChange={(v) => {
                      const rec = familyRecords.find(r => r.id === v);
                      if (rec) onTombSelect(`family_${rec.id}`, rec.coord);
                      setFamilyTombValue('');
                    }}
                  >
                    <SelectTrigger size="sm" className="w-full rounded-lg bg-[#1a1a2e] border-[#2a2a4e] text-xs text-slate-200">
                      <SelectValue placeholder={familyRecords.length ? '选择家族墓…' : '尚未录入家族墓'} />
                    </SelectTrigger>
                    <SelectContent>
                      {familyRecords.map(r => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}（{r.zuoShan && r.xiangShan ? `${r.zuoShan}山${r.xiangShan}向` : Number.isFinite(Number(r.facingDeg)) ? `${Math.round(Number(r.facingDeg))}°` : '无坐向'}）
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FamilyTombManageDialog />
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    选家族墓 → 定位寻龙（真值对比用）
                  </div>
                </div>
              )}

              {/* 分辨率选择 */}
              <div>
                <label className="text-xs text-slate-400 block mb-1">DEM 分辨率</label>
                <Select value={String(resolution)} onValueChange={(v) => setResolution(Number(v))}>
                  <SelectTrigger size="sm" className="w-full rounded-lg bg-[#1a1a2e] border-[#2a2a4e] text-xs text-slate-200">
                    <SelectValue placeholder="选择分辨率" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="30">30米 (精细)</SelectItem>
                    <SelectItem value="90">90米 (标准)</SelectItem>
                    <SelectItem value="250">250米 (快速)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* DEM 数据源选择 */}
              <div>
                <label className="text-xs text-slate-400 block mb-1">DEM 数据源</label>
                <Select value={demSource} onValueChange={(v) => setDemSource(v as DEMSourcePreference)}>
                  <SelectTrigger size="sm" className="w-full rounded-lg bg-[#1a1a2e] border-[#2a2a4e] text-xs text-slate-200">
                    <SelectValue placeholder="选择数据源" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">自动（多源优先）</SelectItem>
                    <SelectItem value="highres">高精度（GLO-30）</SelectItem>
                    <SelectItem value="standard">标准（Terrarium）</SelectItem>
                    <SelectItem value="synthetic">合成地形（离线）</SelectItem>
                  </SelectContent>
                </Select>
                {/* B5639：把"选源到底意味着什么"写明——多源竞速 vs 钉死单源 */}
                <div className="text-[10px] text-slate-500 mt-1 leading-tight">
                  自动＝多源竞速（快者胜，结果面板显示实际源）；<b className="text-slate-400">高精度＝只走 GLO-30</b>
                  （超时/失败才降级，并在结果里标注降级）。
                </div>
              </div>

              {/* 网格精度选择 */}
              <div>
                <label className="text-xs text-slate-400 block mb-1">网格精度</label>
                <div className="flex gap-1">
                  <Button
                    onClick={() => setGridSize('standard')}
                    variant="outline"
                    className={`flex-1 px-2 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                      gridSize === 'standard'
                        ? 'bg-amber-600/30 text-amber-300 border-amber-500/40 hover:bg-amber-600/30 hover:text-amber-300'
                        : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                    }`}
                  >
                    标准 100×100
                  </Button>
                  <Button
                    onClick={() => setGridSize('hd')}
                    variant="outline"
                    className={`flex-1 px-2 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                      gridSize === 'hd'
                        ? 'bg-amber-600/30 text-amber-300 border-amber-500/40 hover:bg-amber-600/30 hover:text-amber-300'
                        : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                    }`}
                  >
                    高清 200×200
                  </Button>
                </div>
                {gridSize === 'hd' && (
                  <div className="text-[11px] text-amber-400/60 mt-0.5">
                    ⚠ 高清模式请求更多数据，耗时较长
                  </div>
                )}
              </div>

              {/* 寻龙范围（bbox 半宽）：古法“寻龙看祖宗，点穴看入首”，小范围精点穴、大范围追祖山 */}
              <div>
                <label className="text-xs text-slate-400 block mb-1">寻龙范围（以选点为中心）</label>
                <div className="flex gap-1">
                  {([
                    { km: 2.5, label: '5km', hint: '近穴场' },
                    { km: 5, label: '10km', hint: '少祖山' },
                    { km: 10, label: '20km', hint: '祖山' },
                    { km: 20, label: '40km', hint: '干龙' },
                  ] as const).map(opt => (
                    <Button
                      key={opt.km}
                      onClick={() => onSearchRadiusChange(opt.km)}
                      variant="outline"
                      className={`flex-1 px-1 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                        searchRadiusKm === opt.km
                          ? 'bg-amber-600/30 text-amber-300 border-amber-500/40 hover:bg-amber-600/30 hover:text-amber-300'
                          : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                      }`}
                      title={`边长约${opt.label}，对应${opt.hint}尺度`}
                    >
                      {opt.label}<span className="block text-[11px] opacity-70">{opt.hint}</span>
                    </Button>
                  ))}
                </div>
                {/* B3311：范围档位精度提示（分析前即知有效分辨率——30m 档受 256 网格上限约束） */}
                {(() => {
                  const spanKm = searchRadiusKm * 2;
                  const effM = Math.round((spanKm * 1000) / 256);
                  const fine = effM <= 30;
                  return (
                    <div className={`text-[11px] mt-0.5 ${fine ? 'text-emerald-400/70' : 'text-amber-400/75'}`}>
                      {/**
                        * B5007 —— 这是**估算**，必须写明假设（旧文案读起来像实测值）。
                        * 实测（秦始皇陵 10km 档 = 20km 跨度）：文案按 256 网格算 **78m**，
                        * 而真实 DEM 是 **198×198 ⇒ 101m**（粗 23%）。差在"瓦片档位"不在公式。
                        * ⇒ 文案补一句"按 256 网格估算"，避免用户把 78 当成实际值去反推。
                        */}
                      {fine
                        ? `≈ 有效 ${effM}m/格（按 ${spanKm}km 范围 ÷ 256 网格估算）`
                        : `≈ 有效 ${effM}m/格（按 ${spanKm}km ÷ 256 估算，实测可能更粗；>30m：小尺度点穴建议选 5km 档，或上传 ≤10m DEM）`}
                    </div>
                  );
                })()}
                {/* B3312：粗 DEM 一键复评（结果面板右侧被龙脉清单覆盖，CTA 置于工具栏保证可点） */}
                {coarseDem && (
                  <button
                    type="button"
                    onClick={coarseDem.onRerunSmallerRange}
                    className="mt-1 w-full rounded-lg border border-amber-500/50 bg-amber-600/20 px-2 py-1 text-[11px] text-amber-200 hover:bg-amber-600/35 transition-colors"
                    title={`当前约 ${coarseDem.resolutionM}m/格；以 5km 范围（≈20m/格）原地复评同一穴位`}
                  >
                    ↺ 缩小到 5km 并复评（当前 {coarseDem.resolutionM}m → ≈20m/格）
                  </button>
                )}
                {/* B3287：范围模式（用户需求④「限定范围寻穴 / 尽量靠近范围」） */}
                <div className="mt-1.5">
                  <label className="text-xs text-slate-400 block mb-1">范围模式</label>
                  <div className="flex gap-1">
                    {([
                      { m: 'strict' as const, label: '严格限定', hint: '只在范围内取穴' },
                      { m: 'prefer' as const, label: '范围优先', hint: '无合格穴则就近外扩' },
                    ]).map(opt => (
                      <Button
                        key={opt.m}
                        onClick={() => onSearchRangeModeChange?.(opt.m)}
                        variant="outline"
                        className={`flex-1 px-1 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                          (searchRangeMode ?? 'strict') === opt.m
                            ? 'bg-sky-600/30 text-sky-300 border-sky-500/40 hover:bg-sky-600/30 hover:text-sky-300'
                            : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                        }`}
                        title={opt.hint}
                      >
                        {opt.label}<span className="block text-[11px] opacity-70">{opt.hint}</span>
                      </Button>
                    ))}
                  </div>
                  <div className="text-[11px] text-slate-500/80 mt-0.5 leading-snug">
                    {{
                      strict: '严格限定：龙穴候选仅在圆内选取（龙脉仍可超范围追远）',
                      prefer: '范围优先：圆内无合格穴时就近外扩，出界距离与扣分在结果中透明展示',
                    }[searchRangeMode ?? 'strict'] ?? ''}
                  </div>
                  <div className="text-[10px] text-slate-500/70 mt-0.5 leading-snug">
                    范围界定：以「当前选点」为圆心、上方寻龙范围半宽为半径画圆（地图上琥珀实线=严格 / 天蓝虚线=范围优先）。<br />
                    改范围：点上方 5/10/20/40km 按钮；改圆心：在地图上点击新位置。<br />
                    自定义矩形区域：<b>Shift + 拖拽</b> 框选（框选后会以框中心为选点并重算 DEM 范围）。
                  </div>
                </div>
                {/* B3288：评估模式（既有穴/坟评估——与寻龙点穴同一计算链） */}
                <div className="mt-1.5">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!evaluateMode}
                      onChange={(e) => onEvaluateModeChange?.(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span className="text-xs text-slate-300">评估模式</span>
                    <span className="text-[11px] text-slate-500">（评估既有穴位/坟墓是否合理）</span>
                  </label>
                  {evaluateMode && (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">既有朝向</span>
                      <input
                        type="number"
                        min={0}
                        max={359}
                        value={evaluateFacing ?? 180}
                        onChange={(e) => onEvaluateFacingChange?.(Number(e.target.value))}
                        className="w-16 px-1 py-0.5 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-xs text-slate-200"
                      />
                      <span className="text-[11px] text-slate-500">度（0=北；留空按朝南）</span>
                    </div>
                  )}
                  {evaluateMode && (
                    <div className="mt-1 text-[10px] text-slate-500/80 leading-snug">
                      操作：① 勾选评估模式 → ② 在地图上点击/拖拽到<b>既有穴位或坟墓位置</b>（也可用「历史名墓」下拉直选）→ ③ 填写该坟/穴的实际朝向 → ④ 点「🐲 寻龙」或「开始分析」运行。<br />
                      评估与寻穴<b>同一套</b>龙脉/砂水/穴场/外煞计算链：输出「合用/基本合用/欠佳/不合用」+ 五维评分 + 距最近龙脉 + 冲煞清单 + 优化建议（含朝向优选）。<br />
                      只标位置不填朝向也可跑（缺省朝南 180°），但结论中的「向」维度会失准。
                    </div>
                  )}
                </div>
                {searchRadiusKm >= 10 && gridSize !== 'hd' && (
                  <div className="text-[11px] text-amber-400/60 mt-0.5">
                    ⚠ 大范围建议切换“高清 200×200”网格，否则单格约{Math.round(searchRadiusKm * 2000 / 100)}m，龙脉细节会变粗
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── 视图组：视图模式 / 图层控制 ── */}
        <div className="border-t border-[#2a2a4e] pt-2">
          <SectionHeader title="视图" open={showViewGroup} onToggle={() => setShowViewGroup(!showViewGroup)} />
          {showViewGroup && (
            <div className="mt-1.5 space-y-2">
              {/* 视图模式切换 */}
              <div>
                <label className="text-xs text-slate-400 block mb-1">视图模式</label>
                <div className="grid grid-cols-3 gap-1">
                  <Button
                    onClick={() => setViewMode('2d')}
                    variant="outline"
                    className={`w-full flex items-center justify-center gap-1 px-1 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                      viewMode === '2d'
                        ? 'bg-amber-600/30 text-amber-300 border-amber-500/40 hover:bg-amber-600/30 hover:text-amber-300'
                        : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                    }`}
                  >
                    🗺️ 2D
                  </Button>
                  <Button
                    onClick={() => setViewMode('enhanced')}
                    variant="outline"
                    className={`w-full flex items-center justify-center gap-1 px-1 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                      viewMode === 'enhanced'
                        ? 'bg-amber-600/30 text-amber-300 border-amber-500/40 hover:bg-amber-600/30 hover:text-amber-300'
                        : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                    }`}
                  >
                    🏔️ 增强
                  </Button>
                  <Button
                    onClick={() => setViewMode('satellite')}
                    variant="outline"
                    className={`w-full flex items-center justify-center gap-1 px-1 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                      viewMode === 'satellite'
                        ? 'bg-amber-600/30 text-amber-300 border-amber-500/40 hover:bg-amber-600/30 hover:text-amber-300'
                        : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                    }`}
                  >
                    🛰️ 卫星
                  </Button>
                  <Button
                    onClick={() => setViewMode('3d')}
                    variant="outline"
                    title="简易 3D 地形视图（无寻龙点穴场景；寻龙分析请用「🐲 寻龙」）"
                    className={`w-full flex items-center justify-center gap-1 px-1 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                      viewMode === '3d'
                        ? 'bg-amber-600/30 text-amber-300 border-amber-500/40 hover:bg-amber-600/30 hover:text-amber-300'
                        : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                    }`}
                  >
                    🌐 3D
                  </Button>
                  <Button
                    onClick={() => setViewMode('3d-dragon')}
                    disabled={!hasDem}
                    variant="outline"
                    className={`w-full flex items-center justify-center gap-1 px-1 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                      viewMode === '3d-dragon'
                        ? 'bg-red-600/30 text-red-300 border-red-500/40 hover:bg-red-600/30 hover:text-red-300'
                        : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                    }`}
                    title={hasDem ? '3D寻龙点穴场景（阴宅五要素主视图：向量场/水系/道路/地形/标注）' : '需先进行寻龙点穴分析'}
                  >
                    🐲 寻龙
                  </Button>
                  <Button
                    onClick={() => setViewMode('cesium3d')}
                    variant="outline"
                    className={`w-full flex items-center justify-center gap-1 px-1 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                      viewMode === 'cesium3d'
                        ? 'bg-sky-600/30 text-sky-300 border-sky-500/40 hover:bg-sky-600/30 hover:text-sky-300'
                        : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                    }`}
                    title="Cesium 卫星影像 3D 地球（Google Earth 级效果）"
                  >
                    🌏 卫星3D
                  </Button>
                </div>
                {/* 形峦线稿风格（参考图复刻）：手绘风/矢量风/关闭 */}
                <div className="mt-2">
                  <label className="text-xs text-slate-400 block mb-1">形峦线稿风格</label>
                  <div className="grid grid-cols-3 gap-1">
                    {([['hand-drawn', '🖌️ 手绘', '细黄/白线、红点、半透明毛笔感（参考图风格）'], ['vector', '📐 矢量', '数字矢量风（朱红龙脉、实线标注）'], [null, '🚫 关闭', '不叠加形峦线稿']] as const).map(([val, label, tip]) => (
                      <Button
                        key={String(val)}
                        onClick={() => setSketchStyle(val)}
                        variant="outline"
                        title={tip}
                        className={`w-full flex items-center justify-center gap-1 px-1 py-1.5 h-auto rounded-lg text-xs transition-colors ${
                          sketchStyle === val
                            ? 'bg-emerald-600/30 text-emerald-300 border-emerald-500/40 hover:bg-emerald-600/30 hover:text-emerald-300'
                            : 'bg-[#1a1a2e] text-slate-400 border-[#2a2a4e] hover:text-slate-200 hover:bg-[#1a1a2e]'
                        }`}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    2D/卫星/卫星3D 同步显示（线稿贴地形，可旋转查看）
                  </div>
                </div>
                {viewMode === 'enhanced' && (
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    等高线 + 山体阴影（需DEM数据）
                  </div>
                )}
                {viewMode === 'satellite' && (
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Esri卫星影像图层
                  </div>
                )}
                {viewMode === '3d' && (
                  <div className="text-[11px] text-amber-400/60 mt-0.5">
                    🌐 WebGL 3D地形（MapLibre GL JS）
                  </div>
                )}
                {viewMode === '3d-dragon' && (
                  <div className="text-[11px] text-red-400/80 mt-0.5">
                    🐲 Three.js 寻龙点穴 3D 场景
                  </div>
                )}
                {viewMode === 'cesium3d' && (
                  <div className="text-[11px] text-sky-400/80 mt-0.5">
                    🌏 Cesium 卫星影像 3D（首次加载约 10MB，龙脉/穴位自动叠加）
                  </div>
                )}
              </div>

              {/* R10-5.2：图层控制独立区块（默认展开） */}
              <div>
                <Button
                  onClick={() => setShowLayerControls(!showLayerControls)}
                  variant="ghost"
                  className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-amber-300 w-full h-auto px-1 py-1"
                >
                  <Layers className="w-3.5 h-3.5 text-sky-400" />
                  <span>图层控制</span>
                  {showLayerControls ? <ChevronUp className="w-3 h-3 ml-auto" /> : <ChevronDown className="w-3 h-3 ml-auto" />}
                </Button>
                {showLayerControls && (
                  <div className="mt-1.5 space-y-1.5">
                    {LAYER_GROUPS.map(({ group, items }) => (
                      <div key={group}>
                        <div className="text-[11px] text-slate-500 mb-0.5">{group}</div>
                        <div className="grid grid-cols-2 gap-x-1 gap-y-0.5">
                          {items.map(({ key, label, accent }) => {
                            const cfg = LAYER_DISPLAY_CONFIGS[key];
                            const density = densityDraft[key] ?? effectiveDensity(key);
                            return (
                              <div key={key} className="flex flex-col gap-0.5">
                                <label className="flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={layers[key] !== false}
                                    onChange={e => toggleLayer(key, e.target.checked)}
                                    className={accent}
                                  />
                                  <span className="truncate">{label}</span>
                                  {cfg?.badge === 'independent' && (
                                    <span title="与穴位无关的独立要素，默认低密度显示" className="text-[11px] text-slate-500">独立</span>
                                  )}
                                  {/* B4664：把"缩放门槛"说出来——否则缩放后图层消失会被当成"画丢了" */}
                                  {zoomHintFor(key) && (
                                    <span
                                      title={`缩放到 ${zoomHintFor(key).slice(2)} 级以上才显示（防遮挡）`}
                                      className="text-[11px] text-slate-500"
                                      data-testid={`yin-zoom-hint-${key}`}
                                    >{zoomHintFor(key)}</span>
                                  )}
                                </label>
                                {/* 深度设计：密度滑块（大量要素图层支持按评分优先级显示比例） */}
                                {cfg?.densityAdjustable && (
                                  <div className="flex items-center gap-1 pl-4">
                                    <input
                                      type="range"
                                      min={0} max={100} step={5}
                                      value={density}
                                      onChange={e => {
                                        const v = Number(e.target.value);
                                        setDensityDraft({ ...densityDraft, [key]: v });
                                        setDensityDebounced(key, v);
                                      }}
                                      className="w-full h-1 accent-amber-500 cursor-pointer"
                                      title={`${label}显示密度：按评分优先级保留 top ${density}%`}
                                    />
                                    <span className="text-[11px] text-slate-500 w-8 text-right tabular-nums whitespace-nowrap">{density}%</span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    {/* 过峡/剥换手工开关（用户反馈：数量太多——默认仅显示与龙穴/龙脉相关的） */}
                    <div className="border-t border-theme/40 pt-1 mt-1">
                      <div className="text-[11px] text-slate-500 mb-0.5">过峡 / 剖换</div>
                      {([
                        { key: '过峡', label: '过峡标记', visible: gorgeVisible, related: gorgeRelatedOnly },
                        { key: '剥换', label: '剖换标记', visible: peelVisible, related: peelRelatedOnly },
                      ] as const).map(({ key, label, visible, related }) => (
                        <div key={key} className="flex items-center gap-1.5 py-0.5">
                          <label className="flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer w-20 shrink-0">
                            <input
                              type="checkbox"
                              checked={visible}
                              onChange={e => toggleFeatureLayer(key, e.target.checked)}
                              className="accent-emerald-500"
                            />
                            <span>{label}</span>
                          </label>
                          <label
                            className={`flex items-center gap-1 text-[10px] cursor-pointer ${related ? 'text-amber-300' : 'text-slate-500'}`}
                            title={related ? '仅显示主脉归属/距穴≤3km/高相关性的标记' : '显示全部标记（数量可能很多）'}
                          >
                            <input
                              type="checkbox"
                              checked={related}
                              onChange={e => setRelatedOnly(key, e.target.checked)}
                              className="accent-amber-500"
                            />
                            仅龙穴相关
                          </label>
                          <input
                            type="range" min={0} max={100} step={5}
                            value={densityDraft[key] ?? effectiveDensity(key)}
                            onChange={e => {
                              const v = Number(e.target.value);
                              setDensityDraft({ ...densityDraft, [key]: v });
                              setDensityDebounced(key, v);
                            }}
                            className="w-full h-1 accent-amber-500 cursor-pointer"
                            title={`${key}显示密度`}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end pt-0.5">
                      <button
                        type="button"
                        onClick={() => { resetLayerDensities(); setDensityDraft({}); if (densityDebounceRef.current) clearTimeout(densityDebounceRef.current); }}
                        className="text-[10px] text-slate-500 hover:text-amber-300 underline"
                      >
                        恢复密度默认
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 寻龙点穴按钮 */}
        <Button
          onClick={onStartAnalysis}
          disabled={!selectedPoint || loading}
          // B2659：未选点时给悬浮原因提示（B2652 实机复检发现普通地图点选只 setSelectedPoint+setBbox，
          // 新用户不知需点此按钮触发分析——disabled 无解释是 UI 盲点）
          title={!selectedPoint ? '请先在地图上点击选点，再点此触发寻龙点穴分析' : loading ? '分析进行中…' : '开始寻龙点穴分析'}
          className="flex items-center justify-center gap-1.5 px-3 py-2 h-auto rounded-lg bg-amber-600/80 hover:bg-amber-600 text-white text-xs font-medium transition-colors"
        >
          {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          {loading ? '分析中...' : '寻龙点穴'}
        </Button>

        {/* 进度条 */}
        {loading && progress && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-slate-400 truncate max-w-[130px]">{progress.message}</span>
              <span className="text-[11px] text-amber-400 font-mono">{Math.round(progress.percent)}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300 ease-out"
                style={{
                  width: `${progress.percent}%`,
                  backgroundColor: progress.percent >= 100 ? '#4CAF50' : '#f59e0b',
                }}
              />
            </div>
          </div>
        )}

        {/* 选中点信息 + 经纬度输入（B5638：点选会吸附到网格，手输才可复现） */}
        <div className="text-[11px] text-slate-400 border-t border-[#2a2a4e] pt-2">
          <div className="flex items-center gap-1 mb-1">
            <MapPin className="w-3 h-3 text-amber-400" />
            <span className="text-slate-300">选中中心</span>
            {selectedPoint && (
              <span className="ml-auto font-mono text-slate-500">
                {selectedPoint[0].toFixed(4)}°N, {selectedPoint[1].toFixed(4)}°E
              </span>
            )}
          </div>
          <div className="flex items-center gap-1" data-testid="yin-coord-input">
            <input
              type="number" step="0.0001" inputMode="decimal" placeholder="纬度 lat"
              defaultValue={selectedPoint ? Number(selectedPoint[0].toFixed(4)) : ''}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || !onCoordinatesEnter) return;
                const lat = Number((e.target as HTMLInputElement).value);
                const lngEl = (e.currentTarget.parentElement as HTMLElement | null)?.querySelector('input[data-role="lng"]') as HTMLInputElement | null;
                const lng = Number(lngEl?.value ?? NaN);
                if (Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180) onCoordinatesEnter(lat, lng);
              }}
              className="w-[76px] bg-slate-900/70 border border-[#2a2a4e] rounded px-1 py-0.5 font-mono text-[11px] text-slate-200"
              aria-label="纬度"
            />
            <input
              type="number" step="0.0001" inputMode="decimal" placeholder="经度 lng" data-role="lng"
              defaultValue={selectedPoint ? Number(selectedPoint[1].toFixed(4)) : ''}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || !onCoordinatesEnter) return;
                const lng = Number((e.target as HTMLInputElement).value);
                const latEl = (e.currentTarget.parentElement as HTMLElement | null)?.querySelector('input[aria-label="纬度"]') as HTMLInputElement | null;
                const lat = Number(latEl?.value ?? NaN);
                if (Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180) onCoordinatesEnter(lat, lng);
              }}
              className="w-[82px] bg-slate-900/70 border border-[#2a2a4e] rounded px-1 py-0.5 font-mono text-[11px] text-slate-200"
              aria-label="经度"
            />
            <button
              type="button"
              className="px-1.5 py-0.5 rounded bg-amber-600/70 hover:bg-amber-600 text-white text-[10px]"
              onClick={() => {
                if (!onCoordinatesEnter) return;
                const root = document.querySelector('[data-testid="yin-coord-input"]') as HTMLElement | null;
                const lat = Number((root?.querySelector('input[aria-label="纬度"]') as HTMLInputElement | null)?.value ?? NaN);
                const lng = Number((root?.querySelector('input[aria-label="经度"]') as HTMLInputElement | null)?.value ?? NaN);
                if (Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180) onCoordinatesEnter(lat, lng);
              }}
              title="按输入经纬度定位（回车同效）"
            >
              定位
            </button>
          </div>
          {/* 半径/范围：用户 P0 要求"显示当前点的坐标和半径" */}
          <div className="text-[11px] text-slate-500 mt-1" data-testid="yin-radius-info">
            寻龙半径 {searchRadiusKm}km
            {bbox && (
              <span className="ml-1">
                · 框 {((bbox[2] - bbox[0]) * 111).toFixed(1)}×{((bbox[3] - bbox[1]) * 111).toFixed(1)}km
              </span>
            )}
          </div>
        </div>

        {/* 重置按钮 */}
        {hasReport && (
          <Button
            onClick={onReset}
            variant="outline"
            className="px-2 py-1 h-auto rounded-lg border-[#2a2a4e] text-slate-400 text-xs hover:bg-[#1a1a2e]"
          >
            重置
          </Button>
        )}

        {/* ── 修正组：手动修正 / 罗盘控制 ── */}
        <div className="border-t border-[#2a2a4e] pt-2">
          <SectionHeader title="修正" open={showFixGroup} onToggle={() => setShowFixGroup(!showFixGroup)} />
          {showFixGroup && (
            <div className="mt-1.5 space-y-2">
              {/* 手动修正录入（阶段一） */}
              <ManualEditControls
                hasReport={hasReport}
                autoFacing={autoFacing}
                autoEntry={autoEntry}
                autoExit={autoExit}
                onCreateSkeleton={onCreateSkeleton}
              />

              {/* 罗盘控制 已移至右侧浮层（YinLuopanDock）——A11：消除重复冲突 */}
              <div className="px-1 py-1.5 text-[10px] text-slate-500 italic">
                罗盘控制（层数/透明度/尺寸/盘色）已移至地图右侧浮动面板。
              </div>
            </div>
          )}
        </div>

        {/* 操作提示 */}
        <div className="text-[11px] text-slate-500 border-t border-[#2a2a4e] pt-1.5 leading-relaxed">
          1. 选择城市预览地形<br />
          2. 点击地图选中心点<br />
          3. Shift+拖拽框选区域<br />
          4. 卫星3D同样支持点击/框选
        </div>
      </div>
    </OverlaySlot>
  );
}
