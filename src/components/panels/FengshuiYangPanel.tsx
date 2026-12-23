/**
 * 阳宅风水分析面板（阶段2 W4 瘦身后的路由壳）
 * 全局状态 + 地图点选 + 坐向联动在此，其余拆分至 panels/yang/：
 * yang_constants / YangResultCards / useYangDerived / YangInputPanel /
 * YangResultsPanel / YangMapOverlays / YangModals。
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Home, MapPin } from 'lucide-react';
import { useYangHouse } from '../../hooks/useFengshui';
import { TWENTY_FOUR_MOUNTAINS, MOUNTAIN_DEGREES } from '../../engine/fengshui/constants';
import type { FengshuiSchool, KinshipInfo, HistoricalEvent } from '../../engine/fengshui/types';
import { degreeToMountain } from '../../engine/fengshui/yin/terrain';
import TermKnowledgeHost from '../visualizations/TermKnowledgeCard';
import { useLinkFocusScroll } from '../../hooks/useLinkFocus';
import { PRESET_FLOORPLANS } from '../../data/preset_floorplans.ts';
import type { FloorPlan } from '../../engine/fengshui/yang/floorplan_models.ts';
import { useYangDerived } from './yang/useYangDerived';
import { ZODIAC_LIST } from '../../engine/family_members';   // B4505
import YangInputPanel from './yang/YangInputPanel';
import YangResultsPanel from './yang/YangResultsPanel';
import YangMapOverlays from './yang/YangMapOverlays';
import YangViewLayerPanel from './yang/YangViewLayerPanel';
import YangModals from './yang/YangModals';
import FengshuiLiunianOverlay from '../visualizations/FengshuiLiunianOverlay';
import { OverlayManager } from './shared/OverlayLayout';
import { EdgeDrawerHost, EdgeDrawer } from '../layout/EdgeDrawer';
import { useEnvFeatureStore } from '../../stores/envFeatureStore';
// R15 需求⑤: 面板行为上报（calc/geo/map，静默失败）
import { reportActivity, reportMapActivity } from '../../services/telemetry';

const TerrainMapLazy = React.lazy(() => import('../visualizations/TerrainMap'));
const Terrain3DViewLazy = React.lazy(() => import('../visualizations/Terrain3DView'));
const EnvFeatureDrawLayerLazy = React.lazy(() => import('../visualizations/EnvFeatureDrawLayer'));
const EnvFeatureToolbarLazy = React.lazy(() => import('../visualizations/EnvFeatureDrawLayer').then(m => ({ default: m.EnvFeatureToolbar })));
const EnergyLineOverlayLazy = React.lazy(() => import('../visualizations/EnergyLineOverlay'));

export default function FengshuiYangPanel() {
  useLinkFocusScroll(); // V1.4 图→文联动：标注点击滚动定位 data-fs-link 条目
  const [mapCenter, setMapCenter] = useState<[number, number]>([35.0, 105.0]);
  const [mapZoom, setMapZoom] = useState(12);
  const [selectedPoint, setSelectedPoint] = useState<[number, number] | null>(null);
  const [showCenterOverlay, setShowCenterOverlay] = useState(true);
  const [sitting, setSitting] = useState('子');
  // B4072：八宅「门主灶」三要方向（可选采集；空串 = 未采集，八宅盘只标已填的）
  const [doorDirection, setDoorDirection] = useState('');
  const [masterDirection, setMasterDirection] = useState('');
  const [stoveDirection, setStoveDirection] = useState('');
  const [facing, setFacing] = useState('午');
  /**
   * B5638 —— **罗盘锁定（默认开）**：用户 P1「地图点选会转动罗盘（容易误操作）；要转罗盘再手动解锁」。
   * 锁定态下点图只"选点"（重算 DEM/周边要素），**不改坐向/度数**；解锁后恢复旧行为。
   * 持久化：localStorage `yang_luopan_lock`（'0' = 解锁）。
   */
  const [luopanLocked, setLuopanLocked] = useState(() => localStorage.getItem('yang_luopan_lock') !== '0');
  const toggleLuopanLock = useCallback(() => {
    setLuopanLocked((v) => {
      const next = !v;
      try { localStorage.setItem('yang_luopan_lock', next ? '1' : '0'); } catch { /* 隐私模式忽略 */ }
      return next;
    });
  }, []);
  const [degree, setDegree] = useState(0);
  const [floor, setFloor] = useState(1);
  const [moveInYear, setMoveInYear] = useState(2024);
  const [ownerBirthYear, setOwnerBirthYear] = useState(1990);
  const [selectedSchools, setSelectedSchools] = useState<FengshuiSchool[]>([
    // 默认全选 23 流派（用户诉求：住宅/门店风水分析体系完整，非仅八宅紫白）
    'bazhai', 'xuankong', 'qimen', 'heluo', 'sanhe', 'fangua', 'jinsuo', 'luantou', 'mingli',
    'xingxiang', 'xingfa', 'dayuanyuan', 'yanggong', 'jiangxuankong',
    'zhengwuxing', 'jiuxingfeipo', 'nianshantou', 'xingxiu', 'xinsanhe',
    'xuankongdagua', 'bagua', 'yangzhai_sanyao_pai',
    /**
     * B4146 — **恢复默认选中**。
     * B2466 当时把它排除，是因为"引擎未实装 ⇒ 总览永远挂 0 分卡"；
     * B4144 已实装（并列 + 一致性 + 均值，**不引入新判据**）⇒ 恢复。
     * 若两派结论冲突，该流派会明示「不一致（需人工取舍）」而不是给一个假的综合分。
     */
    'sanyuansanhe',
  ]);
  const [activeTab, setActiveTab] = useState<FengshuiSchool>('bazhai');
  const [yangLayers, setYangLayers] = useState<Record<string, boolean>>({
    '八宅游星层': true, '玄空飞星层': true, '流年神煞层': true, '流年飞星层': true,
    '布杀层': true, '方位吉凶层': true, '罗盘层': true,
  });
  // G62b 阳宅罗盘盘色（与阴宅同源 LUOPAN_THEMES，localStorage 持久化；3D 户型场景不涉及地图罗盘）
  const [yangLuopanColor, setYangLuopanColor] = useState<string>(() => localStorage.getItem('yang_luopan_color') ?? 'amber');
  const changeYangLuopanColor = useCallback((id: string) => {
    setYangLuopanColor(id);
    localStorage.setItem('yang_luopan_color', id);
  }, []);
  const [kinshipInfo, setKinshipInfo] = useState<KinshipInfo>({});
  const [historicalEvents, setHistoricalEvents] = useState<HistoricalEvent[]>([]);
  const [floorPlan, setFloorPlan] = useState<FloorPlan>(() => JSON.parse(JSON.stringify(PRESET_FLOORPLANS[0])));
  const [showFloorPlan, setShowFloorPlan] = useState(false);
  const [showHouse3D, setShowHouse3D] = useState(false);
  // W3 底图视图模式：2D 地图 / 卫星影像 / 3D 地形（复用阴宅现成组件）
  const [yangViewMode, setYangViewMode] = useState<'2d' | 'satellite' | '3d'>('2d');
  // 3D 视图无 Leaflet map 实例：切换时清空 envMap，避免罗盘/能量线锚定在已卸载地图上残留
  const handleViewModeChange = (m: '2d' | 'satellite' | '3d') => {
    setYangViewMode(m);
    if (m === '3d') setEnvMap(null);
  };
  // 户型 3D 弹层的真实气流结果（打开弹层时惰性计算）
  const [house3DQiFlow, setHouse3DQiFlow] = useState<any>(null);
  const { report, loading, error, analyze, reset } = useYangHouse();
  const demCacheRef = useRef<{ bbox: [number,number,number,number]; data: any } | null>(null);
  // R2a 外环境绘制层：接收 TerrainMap onMapReady 暴露的 map/L 实例
  const [envMap, setEnvMap] = useState<{ map: any; L: any } | null>(null);
  const setEnvContext = useEnvFeatureStore(s => s.setContext);
  useEffect(() => {
    if (!selectedPoint) return;
    const d = 0.005;
    setEnvContext([selectedPoint[1] - d, selectedPoint[0] - d, selectedPoint[1] + d, selectedPoint[0] + d]);
  }, [selectedPoint, setEnvContext]);

  useEffect(() => {
    if (selectedPoint) {
      setMapCenter(selectedPoint);
      setMapZoom(prev => Math.max(prev, 16));
    }
  }, [selectedPoint]);

  // R15 需求⑤: 阳宅分析完成上报（report 首次非空触发一次；useYangHouse 结果态）
  const reportedRef = useRef<object | null>(null);
  useEffect(() => {
    if (report && reportedRef.current !== report) {
      reportedRef.current = report;
      // B4228：带实测 ms（此前缺字段 ⇒ 下游读成 0ms）；取不到就省略，不写假 0
      void import('../../utils/calc_timer').then(({ takeCalcMs }) => {
        const ms = takeCalcMs('yang');
        reportActivity('calc', { engine: 'yang', phase: 'done', ok: true, sitting, facing, degree, schools: selectedSchools.join(','), ...(ms === undefined ? {} : { ms }) });
      });
      if (selectedPoint) {
        reportActivity('geo', { site: 'yang', lat: selectedPoint[0], lng: selectedPoint[1], radius: 100 });
      }
    }
  }, [report, sitting, facing, degree, selectedSchools, selectedPoint]);

  const handleMapClick = useCallback(async (latlng: [number, number]) => {
    // 绘制态守卫：外环境标注绘制中，点击归绘制层处理，不选点/不回中/不拉 DEM
    if (useEnvFeatureStore.getState().drawTool) return;
    // R15 需求⑤: 地图点击行为上报（reportMapActivity 内置 2s 节流）
    reportMapActivity('yang', latlng[0], latlng[1]);
    setSelectedPoint(latlng);
    let autoFacing = 180;
    try {
      const { computeAspect, coordToGrid, degreeToMountain } = await import('../../engine/fengshui/yin/terrain');
      const { fetchTerrainData } = await import('../../engine/fengshui/dem_client');
      const delta = 0.005;
      const bbox: [number,number,number,number] = [
        latlng[1] - delta, latlng[0] - delta,
        latlng[1] + delta, latlng[0] + delta,
      ];
      let dem = demCacheRef.current?.data;
      if (!demCacheRef.current ||
          latlng[1] < demCacheRef.current.bbox[0] || latlng[1] > demCacheRef.current.bbox[2] ||
          latlng[0] < demCacheRef.current.bbox[1] || latlng[0] > demCacheRef.current.bbox[3]) {
        dem = await fetchTerrainData(bbox, 30);
        demCacheRef.current = { bbox, data: dem };
      }
      if (dem) {
        const [col, row] = coordToGrid(dem, latlng[0], latlng[1]);
        const aspect = computeAspect(dem);
        const aspectAtPoint = aspect[row * dem.width + col];
        if (aspectAtPoint >= 0) autoFacing = aspectAtPoint;
      }
    } catch {
      // DEM 获取失败，保持默认朝南
    }
    /**
     * B5638：**锁定态不自动转向**（用户误操作的最大来源）。
     * 仍保留 DEM 缓存刷新（周边要素/能量线要用），只是不动坐向。
     */
    if (luopanLocked) return;
    const sittingDeg = (autoFacing + 180) % 360;
    setDegree(sittingDeg);
    setSitting(degreeToMountain(sittingDeg));
    setFacing(degreeToMountain(autoFacing));
  }, [luopanLocked]);

  const handleSittingChange = (s: string) => {
    setSitting(s);
    const idx = TWENTY_FOUR_MOUNTAINS.indexOf(s as any);
    if (idx >= 0) {
      setFacing(TWENTY_FOUR_MOUNTAINS[(idx + 12) % 24]);
      setDegree(MOUNTAIN_DEGREES[s] ?? 0);
    }
  };

  const applyDegreeToSitting = useCallback((deg: number) => {
    const normalized = ((deg % 360) + 360) % 360;
    const newSitting = degreeToMountain(normalized);
    const idx = TWENTY_FOUR_MOUNTAINS.indexOf(newSitting as any);
    setSitting(newSitting);
    setFacing(idx >= 0 ? TWENTY_FOUR_MOUNTAINS[(idx + 12) % 24] : newSitting);
  }, []);

  // 阶段2 W4 瘦身：派生数据/分析触发/宅运多维等全部迁入 useYangDerived（panels/yang/）
  /** B4505：家庭成员（阳宅侧只产冲煞提示，不改评分） */
  const [familyMembers, setFamilyMembers] = useState<Array<{ label: string; kind: 'zodiac' | 'birth'; value: string }>>([]);
  const derived = useYangDerived({
    selectedPoint, degree, sitting, facing, floor, moveInYear, ownerBirthYear,
    familyMembers: familyMembers
      .map((m) => (m.kind === 'birth'
        ? { label: m.label || undefined, birthDateTime: m.value.trim() }
        : { label: m.label || undefined, zodiac: m.value.trim() })),   // B4602：空值也传出，由引擎判 skipped
      /**
       * B4602 —— **不许在这里过滤空成员**（B4601 在择日链上发现同型缺陷）：
       * 过滤掉"没填值"的成员 ⇒ 引擎 `resolveFamilyMembers().skipped` 永远为空
       * ⇒ `familyFit.unresolved` 与面板的「N 人资料不全」徽标**从 UI 走不到**。
       * 空值原样传出，由引擎判 skipped 并点名。
       */
    doorDirection, masterDirection, stoveDirection,
    selectedSchools, setSelectedSchools, activeTab, setActiveTab,
    kinshipInfo, historicalEvents, floorPlan, setFloorPlan,
    showHouse3D, setHouse3DQiFlow, report, analyze,
  });
  const { yangMapAnnotations, handleAnalyze, toggleSchool } = derived;

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 120px)' }}>
      <div className="flex items-center gap-2 px-2 py-1.5 shrink-0">
        <Home className="w-5 h-5 text-emerald-400" />
        <h2 className="text-base font-bold text-slate-200">阳宅风水分析</h2>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-900/40 text-emerald-300 border border-emerald-500/30 font-medium">🏠 阳宅分析模式</span>
        {selectedPoint && (
          <span className="text-[10px] text-slate-400 ml-2">
            <MapPin className="w-3 h-3 inline mr-0.5 text-emerald-400" />
            {selectedPoint[0].toFixed(4)}°N, {selectedPoint[1].toFixed(4)}°E
          </span>
        )}
        {error && (
          <span className="ml-auto text-[10px] text-red-400 bg-red-950/40 px-2 py-0.5 rounded">{error}</span>
        )}
      </div>

      {/* B4505：家庭成员（坐山×属相冲煞提示；**不改评分**） */}
      <div data-testid="yang_family_bar" className="flex flex-wrap items-center gap-1.5 px-2 py-1 border-b border-[#1a1a3e] bg-[#0a0a1a]/40 shrink-0">
        <span className="text-[11px] text-slate-500">👨‍👩‍👧 家庭成员（仅冲煞提示，不改评分）</span>
        {familyMembers.map((m, i) => (
          <span key={i} data-testid={`yang_family_chip_${i}`} className="flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded bg-slate-800/50 border border-slate-700 text-slate-300">
            <input
              value={m.label}
              onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
              placeholder="称谓"
              className="w-12 bg-transparent outline-none text-slate-200 placeholder:text-slate-600"
            />
            {m.kind === 'zodiac' ? (
              <select
                value={m.value}
                onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                className="bg-transparent text-slate-200 outline-none"
              >
                <option value="">属相</option>
                {ZODIAC_LIST.map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
            ) : (
              <input
                value={m.value}
                onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                placeholder="1990-05-12"
                className="w-20 bg-transparent outline-none text-slate-200 placeholder:text-slate-600"
              />
            )}
            <button
              onClick={() => setFamilyMembers((prev) => prev.filter((_, j) => j !== i))}
              className="text-slate-500 hover:text-rose-300 cursor-pointer"
            >×</button>
          </span>
        ))}
        {familyMembers.length < 8 && (
          <button
            data-testid="yang_family_add"
            onClick={() => setFamilyMembers((prev) => [...prev, { label: '', kind: 'zodiac', value: '' }])}
            className="text-[11px] text-emerald-300 hover:text-emerald-200 cursor-pointer"
          >+ 添加</button>
        )}
        {(() => {
          const ff = (report as unknown as { familyFit?: { level: string; note: string; hits: Array<{ label: string; type: string; detail: string }>; unresolved?: Array<{ label: string; reason: string }> } } | null)?.familyFit;
          if (!ff) return null;
          const cls = ff.level === 'avoid' ? 'border-rose-500/40 text-rose-300'
            : ff.level === 'caution' ? 'border-amber-500/40 text-amber-300'
              : ff.level === 'unjudged' ? 'border-slate-600 text-slate-400'
                : 'border-emerald-500/30 text-emerald-300';
          return (
            <>
              <span data-testid="yang_family_fit" className={`ml-2 text-[11px] px-1.5 py-0.5 rounded border ${cls}`} title={ff.note}>
                {ff.level === 'avoid' ? '⚠ 坐山冲成员属相' : ff.level === 'caution' ? '坐太岁' : ff.level === 'unjudged' ? '未判定' : '无冲煞'}
              </span>
              {/* B4579：资料不全、未参与判定的成员要显式列出（此前整条消失） */}
              {Array.isArray(ff.unresolved) && ff.unresolved.length > 0 && (
                <span
                  data-testid="yang_family_unresolved"
                  className="ml-1 text-[11px] px-1.5 py-0.5 rounded border border-slate-600 text-slate-400"
                  title={ff.unresolved.map((u: any) => `${u.label}：${u.reason}`).join('　')}
                >
                  {ff.unresolved.length} 人资料不全
                </span>
              )}
            </>
          );
        })()}
      </div>

      {/* 高级功能快捷入口 */}
      <div className="flex items-center gap-1.5 px-2 py-1 shrink-0 border-b border-[#1a1a3e] bg-[#0a0a1a]/50">
        <span className="text-[11px] text-slate-500">更多风水功能 →</span>
        <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-950/30 text-emerald-300 border border-emerald-500/20">住宅布局</span>
        <span className="text-[11px] px-1.5 py-0.5 rounded bg-orange-950/30 text-orange-300 border border-orange-500/20">门店布局</span>
        <span className="text-[11px] px-1.5 py-0.5 rounded bg-purple-950/30 text-purple-300 border border-purple-500/20">数字孪生3D</span>
        <span className="text-[11px] px-1.5 py-0.5 rounded bg-rose-950/30 text-rose-300 border border-rose-500/20">开业择日</span>
        <span className="text-[11px] text-slate-600 ml-1">(左侧导航)</span>
      </div>

      {/* 板块3：四边抽屉重设计 — 地图全幅铺底，辅助面板贴边抽屉浮于其上，互不堆叠 */}
      <OverlayManager className="relative flex-1 min-h-0">
        {/* B5638：罗盘锁定开关（默认锁：点图只选点，不转罗盘） */}
        <button
          type="button"
          data-testid="yang-luopan-lock"
          onClick={toggleLuopanLock}
          title={luopanLocked ? '罗盘已锁定：地图点选只选点、不改坐向（点击解锁）' : '罗盘已解锁：点选地图会自动按地势转向（点击锁定）'}
          className={`absolute top-2 left-2 z-[1200] px-2 py-1 rounded-md text-[11px] border backdrop-blur-sm transition-colors ${
            luopanLocked
              ? 'bg-emerald-950/70 border-emerald-600/50 text-emerald-200'
              : 'bg-amber-950/70 border-amber-600/50 text-amber-200'
          }`}
        >
          {luopanLocked ? '🔒 罗盘锁定' : '🔓 罗盘解锁（点图会转向）'}
        </button>
        <EdgeDrawerHost panelId="fengshuiYang" exclusiveSides={['right']}>
          <React.Suspense fallback={
            <div className="flex items-center justify-center h-full text-slate-500 text-xs bg-theme-card">地图组件加载中...</div>
          }>
            {yangViewMode === '3d' ? (
              <Terrain3DViewLazy
                center={mapCenter}
                zoom={mapZoom}
                onMapClick={handleMapClick}
                selectedPoint={selectedPoint}
                facing={degree}
                sitting={sitting}
                mode="yang"
                viewMode="3d"
                width="100%"
                height="100%"
                annotations={yangMapAnnotations}
              />
            ) : (
              <TerrainMapLazy
                center={mapCenter}
                zoom={mapZoom}
                onMapClick={handleMapClick}
                selectedPoint={selectedPoint}
                facing={degree}
                mode="yang"
                viewMode={yangViewMode}
                width="100%"
                height="100%"
                annotations={yangMapAnnotations}
                onMapReady={(map, L) => setEnvMap({ map, L })}
                showLayerPanel={false}
                toolbarExtra={<EnvFeatureToolbarLazy />}
              />
            )}
          </React.Suspense>

          {/* 底图快捷切换（用户反馈：找不到卫星模式——悬浮于地图右上角，与视图·图层抽屉联动） */}
          {yangViewMode !== '3d' && (
            <div className="absolute top-2 right-2 z-20 flex rounded-md overflow-hidden border border-slate-700 shadow-lg">
              {([['2d', '街道'], ['satellite', '卫星']] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleViewModeChange(mode)}
                  className={`px-2.5 py-1 text-[11px] transition-colors cursor-pointer ${
                    yangViewMode === mode
                      ? 'bg-amber-600 text-white font-semibold'
                      : 'bg-[#0d1225]/85 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* R2a 外环境标注：绘制层 + 能量线叠加（仅 2D Leaflet 地图模式） */}
          {envMap && yangViewMode !== '3d' && (
            <React.Suspense fallback={null}>
              <EnergyLineOverlayLazy map={envMap.map} L={envMap.L} facing={(degree + 180) % 360} />
              <EnvFeatureDrawLayerLazy map={envMap.map} L={envMap.L} facing={(degree + 180) % 360} toolbarInline />
            </React.Suspense>
          )}

          <YangMapOverlays
            report={report}
            derived={derived}
            selectedPoint={selectedPoint}
            degree={degree}
            sitting={sitting}
            facing={facing}
            moveInYear={moveInYear}
            showCenterOverlay={showCenterOverlay}
            yangLayers={yangLayers}
            loading={loading}
            setDegree={setDegree}
            applyDegreeToSitting={applyDegreeToSitting}
            luopanColor={yangLuopanColor}
            setLuopanColor={changeYangLuopanColor}
          />

          {/* 左 rail：输入设置抽屉（YangInputPanel 整体入驻，默认隐藏） */}
          <EdgeDrawer side="left" title="输入设置" icon="⚙" maxSize={260}>
            <YangInputPanel
              selectedPoint={selectedPoint}
              setSelectedPoint={setSelectedPoint}
              sitting={sitting}
              facing={facing}
              doorDirection={doorDirection}
              setDoorDirection={setDoorDirection}
              masterDirection={masterDirection}
              setMasterDirection={setMasterDirection}
              stoveDirection={stoveDirection}
              setStoveDirection={setStoveDirection}
              degree={degree}
              setDegree={setDegree}
              onSittingChange={handleSittingChange}
              applyDegreeToSitting={applyDegreeToSitting}
              floor={floor}
              setFloor={setFloor}
              moveInYear={moveInYear}
              setMoveInYear={setMoveInYear}
              ownerBirthYear={ownerBirthYear}
              setOwnerBirthYear={setOwnerBirthYear}
              selectedSchools={selectedSchools}
              toggleSchool={toggleSchool}
              kinshipInfo={kinshipInfo}
              setKinshipInfo={setKinshipInfo}
              historicalEvents={historicalEvents}
              setHistoricalEvents={setHistoricalEvents}
              floorPlan={floorPlan}
              setFloorPlan={setFloorPlan}
              onOpenFloorPlan={() => setShowFloorPlan(true)}
              onOpenHouse3D={() => setShowHouse3D(true)}
              loading={loading}
              hasReport={!!report}
              onAnalyze={handleAnalyze}
              onReset={reset}
            />
          </EdgeDrawer>

          {/* 上 rail：视图·图层抽屉（视图模式切换 + 图层开关，罗盘/九宫互斥） */}
          <EdgeDrawer side="top" title="视图·图层" icon="🗺" maxSize={340}>
            <YangViewLayerPanel
              yangViewMode={yangViewMode}
              setYangViewMode={handleViewModeChange}
              showCenterOverlay={showCenterOverlay}
              setShowCenterOverlay={setShowCenterOverlay}
              yangLayers={yangLayers}
              setYangLayers={setYangLayers}
              selectedSchools={selectedSchools}
              toggleSchool={toggleSchool}
            />
          </EdgeDrawer>

          {/* 右 rail：分析结果 + 流年神煞（exclusive，解决原 top-right 纵向堆叠遮挡） */}
          {report && (
            <>
              <EdgeDrawer side="right" title="分析结果" icon="📋" defaultOpen width={496} maxSize={520}>
                <YangResultsPanel
                  report={report}
                  derived={derived}
                  selectedSchools={selectedSchools}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  moveInYear={moveInYear}
                  degree={degree}
                  sitting={sitting}
                  facing={facing}
                  selectedPoint={selectedPoint}
                  kinshipInfo={kinshipInfo}
                  historicalEvents={historicalEvents}
                  setSelectedPoint={setSelectedPoint}
                  setSitting={setSitting}
                  setFacing={setFacing}
                  setDegree={setDegree}
                  setKinshipInfo={setKinshipInfo}
                  setHistoricalEvents={setHistoricalEvents}
                />
              </EdgeDrawer>
              <EdgeDrawer side="right" title="流年神煞" icon="📊" width={496} maxSize={520}>
                <div className="p-3">
                  <h3 className="text-sm font-bold text-amber-300 mb-2">📊 流年神煞分析 ({new Date().getFullYear()}年)</h3>
                  <FengshuiLiunianOverlay
                    shensha={derived.liunianData.shensha}
                    bussha={derived.liunianData.bussha}
                    feixing={derived.liunianData.feixing}
                    year={moveInYear}
                    sittingDegree={degree}
                    size={440}
                  />
                </div>
              </EdgeDrawer>
            </>
          )}

          {/* 下 rail：图例·状态抽屉（坐标 / 朝向 / 分析状态摘要） */}
          <EdgeDrawer side="bottom" title="图例·状态" icon="ℹ" maxSize={200}>
            <div className="p-3 grid grid-cols-4 gap-4 text-[11px]" style={{ color: 'var(--text-secondary)', minWidth: 420 }}>
              <div>
                <div className="text-slate-500 mb-0.5">坐标</div>
                {selectedPoint ? `${selectedPoint[0].toFixed(4)}°N, ${selectedPoint[1].toFixed(4)}°E` : '未选点'}
              </div>
              <div>
                <div className="text-slate-500 mb-0.5">坐向</div>
                坐{sitting} 向{facing}
              </div>
              <div>
                <div className="text-slate-500 mb-0.5">角度</div>
                {degree.toFixed(1)}°
              </div>
              <div>
                <div className="text-slate-500 mb-0.5">分析状态</div>
                <span style={{ color: loading ? '#fbbf24' : report ? '#34d399' : '#94a3b8' }}>
                  {loading ? '分析中…' : report ? '已完成' : '待分析'}
                </span>
              </div>
            </div>
          </EdgeDrawer>

          <YangModals
            derived={derived}
            showFloorPlan={showFloorPlan}
            onCloseFloorPlan={() => setShowFloorPlan(false)}
            showHouse3D={showHouse3D}
            onCloseHouse3D={() => setShowHouse3D(false)}
            floorPlan={floorPlan}
            setFloorPlan={setFloorPlan}
            house3DQiFlow={house3DQiFlow}
          />
        </EdgeDrawerHost>
      </OverlayManager>
      <TermKnowledgeHost />
    </div>
  );
}
