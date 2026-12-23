/**
 * 阴宅面板派生数据层（阶段1-11 拆分自 FengshuiYinPanel）
 *
 * 输入 effectiveReport（含手动修正合并后的报告）等最小上下文，
 * 输出全部派生展示数据（穴位/龙脉/水法/砂法/罗盘方位/标注合并等）。
 * 纯派生：不持有任何自身状态，供地图视图 / 结果面板 / Cesium 场景共同消费。
 */

import { useMemo } from 'react';
import { applyDensity, type DisplayFeature } from '../../../utils/display_filter';
import { LAYER_DISPLAY_CONFIGS, effectiveDensity, useLayerDisplayStore } from '../../../stores/layerDisplayStore';
import type {
  FengshuiReport, FourSymbols, WaterFeature,
  DragonVeinFeatures, MingTangFeature, XuePoint, MountainFeature, DragonVein,
} from '../../../engine/fengshui/types';
import type { MapAnnotation } from '../../../engine/fengshui/annotation_schema';
import { buildSatelliteAnnotations } from '../../../engine/fengshui/yin/satellite_annotations';
import { detectDepressions } from '../../../engine/fengshui/yin/hydrology_flow';
import { assessSiteDrainage } from '../../../engine/fengshui/yin/site_drainage_link';
import { VEIN_CONTRACT_RENDER_MIN } from '../../../engine/fengshui/yin/vein_contract';
import { perfTrace } from '../../../utils/perf_trace';
import { buildXingjiaSketch, sketchToAnnotations, type SketchStylePreset } from '../../../engine/fengshui/yin/xingjia_sketch';
import { buildDragonVeinHierarchy } from '../../../engine/fengshui/yin/dragon_vein';
import type { DragonVeinTree } from '../../../engine/fengshui/yin/dragon_vein';

/** 24山→罗盘角度：单源化（阶段三 4.1-3）——唯一定义在 terrain_map_config.ts，此处导入消费 */
import { MOUNTAIN_ANGLES } from '../../visualizations/terrain_map/terrain_map_config';

export interface UseYinDerivedArgs {
  effectiveReport: FengshuiReport | null;
  activeXueIndex: number;
  selectedPoint: [number, number] | null;
  physicalAnnotations: MapAnnotation[];
  /** 完整 DEM 网格（useYinAnalysis 持有）；供增强模式等高线/山体阴影使用 */
  fullDemData?: import('../../../engine/fengshui/yin/terrain').DEMGrid | null;
  /** 形峦线稿风格（null=不渲染线稿层；'hand-drawn' 手绘风 / 'vector' 数字矢量风） */
  sketchStyle?: 'hand-drawn' | 'vector' | null;
}

export type YinDerived = ReturnType<typeof useYinDerived>;

