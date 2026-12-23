/**
 * 阳宅面板派生数据 hook（阶段2 W4 瘦身：自 FengshuiYangPanel.tsx L306-617 原样平移）
 * 形家四兽 / 日时飞星 / 外煞落图 / 六事三要 / 分析触发 / 流年 / 房间吉凶 /
 * 户型3D标注 / 气流模拟 / 罗盘吉凶 / 宅运多维分析，全部集中于此。
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import type { FengshuiSchool, YangHouseInput, FlyingStarChart, KinshipInfo, HistoricalEvent, FengshuiReport } from '../../../engine/fengshui/types';
import { analyzeZhaiyun, analyzeRooms, analyzeFloors, analyzeResidentBazi } from '../../../engine/fengshui/yang/broad_analysis.ts';
import { analyzeLiunianShenshaByYear, analyzeBusshaByYear, analyzeLiunianFeixingByYear } from '../../../engine/fengshui/yang';
import { computeRoomLuckMap } from '../../../engine/fengshui/yang/room_luck_map';
import type { FloorPlan } from '../../../engine/fengshui/yang/floorplan_models.ts';
import { analyzeXingjiaEnvirons } from '../../../engine/fengshui/yang/xingjia_environs';
import { analyzeDayHourFeixing, analyzeDutianSha, buildDayStarAnnotations, getHourBranch } from '../../../engine/fengshui/yang/riri_feixing';
import { annotateLiushi } from '../../../engine/fengshui/yang/liushi_annotator';
import { syncRoomAuspiciousness } from './room_auspiciousness_sync';
import { assessExternalSha } from '../../../engine/fengshui/yang/external_sha';
import type { MapAnnotation } from '../../../engine/fengshui/annotation_schema';
import { calculateAuspiciousPositions } from '../../../engine/fengshui/yang/auspicious_positions';
import { generateLiunianStarMarkers } from '../../../engine/fengshui/yang/sha_markers_3d';
import { simulateQiFlowAsync } from '../../../engine/fengshui/yang/qi_flow_worker_client';
import { fetchGeoSpatialData } from '../../../engine/fengshui/geospatial_fetch';
import type { TerrainFeatureSummary } from '../../../engine/fengshui/osm_types';
import type { DashboardPattern } from '../../visualizations/FengshuiDashboard';
import logger from '../../../utils/logger';

interface UseYangDerivedParams {
  selectedPoint: [number, number] | null;
  degree: number;
  sitting: string;
  facing: string;
  /** B4072：八宅「门主灶」三要方向（可选，空串=未采集） */
  doorDirection?: string;
  masterDirection?: string;
  stoveDirection?: string;
  floor: number;
  moveInYear: number;
  ownerBirthYear: number;
  /** B4505：家庭成员（属相/出生时间）——只产冲煞提示，不参与评分 */
  familyMembers?: Array<{ label?: string; birthDateTime?: string; zodiac?: string }>;
  selectedSchools: FengshuiSchool[];
  setSelectedSchools: React.Dispatch<React.SetStateAction<FengshuiSchool[]>>;
  activeTab: FengshuiSchool;
  setActiveTab: (school: FengshuiSchool) => void;
  kinshipInfo: KinshipInfo;
  historicalEvents: HistoricalEvent[];
  floorPlan: FloorPlan;
  setFloorPlan: React.Dispatch<React.SetStateAction<FloorPlan>>;
  showHouse3D: boolean;
  setHouse3DQiFlow: (flow: any) => void;
  report: FengshuiReport | null;
  analyze: (input: YangHouseInput) => void;
}

export function useYangDerived({
  selectedPoint, degree, sitting, facing, floor, moveInYear, ownerBirthYear, familyMembers,
  doorDirection, masterDirection, stoveDirection,
  selectedSchools, setSelectedSchools, activeTab, setActiveTab,
  kinshipInfo, historicalEvents, floorPlan, setFloorPlan,
  showHouse3D, setHouse3DQiFlow, report, analyze,
}: UseYangDerivedParams) {
  // E2.4 形家四兽五败接线：选点后拉取 OSM（fetchGeoSpatialData 双层缓存），引擎纯函数 useMemo 计算
  const [xingjiaGeo, setXingjiaGeo] = useState<TerrainFeatureSummary | null>(null);
  const [osmFailed, setOsmFailed] = useState(false);
  useEffect(() => {
    if (!selectedPoint) { setXingjiaGeo(null); setOsmFailed(false); return; }
    let cancelled = false;
    setOsmFailed(false);
    // debounce 1.2s：连续点选时仅对最后一次选点发起 Overpass 请求，避免对公共镜像请求突发
    const timer = setTimeout(() => {
      fetchGeoSpatialData(selectedPoint[0], selectedPoint[1], { radius: 500, categories: ['roads', 'buildings'] })
        .then(geo => { if (!cancelled) setXingjiaGeo(geo); })
        .catch(() => {
          if (!cancelled) {
            setXingjiaGeo(null);
            setOsmFailed(true);
            logger.warn('fengshui', 'OSM 环境数据拉取失败，形家四兽分析跳过');
          }
        });
    }, 1200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [selectedPoint]);
  const xingjiaEnvirons = useMemo(() => {
    if (!xingjiaGeo || !selectedPoint) return undefined;
    try {
      return analyzeXingjiaEnvirons(xingjiaGeo, selectedPoint, (degree + 180) % 360);
    } catch {
      return undefined;
    }
  }, [xingjiaGeo, selectedPoint, degree]);
  // 形家格局标签（termId 去重，点击弹术语卡/flyTo）
  const xingjiaTags = useMemo<DashboardPattern[]>(() => {
    if (!xingjiaEnvirons) return [];
    const seen = new Set<string>();
    const tags: DashboardPattern[] = [];
    for (const a of xingjiaEnvirons.annotations) {
      if (!a.termId || !a.label || seen.has(a.termId)) continue;
      seen.add(a.termId);
      tags.push({ label: a.label, tone: a.tone, termId: a.termId, linkId: a.linkId });
    }
    return tags;
  }, [xingjiaEnvirons]);

  // E2.2 流日流时飞星接线：当次快照（不加定时器）；都天杀按流年（moveInYear 年干）
  const nowDate = new Date();
  const dayHourFeixing = useMemo(() => analyzeDayHourFeixing(nowDate), []);
  const todayDateStr = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
  const todayHourBranch = getHourBranch(nowDate.getHours());
  const dutianSha = useMemo(() => {
    if (!moveInYear) return null;
    try {
      return analyzeDutianSha('甲乙丙丁戊己庚辛壬癸'[((moveInYear - 4) % 10 + 10) % 10]);
    } catch {
      return null;
    }
  }, [moveInYear]);
  // W3 外煞评估落图：OSM 道路 → LocationContext → assessExternalSha，煞源射线+催财扇区进统一标注通道（2D/卫星/3D 三视图共用）
  const externalShaAnnotations = useMemo<MapAnnotation[]>(() => {
    if (!selectedPoint || !xingjiaGeo?.roads?.length) return [];
    try {
      const [lat, lng] = selectedPoint;
      const cosLat = Math.cos(lat * Math.PI / 180);
      const bearingOf = (p: [number, number]): number =>
        (Math.atan2((p[1] - lng) * cosLat, p[0] - lat) * 180 / Math.PI + 360) % 360;
      const roads = xingjiaGeo.roads.slice(0, 12).map(r => { // trunc-ok: 形家道路派生取前 12 条（数据派生，非展示）
        const coords = r.coordinates;
        // 取距宅心最近折点作为煞源方位
        let nearest = coords[0];
        let best = Infinity;
        for (const c of coords) {
          const d = (c[0] - lat) ** 2 + ((c[1] - lng) * cosLat) ** 2;
          if (d < best) { best = d; nearest = c; }
        }
        // 首中尾三点夹角 < 150° 判为弯道（反弓煞候选）
        let type: 'straight' | 'curved' = 'straight';
        if (coords.length >= 3) {
          const a = coords[0], b = coords[Math.floor(coords.length / 2)], c = coords[coords.length - 1];
          const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
          const n1 = Math.hypot(v1[0], v1[1]), n2 = Math.hypot(v2[0], v2[1]);
          if (n1 > 0 && n2 > 0) {
            const ang = Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (n1 * n2)))) * 180 / Math.PI;
            if (ang < 150) type = 'curved';
          }
        }
        return { angle: bearingOf(nearest), type, distance: r.distance, width: (r.lanes ?? 2) * 3.5 };
      });
      const { result } = assessExternalSha({ latitude: lat, longitude: lng, facing: (degree + 180) % 360, roads });
      const anns: MapAnnotation[] = [];
      for (const sha of result.shaList) {
        const rad = sha.direction * Math.PI / 180;
        const dist = Math.max(30, sha.distance);
        const src: [number, number] = [
          lat + (dist / 111000) * Math.cos(rad),
          lng + (dist / (111000 * cosLat)) * Math.sin(rad),
        ];
        anns.push({
          id: `waisha_${sha.type}_${Math.round(sha.direction)}`,
          category: 'chongsha',
          tone: 'inauspicious',
          geometry: { kind: 'arrow', path: [src, selectedPoint], dashed: true },
          label: sha.name,
          value: sha.score,
          detail: `${sha.description}<br/>化解：${sha.remedy}`,
          priority: sha.severity === 'high' ? 9 : 7,
        });
      }
      // 催财方位取前两位，绿色扇形提示
      result.wealthZones.slice(0, 2).forEach((z, i) => { // trunc-ok: 财位派生取前 2 个（数据派生，非展示）
        anns.push({
          id: `waisha_wealth_${i}`,
          category: 'auspicious',
          tone: 'auspicious',
          geometry: { kind: 'sector', center: selectedPoint, radiusMeters: 60, startAngle: z.direction - 15, endAngle: z.direction + 15 },
          label: '催财位',
          detail: z.reason,
          priority: 5,
        });
      });
      return anns;
    } catch {
      return [];
    }
  }, [selectedPoint, xingjiaGeo, degree]);

  // 地图标注合并：形家四兽/冲煞 + 日时飞星宫位（激活 day-star 图例）+ 外煞射线
  const yangMapAnnotations = useMemo(() => [
    ...(xingjiaEnvirons?.annotations ?? []),
    ...(selectedPoint ? buildDayStarAnnotations(dayHourFeixing, selectedPoint) : []),
    ...externalShaAnnotations,
  ], [xingjiaEnvirons, dayHourFeixing, selectedPoint, externalShaAnnotations]);

  // E2.3 六事三要接线：户型/坐山/宅主生年变化时重算（纯函数 useMemo）
  const liushiResult = useMemo(() => {
    if (!floorPlan?.rooms?.length && !floorPlan?.doors?.length) return null;
    try {
      return annotateLiushi(floorPlan, { sitting, birthYear: ownerBirthYear });
    } catch {
      return null;
    }
  }, [floorPlan, sitting, ownerBirthYear]);
  // 六事三要标签：三要总纲挂 form_sanyao、六事总纲挂 form_liushi，失宜项逐项挂 liushi_*
  const liushiTags = useMemo<DashboardPattern[]>(() => {
    if (!liushiResult) return [];
    const tags: DashboardPattern[] = [];
    if (liushiResult.sanyao) {
      const s = liushiResult.sanyao.score;
      tags.push({
        label: `三要配合 ${s}/100`,
        tone: s >= 60 ? 'auspicious' : s >= 45 ? 'neutral' : 'inauspicious',
        termId: 'form_sanyao',
      });
    }
    if (liushiResult.items.length > 0) {
      const badItems = liushiResult.items.filter(i => !i.auspicious);
      tags.push({
        label: `六事 ${liushiResult.items.length}项（${badItems.length}项失宜）`,
        tone: badItems.length === 0 ? 'auspicious' : badItems.length >= 3 ? 'inauspicious' : 'warning',
        termId: 'form_liushi',
      });
      for (const item of badItems) {
        tags.push({ label: `${item.label}·${item.star}失宜`, tone: 'inauspicious', termId: `liushi_${item.key}` });
      }
    }
    return tags;
  }, [liushiResult]);

  const handleAnalyze = useCallback(async () => {
    // B4228：前端计算耗时起点（面板的 calc 打点此前不传 ms ⇒ 恒 0）
    void import('../../../utils/calc_timer').then((m) => m.markCalcStart('yang'));
    // 将户型图房间信息转换为RoomInfo格式传入分析参数
    const roomsInfo = floorPlan.rooms.map(r => ({
      name: r.name,
      direction: r.direction || '',
      purpose: r.type,
    }));
    // 环境快照一致性：若选点后 OSM 尚未返回，等待拉取（≤4s 超时降级），避免报告内容随网络返回时机漂移
    let environs = xingjiaEnvirons;
    if (!environs && selectedPoint && !osmFailed) {
      try {
        const geo = await Promise.race([
          fetchGeoSpatialData(selectedPoint[0], selectedPoint[1], { radius: 500, categories: ['roads', 'buildings'] }),
          new Promise<null>(res => setTimeout(() => res(null), 4000)),
        ]);
        if (geo) {
          setXingjiaGeo(geo);
          environs = analyzeXingjiaEnvirons(geo, selectedPoint, (degree + 180) % 360);
        }
      } catch { /* 超时/失败降级：不带环境特征进入分析 */ }
    }
    // R2a 外环境手动标注：展开为特征词，并入 environFeatures（条文引擎 feature_match 自动消费）
    let manualEnvTokens: string[] = [];
    try {
      const { getEnvFeaturesSnapshot } = await import('../../../stores/envFeatureStore');
      const { expandEnvFeatures } = await import('../../../engine/fengshui/env_feature_merge');
      const snap = getEnvFeaturesSnapshot();
      if (snap.length > 0) manualEnvTokens = expandEnvFeatures(snap, { facing: (degree + 180) % 360 }).tokens;
    } catch { /* 标注不可用时忽略 */ }
    const mergedEnvFeatures = [...(environs?.features ?? []), ...manualEnvTokens];
    analyze({
      sitting, facing, floor, moveInYear, ownerBirthYear,
      familyMembers: familyMembers && familyMembers.length ? familyMembers : undefined,   // B4505

      // B4072：八宅「门主灶」三要方向（空串不传 ⇒ 引擎不透出 ⇒ 面板显示"未采集"）
      doorDirection: doorDirection || undefined,
      masterDirection: masterDirection || undefined,
      stoveDirection: stoveDirection || undefined,
      schools: selectedSchools, sittingDegree: degree,
      kinship: kinshipInfo,
      historicalEvents: historicalEvents,
      rooms: roomsInfo,
      environFeatures: mergedEnvFeatures.length > 0 ? mergedEnvFeatures : undefined,
    } as YangHouseInput);
  }, [sitting, facing, floor, moveInYear, ownerBirthYear, familyMembers, selectedSchools, degree, analyze, kinshipInfo, historicalEvents, floorPlan, xingjiaEnvirons, selectedPoint, osmFailed, doorDirection, masterDirection, stoveDirection]);

  const toggleSchool = (school: FengshuiSchool) => {
    setSelectedSchools(prev => prev.includes(school) ? prev.filter(s => s !== school) : [...prev, school]);
    if (!selectedSchools.includes(school)) setActiveTab(school);
  };

  const activeResult = report?.results.find(r => r.school === activeTab);
  const flyingStarChart = activeTab === 'xuankong' ? (activeResult?.details?.chart as any) : undefined;
  const bazhaiChart = activeTab === 'bazhai' ? (activeResult?.details?.chart as any) : undefined;
  const doorDir = activeResult?.details?.doorDirection as string | undefined;
  const masterDir = activeResult?.details?.masterDirection as string | undefined;
  const stoveDir = activeResult?.details?.stoveDirection as string | undefined;

  const liunianData = useMemo(() => {
    if (!moveInYear) return { shensha: null, bussha: null, feixing: null };
    const xuankongResult = report?.results.find(r => r.school === 'xuankong');
    const natalChart = (xuankongResult?.details?.chart as FlyingStarChart | undefined) ?? null;
    return {
      shensha: analyzeLiunianShenshaByYear(moveInYear, sitting, facing),
      bussha: analyzeBusshaByYear(moveInYear, undefined, sitting, { date: todayDateStr, hourBranch: todayHourBranch }),
      feixing: analyzeLiunianFeixingByYear(moveInYear, natalChart, sitting, facing),
    };
  }, [moveInYear, sitting, facing, report]);

  // V1.6 房间级吉凶映射（E2.5）：供户型编辑器房间着色 + 九宫飞星叠加
  const roomLuckData = useMemo(() => {
    if (!floorPlan?.rooms?.length) return undefined;
    try {
      const chart = report?.results.find(r => r.school === 'xuankong')?.details?.chart as FlyingStarChart | undefined;
      return computeRoomLuckMap(floorPlan, { sitting, facing, moveInYear, birthYear: ownerBirthYear, chart });
    } catch {
      return undefined;
    }
  }, [floorPlan, sitting, facing, moveInYear, ownerBirthYear, report]);

  // W3 户型 3D 弹层数据：八宅+紫白吉凶位标注（与住宅布局面板同款接线）
  const houseMarkers = useMemo(() => {
    if (!floorPlan?.rooms?.length) return [];
    try {
      return calculateAuspiciousPositions(floorPlan, {
        sitting, facing, birthYear: ownerBirthYear, gender: 'male', currentYear: moveInYear,
      }).markers;
    } catch {
      return [];
    }
  }, [floorPlan, sitting, facing, ownerBirthYear, moveInYear]);

  // 流年神煞星曜标注（环绕户型外圈，科技3D常显）
  const houseLiunianMarkers = useMemo(() => {
    if (!floorPlan) return [];
    try {
      return generateLiunianStarMarkers(sitting, facing, moveInYear, floorPlan.dimensions);
    } catch {
      return [];
    }
  }, [floorPlan, sitting, facing, moveInYear]);

  // 打开 3D 弹层时惰性计算真实气流（Worker→后端→主线程三级降级）
  useEffect(() => {
    if (!showHouse3D || !floorPlan) return;
    const controller = new AbortController();
    simulateQiFlowAsync(floorPlan, sitting, facing, { timeout: 30000, signal: controller.signal })
      .then(setHouse3DQiFlow)
      .catch((err: any) => {
        if (!err?.message?.includes('取消')) logger.warn('fengshui', `户型气流模拟失败: ${err?.message}`);
      });
    return () => controller.abort();
  }, [showHouse3D, floorPlan, sitting, facing]);

  // 罗盘吉凶方位：优先使用当前流派结果，若为空则从玄空飞星推导
  const { luopanAuspicious, luopanInauspicious } = useMemo(() => {
    const aus = activeResult?.auspicious ?? [];
    const inaus = activeResult?.inauspicious ?? [];
    if (aus.length > 0 || inaus.length > 0) {
      return { luopanAuspicious: aus, luopanInauspicious: inaus };
    }
    // 从玄空飞星盘推导吉凶方位（吉星：1白6白8白9紫；凶星：2黑5黄7赤）
    const xuankongResult = report?.results.find(r => r.school === 'xuankong');
    const chart = xuankongResult?.details?.chart as FlyingStarChart | undefined;
    if (!chart?.palaces) return { luopanAuspicious: aus, luopanInauspicious: inaus };
    const JI_STARS = [1, 6, 8, 9];
    const XIONG_STARS = [2, 5, 7];
    const derivedAuspicious: string[] = [];
    const derivedInauspicious: string[] = [];
    for (const palace of chart.palaces) {
      if (palace.direction === '中') continue;
      const star = palace.periodStar;
      if (JI_STARS.includes(star)) {
        derivedAuspicious.push(palace.direction);
      } else if (XIONG_STARS.includes(star)) {
        derivedInauspicious.push(palace.direction);
      }
    }
    return { luopanAuspicious: derivedAuspicious, luopanInauspicious: derivedInauspicious };
  }, [activeResult, report]);

  // 阳宅多维详细分析
  const zhaiyunResult = useMemo(() => report ? analyzeZhaiyun(report.input as any) : null, [report]);
  const roomsResult = useMemo(() => {
    if (!report) return [];
    const input = report.input as any;
    const rooms = input.rooms || [];
    return rooms.length > 0 ? analyzeRooms(input, rooms) : [];
  }, [report]);
  const floorsResult = useMemo(() => report ? analyzeFloors(report.input as any) : null, [report]);
  const baziResult = useMemo(() => report ? analyzeResidentBazi(report.input as any) : null, [report]);

  /**
   * 将房间分析结果同步到户型图的 auspiciousness 字段。
   *
   * B5092 —— 原实现只盯 `[roomsResult]`，而它读的是 `floorPlan.rooms`：
   * **用户编辑户型图（增/改/删房间）后 `floorPlan.rooms` 变了、`roomsResult` 没变**
   * ⇒ effect 不重跑 ⇒ 新房间的吉利度永远不写进去（`exhaustive-deps` 报的就是这一条）。
   * 现：① 判据抽到 `syncRoomAuspiciousness()`（纯函数、可被单测直接驱动）；
   *     ② deps 补 `floorPlan.rooms` / `setFloorPlan`；
   *     ③ `changed === false` 时**不 setState** —— 这是防死循环的关键（写回后 rooms 变了、再次进来无变化即止）。
   */
  useEffect(() => {
    const { rooms, changed } = syncRoomAuspiciousness(floorPlan.rooms, roomsResult);
    if (changed) setFloorPlan(prev => ({ ...prev, rooms }));
  }, [roomsResult, floorPlan.rooms, setFloorPlan]);

  return {
    xingjiaGeo, osmFailed, xingjiaEnvirons, xingjiaTags,
    dayHourFeixing, dutianSha, externalShaAnnotations, yangMapAnnotations,
    liushiResult, liushiTags,
    handleAnalyze, toggleSchool,
    activeResult, flyingStarChart, bazhaiChart, doorDir, masterDir, stoveDir,
    liunianData, roomLuckData, houseMarkers, houseLiunianMarkers,
    luopanAuspicious, luopanInauspicious,
    zhaiyunResult, roomsResult, floorsResult, baziResult,
  };
}

/** 派生数据集合类型：供 JSX 拆分子组件以单 prop 传递 */
export type YangDerived = ReturnType<typeof useYangDerived>;