export function useYinDerived({ effectiveReport, activeXueIndex, selectedPoint, physicalAnnotations, fullDemData, sketchStyle }: UseYinDerivedArgs) {
  // 解析报告数据（消费合并后的 effectiveReport，手动修正自动同步下游）
  const mainResult = effectiveReport?.results[0];
  const demInfo = mainResult?.details?.dem as { width: number; height: number; resolution: number; bbox: number[]; metadata?: { source?: string; quality?: { source: string; resolution: number; validRate: number; estimatedAccuracy: number; level: string }; partialCoverage?: { tilesOk: number; tilesTotal: number; failed: number; timedOut?: number; failedRects?: number[][] }; /** B4382：引擎侧降级说明（限流/低有效比例/低分辨率/陈旧缓存）—— 面板必须显示 */ warning?: string; degraded?: boolean; /** B4382b：分辨率降级原因（Copernicus 路径只写这个） */ degradationReason?: string } } | undefined;
  const bestPoints = (mainResult?.details?.bestPoints as any[]) || [];
  const dragonVeins = (mainResult?.details?.dragonVeins as any[]) || [];

  // ── 龙脉重构：标准输出契约（后端唯一出口，前端零重算）──
  // contractVersion 不匹配 → 显式兜底提示而不是错绘/自行重算
  const veinStandardRaw = mainResult?.details?.veinStandard as import('../../../engine/fengshui/yin/vein_contract').DragonVeinStandardOutput | undefined;
  // 契约 v2 增补式升级（寻龙点穴优化 3.1）：v1 字段全保留，v1/v2 渲染路径均可用，
  // 只拒绝低于 1 的未知版本
  // 契约版本 import 化（阶段三 4.1-3）：渲染端最低期望由引擎契约模块单源定义
  const CONTRACT_VERSION_MIN = VEIN_CONTRACT_RENDER_MIN;
  const veinContractMismatch = veinStandardRaw != null && veinStandardRaw.contractVersion < CONTRACT_VERSION_MIN;
  const veinStandard = veinContractMismatch ? undefined : veinStandardRaw;
  const veinStandardWarnings: string[] = [];
  if (veinContractMismatch) {
    veinStandardWarnings.push(`龙脉数据引擎版本不一致（契约 v${veinStandardRaw.contractVersion}，渲染端最低期望 v${CONTRACT_VERSION_MIN}），已回退旧渲染管线`);
  }
  if (veinStandard) {
    veinStandardWarnings.push(...(veinStandard.meta.warnings ?? []));
    if ((veinStandard.meta.demQuality?.score ?? 1) < 0.5) {
      veinStandardWarnings.push('DEM 质量总分低于 0.5，建议升级数据源或使用人工校正');
    }
  }
  // B3282：寻龙降级归因（低分 DEM 瓶颈可读化——「寻龙层空/仅合成参考脉」不得读作「此地无龙」）
  const veinDegradation = (mainResult?.details as { veinDegradation?: { level: string; causes: string[]; actions: string[]; realVeinCount: number; syntheticOnly: boolean } } | undefined)?.veinDegradation;
  if (veinDegradation && veinDegradation.level !== 'ok') {
    for (const c of veinDegradation.causes) {
      if (!veinStandardWarnings.includes(c)) veinStandardWarnings.push(c);
    }
  }

  const waterFeatureCount = (mainResult?.details?.waterFeatures as number) || 0;
  /**
   * B5438 —— 来去水按当前候选取：`details.waterDetails` 是 bestPoints[0] 投影，
   * 每个候选的 `waterDetails` 在 bestPoints[i] 上（真实报告当前恰好相同，结构上必须按穴）。
   */
  type WaterDetailsLite = { entry?: string; exit?: string; sanheResult?: string; waterGate?: string };
  const activeWaterDetails = ((bestPoints[activeXueIndex] || bestPoints[0]) as { waterDetails?: WaterDetailsLite } | undefined)?.waterDetails;
  /**
   * B5453 —— 当前候选**缺少** waterDetails 时不能回落主穴；
   * 只有没有任何候选（bestPoints 空）才用顶层。
   */
  const waterDetails: WaterDetailsLite | undefined = (bestPoints[activeXueIndex] || bestPoints[0])
    ? activeWaterDetails
    : (mainResult?.details?.waterDetails as WaterDetailsLite | undefined);
  // 当前活跃穴位索引
  const activePoint = (bestPoints[activeXueIndex] || bestPoints[0]) as XuePoint | undefined;
  // 龙脉按距穴距离分级过滤（用户诉求：5/10/15km 分级，不影响查看与连续性）：
  //  - ≤5km：主脉+全部支脉（穴场核心，完整绘制）
  //  - 5-10km：主脉+高分支脉（strength≥60），弱支不画
  //  - 10-15km：主脉+最强支脉（strength≥75）
  //  - >15km：不画（远离穴位，与寻龙顺序无关，占满屏）
  // 平原龙/山龙同规则（距离是核心维度，与地形无关）
  // 龙脉重构 F2：删除前端按距穴距离过滤（前端禁止重算几何）。
  // 剪枝/排序/分级全部由后端契约完成（branchVeins 已按 strength 降序剪枝）；
  // 展示级显隐仍由 VeinListPanel 开关控制（veinHidden，纯显示层）。
  const dragonVeinsFiltered = useMemo(() => {
    // B3700：分析期面板会反复重算派生数据 —— 先量清楚"重算了几次、每次多久"
    const t0 = performance.now();
    try {
    if (!veinStandard) return dragonVeins;                       // 无契约（旧报告）：保持旧行为
    if (!veinStandard.mainVein && veinStandard.branchVeins.length === 0) return dragonVeins;
    const fromMain = veinStandard.mainVein
      ? [{
          level: 'main', strength: veinStandard.mainVein.strength, path: veinStandard.mainVein.path,
          // 阶段三 4.1-2 几何透传：pathFull（续接虚线）/segments（W12 段样式）/gorges/turnPoints（转角标注）
          pathFull: veinStandard.mainVein.pathFull,
          segments: veinStandard.mainVein.segments,
          gorges: veinStandard.mainVein.gorges,
          turnPoints: veinStandard.mainVein.turnPoints,
          sinuosity: veinStandard.mainVein.sinuosity, ridgeContinuity: veinStandard.mainVein.ridgeContinuity,
          truncated: veinStandard.mainVein.truncated,
          synthetic: veinStandard.mainVein.pathSynthetic ?? false,
          // B3388：契约透传（原先映射丢字段 → 面板永远看不到平洋判据/兜底标记）
          plainDragon: veinStandard.mainVein.plainDragon,
          plainFallback: veinStandard.mainVein.plainFallback,
        }]
      : [];
    const fromBranches = veinStandard.branchVeins.map((b: NonNullable<typeof veinStandard>['branchVeins'][number]) => ({
      level: 'branch', strength: b.strength, path: b.path,
      pathFull: b.pathFull,
      sinuosity: b.sinuosity, ridgeContinuity: b.ridgeContinuity,
      truncated: b.truncated, synthetic: b.synthetic ?? false,
      gorges: undefined,
      renderStyle: b.renderStyle,
      plainDragon: b.plainDragon,
      plainFallback: b.plainFallback,
    }));
    return [...fromMain, ...fromBranches];
    } finally {
      perfTrace('YinDerived', `dragonVeinsFiltered ${Math.round(performance.now() - t0)}ms`);
    }
  }, [veinStandard, dragonVeins]);
  const activeFourSymbols = activePoint?.features?.fourSymbols as FourSymbols | undefined;
  /** B5452：当前穴缺字段不回落到主穴（同 B5450/B5451）。 */
  const fourSymbolsData = (activePoint ? activeFourSymbols : (mainResult?.details?.fourSymbols as FourSymbols | undefined));

  const waterFeaturesData = (mainResult?.details?.waterFeaturesList as WaterFeature[] | undefined) || [];
  /**
   * B5437 —— 水口按当前候选穴取：`bestPoints[i].waterGateInfo` 是各自 waterExit 算出的水口，
   * 顶层 `details.waterGateInfo` 只是 bestPoints[0] 投影；切候选后位置/关锁会不同。
   */
  const activeWaterGate = (activePoint as { waterGateInfo?: unknown } | undefined)?.waterGateInfo;
  /**
   * B5450 —— 当前穴**没有** waterGateInfo（无 waterExit）时，不能回落到主穴水口；
   * 只有 activePoint 本身不存在（无候选）才用顶层。
   */
  const waterGateData = (activePoint ? activeWaterGate : mainResult?.details?.waterGateInfo) as {
    position: [number, number]; isLocked: boolean; lockLevel?: 'full' | 'half' | 'none';
  } | undefined;
  /**
   * B5435 —— 朝案山按**当前候选穴**取，而不是恒取主穴顶层副本：
   * `details.facingMountain/tableMountain` 是 bestPoints[0] 的投影；
   * 切换候选后 `activePoint.features` 才是该穴的朝案。
   */
  const activeFacingMountain = activePoint?.features?.facingMountain;
  const activeTableMountain = activePoint?.features?.tableMountain;
  /**
   * B5451 —— 当前穴没有朝/案山时不能回落到主穴的顶层投影；
   * 只有没有 activePoint 才用顶层（B5450 同族）。
   */
  const facingMountainData = (activePoint ? activeFacingMountain : mainResult?.details?.facingMountain) as (MountainFeature & { position: [number, number] }) | undefined;
  const tableMountainData = (activePoint ? activeTableMountain : mainResult?.details?.tableMountain) as (MountainFeature & { position: [number, number] }) | undefined;
  const terrainType = (mainResult?.details?.terrainType as 'mountain' | 'hilly' | 'flat' | undefined) || 'flat';
  /**
   * B5436 —— 乐山/鬼山同样按当前候选穴取：`details.leShan/guiShan` 是 bestPoints[0] 投影。
   * 当前穴有 detail 时以它为准（found=false 也不回落到主穴），没有 detail 才回落顶层。
   */
  const activeLe = activePoint?.leShanDetail as { found?: boolean } | undefined;
  const activeGui = activePoint?.guiShanDetail as { found?: boolean } | undefined;
  const leShanData = (activeLe ? (activeLe.found ? activeLe : undefined) : mainResult?.details?.leShan) as { position: [number, number]; direction: string; height: number; distance: number; shape: string; score?: number } | undefined;
  const guiShanData = (activeGui ? (activeGui.found ? activeGui : undefined) : mainResult?.details?.guiShan) as { position: [number, number]; direction: string; height: number; distance: number; shape: string; score?: number } | undefined;
  // 阶段五批3：富信息版（含未找到时的原因说明，找不到时引擎仍写 detail）
  const leShanDetailData = (activePoint ? activePoint.leShanDetail : mainResult?.details?.leShanDetail) as { found: boolean; direction?: string; height?: number; distance?: number; shape?: string; reason?: string } | undefined;
  const guiShanDetailData = (activePoint ? activePoint.guiShanDetail : mainResult?.details?.guiShanDetail) as { found: boolean; direction?: string; height?: number; distance?: number; shape?: string; reason?: string } | undefined;
  const activeMingTang = activePoint?.features?.mingTang as MingTangFeature | undefined;
  const mingTangData = (activePoint ? activeMingTang : (mainResult?.details?.mingTang as MingTangFeature | undefined));
  const activeDragonFeatures = activePoint?.dragonFeatures as DragonVeinFeatures | undefined;
  const dragonFeaturesData = (activePoint ? activeDragonFeatures : (mainResult?.details?.dragonFeatures as DragonVeinFeatures | undefined));
  // 增强模式等高线/山体阴影：优先用完整 DEM 网格（useYinAnalysis 持有，等高线/山体阴影依赖真实高程矩阵）；
  // 回退读 details.dem（引擎 DEMGrid 产出端，幽灵键 demGrid 裁决修复：引擎从不写 demGrid）。
  // Float32Array/普通对象均可（JSON 缓存往返后 Float32Array→普通对象）
  const demGridData = useMemo<{ data: number[][]; bounds: [[number, number], [number, number]] } | undefined>(() => {
    const t0 = performance.now();
    try {
    const src = (fullDemData?.data && fullDemData.width > 0 && fullDemData.height > 0)
      ? fullDemData
      : (mainResult?.details?.dem as { data: unknown; width: number; height: number; bbox: number[] } | undefined);
    if (!src?.data || !(src.width > 0) || !(src.height > 0)) return undefined;
    const w = src.width;
    // Float32Array 直读；JSON 往返后是普通对象（索引值散落在 value 上）→ Object.values 兜底
    const flat = src.data instanceof Float32Array
      ? src.data
      : Float32Array.from(Object.values(src.data as Record<string, number>));
    const data: number[][] = [];
    for (let r = 0; r < src.height; r++) {
      const row: number[] = [];
      for (let c = 0; c < w; c++) row.push(flat[r * w + c]);
      data.push(row);
    }
    const [w1, s1, e1, n1] = src.bbox as [number, number, number, number];
    return { data, bounds: [[s1, w1], [n1, e1]] as [[number, number], [number, number]] };
    } finally {
      perfTrace('YinDerived', `demGridData ${Math.round(performance.now() - t0)}ms/${fullDemData ? `${fullDemData.width}x${fullDemData.height}` : 'report.dem'}`);
    }
  }, [fullDemData, mainResult]);
  const facingDegree = mainResult?.details?.facing as number | undefined;
  // 引擎存储 sitting 为度数(number)，sittingMountainName 为 24 山名称(string)
  const sittingMountainName = mainResult?.details?.sittingMountainName as string | undefined;
  const sittingData = mainResult?.details?.sitting as number | undefined;

  // D18：卫星图标识扩容（四象范围面/明堂/水口/朝案山连线/坐向轴/流年煞方）
  const satelliteAnnotations = useMemo<MapAnnotation[]>(() => {
    const xue = (activePoint?.coordinates as [number, number] | undefined) || selectedPoint;
    if (!xue || !mainResult) return [];
    return buildSatelliteAnnotations({
      xuePosition: xue,
      facingDegree,
      sittingMountainName,
      fourSymbols: fourSymbolsData,
      mingTang: mingTangData,
      waterGate: waterGateData,
      facingMountain: facingMountainData,
      tableMountain: tableMountainData,
      // B2523：多源水体校验结论透传（details.satelliteWaterCross，B2517 引擎产出）
      waterCross: (mainResult?.details?.satelliteWaterCross ?? null) as Parameters<typeof buildSatelliteAnnotations>[0]['waterCross'],
    });
  }, [mainResult, activePoint, selectedPoint, facingDegree, sittingMountainName, fourSymbolsData, mingTangData, waterGateData, facingMountainData, tableMountainData]);

  // 合并 D15 物理环境 + D16 聚类 + D18 卫星标识 + E1 扩展分析标注，统一走 R6 渲染管道
  const extendedAnnotationsData = (mainResult?.details?.extendedAnnotations as MapAnnotation[] | undefined) || [];
  const mergedAnnotations = useMemo<MapAnnotation[]>(
    () => [...physicalAnnotations, ...satelliteAnnotations, ...extendedAnnotationsData],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [physicalAnnotations, satelliteAnnotations, mainResult],
  );

  // 形峦线稿层（参考图复刻）：双风格预设（hand-drawn 手绘风 / vector 矢量风）；null = 关闭
  const sketchAnnotations = useMemo<MapAnnotation[]>(() => {
    if (!sketchStyle) return [];
    /**
     * B4071 — **本地构造龙脉树**（此前读 `details.dragonVeinTree`，而引擎从不产出 ⇒ 恒 null）。
     *
     * `buildDragonVeinHierarchy` 在 `dragon_vein.ts` 里实现完整（含"分支与主脉 <2km 才挂 main"的父子判定），
     * 但 `index.ts` **一次都没调用** ⇒ 形家线稿的树状层级标注从未生效。
     *
     * 处置：面板侧用**已有的 `dragonVeins`** 纯构造，而不是让引擎把同一批脉再透出一份
     * （`DragonVein` 含 path，翻倍透出会让报告体积明显变大 —— B4070 刚把 pathFull 排掉）。
     */
    const veinTree: DragonVeinTree | null =
      Array.isArray(dragonVeins) && dragonVeins.length > 0
        ? (mainResult?.details?.dragonVeinTree as DragonVeinTree | null)
          ?? buildDragonVeinHierarchy(dragonVeins as DragonVein[])
        : null;
    // 父母山坐标（线稿绘制半径基准：穴→父母山距离；dragonFeatures 无则 chain 中 fumu）
    const parentMountain: [number, number] | null =
      (dragonFeaturesData as any)?.parentMountain ?? null
      ?? ((mainResult?.details?.dragonFeatures as any)?.parentMountain ?? null)
      ?? ((dragonFeaturesData as any)?.dragonRoute?.chain?.find((c: any) => c.key === 'fumu')?.pos ?? null);
    const layer = buildXingjiaSketch({
      veinTree,
      veins: dragonVeins as DragonVein[],
      xue: activePoint ?? null,
      candidateXues: (bestPoints as XuePoint[]).slice(0, 3),
      parentMountain,
      // 主脉骨架线数据：寻龙主线沿线要素（太祖→少祖→父母→…→结穴）
      dragonChain: (dragonFeaturesData as any)?.dragonRoute?.chain ?? null,
      fourSymbols: fourSymbolsData,
      // 来水/去水从 waterFeaturesData 过滤（引擎产出 waterFeaturesList 数组，无 waterEntryInfo 字段）
      waterEntry: (waterFeaturesData as WaterFeature[]).find(w => w.flowType === '来水') ?? null,
      waterExit: (waterFeaturesData as WaterFeature[]).find(w => w.flowType === '去水') ?? null,
      waterGate: waterGateData ? { position: waterGateData.position, isLocked: waterGateData.isLocked } : null,
      yaoStars: (mainResult?.details?.yaoStars as { position: [number, number]; name?: string }[] | undefined),
      facingMountain: facingMountainData,
      stylePreset: sketchStyle as SketchStylePreset,
    });
    return sketchToAnnotations(layer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sketchStyle, mainResult, activeXueIndex]);

  // 禄马贵人数据提取（引擎返回对象格式，需提取 direction 字段）
  const luMaGuiRenData = useMemo(() => {
    const lmg = (mainResult?.details as any)?.luMaGuiRen || (activePoint as any)?.luMaGuiRen;
    if (!lmg) return undefined;
    // 兼容引擎对象格式（lu/ma 是含 direction 字段的对象）和字符串格式
    const luDir = typeof lmg.lu === 'string' ? lmg.lu : lmg.lu?.direction || lmg.lu?.diZhi;
    const maDir = typeof lmg.ma === 'string' ? lmg.ma : lmg.ma?.direction || lmg.ma?.diZhi;
    const guiList: any[] = Array.isArray(lmg.guiRen) ? lmg.guiRen : Array.isArray(lmg.gui) ? lmg.gui : [];
    return {
      lu: luDir ? { dir: luDir, angle: MOUNTAIN_ANGLES[luDir] ?? 0 } : undefined,
      ma: maDir ? { dir: maDir, angle: MOUNTAIN_ANGLES[maDir] ?? 0 } : undefined,
      gui: guiList.map((g: any) => {
        const dir = typeof g === 'string' ? g : g.direction || g.diZhi;
        return { dir, angle: MOUNTAIN_ANGLES[dir] ?? 0 };
      }),
    };
  }, [mainResult, activePoint]);

  // 黄泉方位数据（使用24山名称查找，非度数）
  const huangQuanData = useMemo(() => {
    const sitting = sittingMountainName;
    if (!sitting) return null;
    const HUANG_QUAN_MAP: Record<string, string> = {
      '庚': '坤', '丁': '坤', '乙': '巽', '丙': '巽',
      '甲': '艮', '癸': '艮', '辛': '乾', '壬': '乾',
    };
    const forbidden = HUANG_QUAN_MAP[sitting];
    if (!forbidden) return null;
    return { forbidden, angle: MOUNTAIN_ANGLES[forbidden] ?? 0 };
  }, [sittingMountainName]);

  // 九星水法方位数据（B4771）——引擎 `details.nineStarDirections`（八方位 × 九星）。
  // 引擎不产出（坐山非法 / 旧报告）⇒ undefined（图层不画，不留“未知”标签）。
  const nineStarData = useMemo(() => {
    const list = (activePoint as any)?.nineStarDirections || (mainResult?.details as any)?.nineStarDirections;
    if (!Array.isArray(list) || list.length === 0) return undefined;
    return list
      .filter((n: any) => n && typeof n.angle === 'number' && Number.isFinite(n.angle) && n.star && n.star !== '未知')
      .map((n: any) => ({
        dir: String(n.dir ?? ''),
        angle: n.angle,
        star: String(n.star),
        luck: (n.luck === 'auspicious' || n.luck === 'inauspicious') ? n.luck : 'neutral',
      }));
  }, [activePoint, mainResult]);

  // 案朝山三层体系（引擎返回中文type且无position，需转换）
  /**
   * B4730：朝案分层的**判定依据**（三档全空时 2D 要能写出"为什么没有"）。
   * 与 mountainLayersData 同步来源：点级优先，其次 details 顶层。
   */
  const mountainLayersBasisData = useMemo(() => {
    const b = (activePoint as any)?.mountainLayersBasis || (mainResult?.details as any)?.mountainLayersBasis;
    return b && typeof b === 'object' ? b : undefined;
  }, [activePoint, mainResult]);

  const mountainLayersData = useMemo(() => {
    const ml = (activePoint as any)?.mountainLayers || (mainResult?.details as any)?.mountainLayers;
    if (!ml || !Array.isArray(ml) || ml.length === 0) return undefined;
    const typeMap: Record<string, 'near' | 'mid' | 'far'> = { '近案': 'near', '中案': 'mid', '远朝': 'far' };
    const facingDeg = (mainResult?.details as any)?.facing as number | undefined;
    const xueCoord = activePoint?.coordinates as [number, number] | undefined;
    if (!facingDeg || !xueCoord) return undefined;
    return ml.map((item: any) => {
      const mappedType: 'near' | 'mid' | 'far' = typeMap[item.type] || 'near';
      const dist = item.distance || 0;
      // 从穴位沿朝向方向计算位置
      const rad = facingDeg * Math.PI / 180;
      const pos: [number, number] = [
        xueCoord[0] + (dist / 111000) * Math.cos(rad),
        xueCoord[1] + (dist / (111000 * Math.cos(xueCoord[0] * Math.PI / 180))) * Math.sin(rad),
      ];
      return { type: mappedType, name: item.type, distance: dist, position: pos };
    });
  }, [activePoint, mainResult]);

  // 日月堂内外分区
  const mingTangDetailData = useMemo(() => {
    const mt = (activePoint?.features as any)?.mingTang || mingTangData;
    if (!mt) return undefined;
    return {
      innerArea: (mt as any).innerArea,
      outerArea: (mt as any).outerArea,
      innerCenter: (mt as any).innerCenter,
      outerCenter: (mt as any).outerCenter,
    };
  }, [activePoint, mingTangData]);

  /**
   * B4772 —— 随龙水 / 元辰水（`details.suiLongWater` / `details.yuanChenWater`）。
   * 幽灵键裁决里「引擎无产出」的那两项：现由 `suilong_yuanchen_water.ts` 产出，
   * 判据为「走向平行且贴身」/「发源近祖山 + 水尾入堂 + 曲屈」。无合格水体 ⇒ undefined（不画）。
   */
  const suiLongWaterData = useMemo(() => {
    const w = (activePoint as any)?.suiLongWater || (mainResult?.details as any)?.suiLongWater;
    if (!w || typeof w !== 'object') return undefined;
    if (!Number.isFinite(w.waterIndex)) return undefined;
    return w as {
      waterIndex: number; kind?: string; minDistM: number; meanDistM: number; lengthM: number;
      parallelDeg: number; source?: 'osm' | 'dem_inferred'; judgment: string; note: string;
    };
  }, [activePoint, mainResult]);

  const yuanChenWaterData = useMemo(() => {
    const w = (activePoint as any)?.yuanChenWater || (mainResult?.details as any)?.yuanChenWater;
    if (!w || typeof w !== 'object') return undefined;
    if (!Number.isFinite(w.waterIndex)) return undefined;
    return w as {
      waterIndex: number; kind?: string; sourceDistM: number; mouthDistM: number; lengthM: number;
      sinuosity: number; source?: 'osm' | 'dem_inferred'; reversed: boolean; judgment: string; note: string;
    };
  }, [activePoint, mainResult]);

  // OSM 水体/道路数据
  const osmWaterData = (mainResult?.details as any)?.osmWaterBodies as Array<{ name: string; type: string; distance: number }> | undefined;
  const osmRoadData = (mainResult?.details as any)?.osmRoads as Array<{ name: string; type: string; distance: number }> | undefined;
  // 卫星 NDWI 栅格（引擎已写入 details，供 2D/3D 水体 overlay）
  // 第 1 轮评审 SHOULD-FIX 5：JSON 缓存往返后 Float32Array→普通数组且 NaN→null，
  // satelliteToDataURL 的 Number.isNaN(null)===false 会误判无效像元为有效 → 整块绿罩；此处归一化回 NaN
  const satelliteIndexData = (mainResult?.details as any)?.satelliteIndex
    ? (() => {
        const raw = (mainResult?.details as any)?.satelliteIndex as { grid: ArrayLike<number>; cols: number; rows: number; bounds: [number, number, number, number]; min: number; max: number; validCount: number };
        if (!raw || !raw.grid) return undefined;
        // 第 3 轮评审 SHOULD-FIX：JSON.stringify(Float32Array) 产出普通对象（非数组），Array.isArray=false；
        // 用 Object.values 兜底缓存命中路径（否则卫星叠加全透明失效）
        const grid = raw.grid instanceof Float32Array
          ? raw.grid
          : Float32Array.from(Object.values((raw.grid as unknown) as Record<string, number>), v => (v === null || v === undefined || Number.isNaN(v)) ? NaN : v);
        return { ...raw, grid } as import('../../../engine/fengshui/yin/satellite_index').SatelliteIndexResult;
      })()
    : undefined;
  // F8 砂体朝向（青龙/白虎 朝穴/反背，评分同源，供可视化箭头）
  const sandOrientationData = (mainResult?.details as any)?.xueSandOrientation as { qinglong: { type: string; delta: number; peakHeight: number; distance: number; evidence: string }; baihu: { type: string; delta: number; peakHeight: number; distance: number; evidence: string }; delta: number } | undefined;

  // 禽星：幽灵键裁决修复——真实生产端 guanGuiQinYao（R15-T1.7，kind='禽星'，水口镇者）。
  // 地图契约（TerrainMap/Terrain3DView）期望单对象 {position, name}；列表契约见 qinXingListData
  const qinXingData = useMemo(() => {
    const items = (activePoint?.dragonFeatures as { guanGuiQinYao?: Array<{ kind: string; pos: [number, number]; distM: number; desc: string }> } | undefined)?.guanGuiQinYao;
    const qin = items?.find(it => it.kind === '禽星');
    if (!qin) return undefined;
    return { position: qin.pos, name: qin.desc, distM: qin.distM };
  }, [activePoint]);
  /** 禽星列表形态（VeinListPanel 清单契约） */
  const qinXingListData = useMemo(() => {
    const items = (activePoint?.dragonFeatures as { guanGuiQinYao?: Array<{ kind: string; pos: [number, number]; distM: number; desc: string }> } | undefined)?.guanGuiQinYao;
    const qins = (items ?? []).filter(it => it.kind === '禽星');
    return qins.length ? qins.map(q => ({ position: q.pos, name: q.desc, distM: q.distM, desc: q.desc })) : null;
  }, [activePoint]);

  // 构造传给 TerrainMap 的 xuePoints
  // B1077：逐穴排水判读（≤25 万格守卫 + advisory-only，失败置 null 不阻断）
  const drainageByXue = useMemo<(string | null)[]>(() => {
    try {
      const grid = (fullDemData?.data && fullDemData.width * fullDemData.height > 0
        && fullDemData.width * fullDemData.height <= 250000) ? fullDemData : null;
      if (!grid) return bestPoints.map(() => null);
      const dep = detectDepressions(grid, { minDepth: 0.5 });
      return bestPoints.map((p: any) =>
        assessSiteDrainage(p.coordinates, dep, grid)?.level ?? null);
    } catch {
      return bestPoints.map(() => null);
    }
  }, [bestPoints, fullDemData]);

  const terrainXuePoints = useMemo(() => bestPoints.map((p: any, i: number) => ({
    coordinates: p.coordinates,
    score: p.score,
    scores: p.scores,
    features: p.features || {},
    notes: p.notes || '',
    luopan: p.luopan,
    guaPosition: p.guaPosition,
    dragonFeatures: p.dragonFeatures,
    xueType: p.xueType,
    drainage: drainageByXue[i] ?? null,
  })), [bestPoints, drainageByXue]);

  // 阶段五批3 展示补齐：引擎已产出但面板未暴露的契约键（details 顶层）
  const candidateCount = mainResult?.details?.candidateCount as number | undefined;
  // B1582：点穴过滤统计透出（剔除/合成脉跳过，面板诚实展示）
  // B4459：新增 `evaluated` / `cappedFrom`（范围过大时候选被等间隔抽样，必须让用户看见）
  const xueFilterStats = mainResult?.details?.xueFilterStats as {
    total: number; kept: number; noVeinProximity: number; synthSkip: boolean;
    evaluated?: number; cappedFrom?: number;
  } | null | undefined;
  const wangXiangData = mainResult?.details?.wangXiang as import('../../../engine/fengshui/luopan_engine').WangXiangResult | undefined;
  const sanheComprehensiveData = mainResult?.details?.sanheComprehensive as { score: number; notes: string } | undefined;
  const ancientCriteria = mainResult?.details?.ancientScoringCriteria as Record<'dragon' | 'sand' | 'water' | 'xue' | 'facing', { references: string[]; description: string }> | undefined;
  const curvatureStatsData = mainResult?.details?.curvatureStats as { convexRatio: number; concaveRatio: number; straightRatio: number; avgProfileCurvature: number } | undefined;
  const dragonClassificationData = mainResult?.details?.dragonClassification as import('../../../engine/fengshui/yin/dragon_classify').DragonClassification | undefined;
  // B2607 龙真伪联合裁断（人子须知 L476「只入首近穴数节内察之」；真/存疑/假三态）
  const dragonAuthenticityData = mainResult?.details?.dragonAuthenticity as
    | import('../../../engine/fengshui/yin/dragon_classify').DragonAuthenticityVerdict | undefined;
  const extendedSandsData = mainResult?.details?.extendedSands as { sands: Array<{ name?: string; kind?: string; type?: string; direction?: string; distance?: number; tone?: string; confidence?: number; description?: string }>; features: string[] } | undefined;
  const waterExtendedData = mainResult?.details?.waterExtended as { cityForms: Array<{ result?: { form?: string; tone?: string; description?: string } }>; jiuqu: { description?: string } | null; xiaxuHejin: { description?: string } | null; tianmenDihu: { tianmenOpenness: number; dihuClosure: number; tianmenOpen: boolean; dihuClosed: boolean; description: string } | null; waterJu?: { ju: string; tone: string; verdict: string; evidence: string; confidence: number } | null } | undefined;
  const xingjiaElements = mainResult?.details?.xingjiaElements as Array<{ type: string; label: string }> | undefined;
  const xingjiaTokens = mainResult?.details?.xingjiaTokens as string[] | undefined;
  // B805 本地姜峦头诀（E1.6 结构化结果——三畏忌/下砂进神/过峡结穴预测）
  const bendijiangData = mainResult?.details?.bendijiang as
    | { sanwei: { checks: Array<{ name?: string; item?: string; violated: boolean; evidence?: string; passage?: { text?: string } }>; violatedCount: number; jinshen: { detected: boolean; evidence: string } }; gorgePredictions: Array<{ prediction: string; evidence: string; passage?: { text?: string } }> } | undefined;

  // 评分明细数据：幽灵键裁决修复（引擎写 bestPoints，每项含 scoreSummary）
  const activeScoreSummary = useMemo(() => {
    const bpd = bestPoints as Array<{ scoreSummary?: any }> | undefined;
    if (bpd?.[activeXueIndex]?.scoreSummary) return bpd[activeXueIndex].scoreSummary;
    // 否则用主 scoreSummary（仅当 activeIndex=0）
    if (activeXueIndex === 0) return mainResult?.details?.scoreSummary;
    return null;
  }, [bestPoints, activeXueIndex]);

  // 深度设计 M3：显示要素清单（引擎产出 relevanceScore）→ 密度过滤（display_filter）
  const displayFeaturesRaw = (mainResult?.details?.displayFeatures as DisplayFeature[] | undefined) || [];
  // 订阅密度（滑块变化 → 实时重算；原 useMemo 依赖缺失导致密度调整不实时）
  const gorgeDensitySub = useLayerDisplayStore(s => s.density['过峡']);
  const nodeDensitySub = useLayerDisplayStore(s => s.density['节点']);
  const indepDensitySub = useLayerDisplayStore(s => s.density['独立散点']);
  // 按图层密度过滤（过峡/剥换/节点支持密度调节；独立散点默认低密度）
  // 用户反馈：过峡/剥换数量太多——新增「仅显示与龙穴/龙脉相关」开关（默认开：
  // 主脉归属或距穴≤3km 或 relevanceScore≥85 才显示，其余隐藏）+ 图层总开关
  const gorgeLayerOnSub = useLayerDisplayStore(s => s.featureLayerVisible['过峡']);
  const peelLayerOnSub = useLayerDisplayStore(s => s.featureLayerVisible['剥换']);
  const gorgeRelatedOnlySub = useLayerDisplayStore(s => s.relatedOnly['过峡']);
  const peelRelatedOnlySub = useLayerDisplayStore(s => s.relatedOnly['剥换']);
  const displayFeatures = useMemo(() => {
    if (displayFeaturesRaw.length === 0) return displayFeaturesRaw;
    const gorgeDensity = effectiveDensity('过峡');
    const nodeDensity = effectiveDensity('节点');
    const indepDensity = effectiveDensity('独立散点');
    const xueLatLng = activePoint?.coordinates
      ? { lat: activePoint.coordinates[0], lng: activePoint.coordinates[1] }
      : undefined;
    /** 龙穴相关性判定：链角色归属 / 距穴≤3km / 高相关性 */
    const isXueRelated = (f: DisplayFeature): boolean =>
      !!f.chainRole || (f.relevanceScore ?? 0) >= 85 || (
        f.pos != null && xueLatLng != null && (() => {
          const dLat = (f.pos![0] - xueLatLng.lat) * 110540;
          const dLng = (f.pos![1] - xueLatLng.lng) * 111320 * Math.cos(f.pos![0] * Math.PI / 180);
          return Math.sqrt(dLat * dLat + dLng * dLng) <= 3000;
        })()
      );
    // 图层总开关（手工 checkbox，默认开）
    const gorgeLayerOff = gorgeLayerOnSub === false;
    const peelLayerOff = peelLayerOnSub === false;
    const gorges = gorgeLayerOff ? [] : displayFeaturesRaw.filter(f => f.kind === 'gorge')
      .filter(f => !gorgeRelatedOnlySub || isXueRelated(f));
    const peels = peelLayerOff ? [] : displayFeaturesRaw.filter(f => f.kind === 'peel')
      .filter(f => !peelRelatedOnlySub || isXueRelated(f));
    const nodes = displayFeaturesRaw.filter(f => f.kind === 'node');
    const others = displayFeaturesRaw.filter(f => f.kind !== 'gorge' && f.kind !== 'node' && f.kind !== 'peel');
    const filteredGorges2 = applyDensity(gorges, gorgeDensity, LAYER_DISPLAY_CONFIGS['过峡'].minScore, xueLatLng);
    const filteredPeels = applyDensity(peels, effectiveDensity('剥换'), LAYER_DISPLAY_CONFIGS['剥换'].minScore, xueLatLng);
    const filteredNodes = applyDensity(nodes, nodeDensity, 0, xueLatLng);
    const filteredIndep = applyDensity(others, indepDensity, 50, xueLatLng);
    return [...filteredGorges2, ...filteredPeels, ...filteredNodes, ...filteredIndep];
  }, [displayFeaturesRaw, activePoint, gorgeDensitySub, nodeDensitySub, indepDensitySub,
      gorgeLayerOnSub, peelLayerOnSub, gorgeRelatedOnlySub, peelRelatedOnlySub]);

  // 过峡质量过滤（旧硬编码 slice(0,3) 已废弃，由 M3 密度过滤接管）：
  // 从 displayFeatures 的 gorge 过滤结果转换（消费方用 coord/veinStrength 格式）；丢弃无 pos 的要素
  const displayGorges = displayFeatures.filter((f): f is DisplayFeature & { pos: [number, number] } => f.kind === 'gorge' && !!f.pos);
  const filteredGorges = useMemo(() => displayGorges.map(f => ({
    coord: f.pos,
    veinStrength: f.score,
  })), [displayGorges]);

  // B822 剥换/节点密度过滤结果透出（原返回键 displayFeatures 全链路零渲染——幽灵开关修复）
  const filteredPeels = useMemo(() => displayFeatures.filter((f): f is DisplayFeature & { pos: [number, number] } => f.kind === 'peel' && !!f.pos).map(f => ({
    coord: f.pos,
    score: f.score,
  })), [displayFeatures]);
  const filteredNodes = useMemo(() => displayFeatures.filter((f): f is DisplayFeature & { pos: [number, number] } => f.kind === 'node' && !!f.pos).map(f => ({
    coord: f.pos,
    score: f.score,
  })), [displayFeatures]);

  // B501 穴情证佐透出（天心十道/分金/明堂聚气/毡唇——引擎已产出，此前前端零消费）
  const xueQingDerived = veinStandard?.meta.xueQing;
  return {
    mainResult, demInfo, bestPoints,
    veinStandard, veinStandardWarnings, veinDegradation, xueQingDerived,
    // 渲染消费过滤后的龙脉（按距穴距离分级）；sketchAnnotations 内部用原始 dragonVeins
    dragonVeins: dragonVeinsFiltered,
    waterFeatureCount, waterDetails,
    activePoint, fourSymbolsData, waterFeaturesData, waterGateData,
    facingMountainData, tableMountainData, terrainType, leShanData, guiShanData,
    mingTangData, dragonFeaturesData, demGridData, facingDegree,
    sittingMountainName, sittingData,
    satelliteAnnotations, mergedAnnotations, sketchAnnotations,
    luMaGuiRenData, huangQuanData, nineStarData, mountainLayersData, mountainLayersBasisData,
    suiLongWaterData, yuanChenWaterData,
    mingTangDetailData, osmWaterData, osmRoadData, satelliteIndexData, sandOrientationData,
    satelliteWaterEdge: (mainResult?.details as any)?.satelliteWaterEdge as undefined | {
      validPixels: number; waterPixels: number; waterRatio: number; shorelinePixels: number; pixelSizeM: number;
      nearest: { distanceM: number; bearingDeg: number; lat: number; lng: number } | null; note: string;
    },
    satelliteBuiltUp: (mainResult?.details as any)?.satelliteBuiltUp as undefined | {
      validPixels: number; lowVegRatio: number; note: string;
    },
    buildingCoverageCross: (mainResult?.details as any)?.buildingCoverageCross as undefined | {
      status: 'confirm' | 'osm_missing' | 'image_sparse' | 'both_silent' | 'unavailable';
      imageBuiltRatio: number | null; imageBlobCount: number | null; osmBuildingCount: number;
      note: string; needsManualCheck: boolean;
    },
    satelliteShorelineShape: (mainResult?.details as any)?.satelliteShorelineShape as undefined | {
      shape: 'embrace' | 'reverse_bow' | 'straight' | 'enclosed' | 'none';
      ringWaterRatios: number[]; minRingRatio: number; maxRingRatio: number; confidence: number; note: string;
    },
    existingXueEvaluation: (mainResult?.details as any)?.existingXueEvaluation as undefined | {
      coord: [number, number]; facing: number; level: 'good' | 'fair' | 'poor' | 'bad'; levelLabel: string;
      totalScore: number; dimensions: { dragon: number; sand: number; water: number; xue: number; facing: number };
      dragonRelation: { nearestVeinM: number | null; veinLevel: string | null; veinStrength: number | null; onVein: boolean; note: string };
      issues: { kind: 'sha' | 'pitfall'; name: string; severity?: 'high' | 'medium' | 'low'; distance?: number; direction?: number; description: string }[];
      suggestions: string[];
      bestFacing?: { facing: number; score: number; delta: number };
      /** B3308：与来龙入首相合的理想朝向 */
      idealFacingDeg?: number;
      /** B3309：数据质量与粗 DEM 置信限制 */
      dataQuality?: { demResolutionM: number; coarse: boolean; caveat?: string };
      veto?: { vetoed: boolean; reasons: string[] };

      /** B4411：五维评分明细（"为什么这一维只有这么多分"） */

      breakdowns?: Record<string, { dimension: string; totalScore: number; factors: Array<{ name: string; measurement: string; ideal?: string; contribution: number; reasoning?: string }> }>;

    },
    searchRangeReport: (mainResult?.details as any)?.searchRange as { mode: 'strict' | 'prefer'; radiusKm?: number; noCave?: boolean; bestInRange: boolean; bestOutOfRangeM: number; note: string } | undefined,
    osmBuildingsData: (mainResult?.details as any)?.osmBuildings ?? [],
    osmBridgesData: (mainResult?.details as any)?.osmBridges ?? [],
    osmTowersData: (mainResult?.details as any)?.osmTowers ?? [],
    osmRailwaysData: (mainResult?.details as any)?.osmRailways ?? [],
    qinXingData, qinXingListData,
    // 阶段五批3 展示补齐：引擎已产出但面板未暴露的契约键
    candidateCount, xueFilterStats, wangXiangData, sanheComprehensiveData, ancientCriteria, curvatureStatsData,
    dragonClassificationData, extendedSandsData, waterExtendedData, xingjiaElements, xingjiaTokens,
    dragonAuthenticityData,
    leShanDetailData, guiShanDetailData, bendijiangData,
    terrainXuePoints, drainageByXue, filteredGorges, filteredPeels, filteredNodes, activeScoreSummary,
    displayFeatures,
  };
}
