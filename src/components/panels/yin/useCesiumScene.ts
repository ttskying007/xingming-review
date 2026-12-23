/**
 * 阴宅面板 · Cesium 卫星3D 场景 hook（阶段1-11 拆分；R10-5.2 图层化）
 *
 * 从 FengshuiYinPanel 拆出：进入 cesium3d 模式时动态加载引擎（~10MB chunk），
 * 叠加龙脉/穴位/过峡/全要素标注/砂峰形体/热力贴图/水口/罗盘并飞至焦点；
 * 退出模式或卸载时销毁实例。拾取回调经 ref 转发最新闭包，避免 viewer 重建。
 *
 * R10-5.2：所有绘制按 layerKey 注册到引擎图层系统，layers 变化时调用
 * setLayerVisible 控制显隐，无需重建场景。
 */

import React, { useState } from 'react';
import type { MapAnnotation } from '../../../engine/fengshui/annotation_schema';
import type { YinDerived } from './useYinDerived';
import type { YinViewMode } from './YinToolbar';
import { heatmapToDataURL } from '../../visualizations/heatmap_overlay';
import { logger } from '../../../utils/logger';
import { useLayerDisplayStore } from '../../../stores/layerDisplayStore';
import { NODE_CHAIN_COLORS } from '../../../engine/fengshui/yin/vein_contract';

import { isChunkLoadFailure, reloadOnceForStaleChunk, STALE_CHUNK_HINT } from "../../../utils/chunk_reload.ts"; // B995：陈旧 chunk 自愈
/** Cesium 3D 视图龙脉 Entity 数量上限（clampToGround 实体过多拖垮 GPU/内存） */
const MAX_3D_VEINS = 15; // 3D 支脉数量封顶（用户实机：全量几十条转折密集满屏——仅主线+高分支脉）

/** Cesium 要素拾取信息卡（点击穴位/龙脉/四象等弹出；latlng 供手动修正录入） */
export interface CesiumPickInfo { title: string; detail?: string; latlng?: [number, number] }

interface UseCesiumSceneParams {
  viewMode: YinViewMode;
  derived: YinDerived;
  activeXueIndex: number;
  selectedPoint: [number, number] | null;
  mapCenter: [number, number];
  handleMapClick: (latlng: [number, number]) => void;
  handleBboxSelect: (b: [number, number, number, number]) => void;
  setError: (msg: string) => void;
  /** R10-5.2：图层开关状态（来自 YinToolbar 的图层控制） */
  layers: Record<string, boolean>;
  /** R10-5.2：图层切换回调 */
  toggleLayer: (layer: string, visible: boolean) => void;
}

export function useCesiumScene({
  viewMode, derived, activeXueIndex, selectedPoint, mapCenter,
  handleMapClick, handleBboxSelect, setError, layers, toggleLayer,
}: UseCesiumSceneParams) {
  const {
    mainResult, dragonVeins, waterGateData, facingMountainData, tableMountainData,
    leShanData, guiShanData, mergedAnnotations, sketchAnnotations, terrainXuePoints, filteredGorges,
    dragonFeaturesData, fourSymbolsData, waterFeaturesData, mingTangDetailData, facingDegree, sandOrientationData,
  } = derived;

  // Cesium 引擎实例（动态加载）
  const cesiumContainerRef = React.useRef<HTMLDivElement>(null);
  const cesiumEngineRef = React.useRef<any>(null);
  // 构造失败冻结标记：失败后不再因场景数据 deps 变化反复销毁重建 viewer（OpenMeteo 502 降级时
  // mainResult 持续变化曾触发无限重建循环 → Cesium 内部 `undefined entities` + 反复刷新地球）
  const cesiumFailedRef = React.useRef(false);
  // 幂等重建保护：deps 指纹缓存——核心引用集合未变时跳过重建（修复“卫星3D反复加载球”循环）
  const sceneFingerprintRef = React.useRef<string | null>(null);
  // 在途重建标记：重建是 async（下载 ~10MB chunk + 构造 Viewer），期间若 deps 变化
  // 而 cleanup 又设 cancelled，重建会被放弃 → 引擎永远 null → 一直 loading（用户日志实证）。
  // 此标记保证同一时间只有一个重建在途，后续触发复用/等待，不重复启动。
  const rebuildInflightRef = React.useRef(false);
  // B2741①：加载看门狗——chunk 下载/Viewer 构造/地形挂起（无 reject 无完成）时“加载中”永驻；
  // 45s 超时强制解除 loading 并给可操作提示（不冻结，允许切出重进）
  const loadWatchdogRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearLoadWatchdog = React.useCallback(() => {
    if (loadWatchdogRef.current != null) { clearTimeout(loadWatchdogRef.current); loadWatchdogRef.current = null; }
  }, []);
  // 组件真卸载标记（与 deps 变化的 cleanup 区分：只有卸载 effect 才置 true）
  const unmountedRef = React.useRef(false);
  // 装饰标注（合并标注+线稿）用 ref 转发：风格切换/标注变化【不】触发 Cesium 重建，
  // 由下方独立 effect 增量更新（用户实机：开线稿 → sketchAnn 10→0 跳变 → fp=changed →
  // 反复全量重建 → “加载中”黑屏；关闭后正常。根因即装饰项误入重建 deps）
  const annotationsRef = React.useRef<MapAnnotation[]>(mergedAnnotations);
  const sketchAnnRef = React.useRef<MapAnnotation[]>(sketchAnnotations);
  annotationsRef.current = mergedAnnotations;
  sketchAnnRef.current = sketchAnnotations;
  // 过峡标记（同治理：密度滑动条变化导致 filteredGorges 引用变化 → 不应触发全量重建）
  const gorgesRef = React.useRef(filteredGorges);
  gorgesRef.current = filteredGorges;
  // 龙脉单脉调试：veinHidden（key=`龙脉:${i}` 原始索引 / 'route'）——不触发重建，
  // 由图层显隐机制（setLayerVisible）即时切换；ref 供重建闭包读最新值
  const veinHidden = useLayerDisplayStore((s) => s.veinHidden);
  const veinHiddenRef = React.useRef(veinHidden);
  veinHiddenRef.current = veinHidden;
  const [cesiumPickInfo, setCesiumPickInfo] = useState<CesiumPickInfo | null>(null);
  // P2-A6：Cesium 首次进入加载进度（~10MB chunk 下载 + 场景绘制阶段）
  const [cesiumLoading, setCesiumLoading] = useState(false);
  // B2741①：loading 实时镜像（看门狗回调读 ref 非 state 快照）
  const cesiumLoadingRef = React.useRef(false);
  React.useEffect(() => { cesiumLoadingRef.current = cesiumLoading; }, [cesiumLoading]);

  // 组件卸载标记（独立 effect：仅在真卸载时置位）
  React.useEffect(() => () => { unmountedRef.current = true; }, []);

  // Cesium 拾取回调用 ref 转发最新闭包（避免回调变化触发 viewer 整体重建）
  const pickCallbacksRef = React.useRef({ handleMapClick, handleBboxSelect });
  pickCallbacksRef.current = { handleMapClick, handleBboxSelect };

  // === Cesium 卫星3D 视图（动态加载，仅进入该模式才拉取 ~10MB chunk） ===
  React.useEffect(() => {
    if (viewMode !== 'cesium3d') {
      if (cesiumEngineRef.current) {
        try { cesiumEngineRef.current.destroy(); } catch { /* 已销毁 */ }
        cesiumEngineRef.current = null;
      }
      // 离开卫星3D 模式时复位失败冻结（重新进入允许再试一次）
      cesiumFailedRef.current = false;
      sceneFingerprintRef.current = null;
      return;
    }
    // 构造失败冻结：避免 deps（mainResult 等）持续变化触发无限销毁重建循环
    if (cesiumFailedRef.current) return;
    // 幂等重建保护：deps 指纹 = 核心引用集合 + 关键数字（JSON 字符串化开销大且内容变化误判，
    // 用稳定引用+长度+数量级字段，仅场景数据真正变化时才重建）
    const fp = [
      mainResult, // 分析结果主体（报告完成/重跑时引用变化）
      terrainXuePoints, // 穴位点集（长度+首穴引用）
      terrainXuePoints?.length,
      dragonFeaturesData, // 龙脉要素（含寻龙主线）
      dragonVeins, // 龙脉线
      dragonVeins?.length,
      fourSymbolsData, // 四象
      waterFeaturesData, // 水法
      waterGateData, // 水口
      mingTangDetailData, // 明堂
      sandOrientationData, // 砂体朝向
      facingDegree, // 坐向（数字）
      activeXueIndex, // 活跃穴位索引
      selectedPoint, // 选中点
    ].map(v => {
      if (v == null) return '∅';
      if (typeof v === 'number') return 'n:' + v;
      if (Array.isArray(v)) return 'a:' + v.length + ':' + (String((v[0] as any)?.id ?? ''));
      return 'o:' + (typeof v === 'object' ? Object.keys(v as object).length : String(v));
    }).join('|');
    const prevFp = sceneFingerprintRef.current;
    if (prevFp !== null && prevFp === fp) {
      // 场景数据未变：引擎存活则跳过；在途重建则等待（不重启——用户日志实证：
      // 重建 async 期间 deps 变化若重启，chunk 下载永远无法完成 → 一直 loading）
      if (cesiumEngineRef.current) return;
      if (rebuildInflightRef.current) return;
    }
    sceneFingerprintRef.current = fp;
    if (rebuildInflightRef.current) {
      // fp 变化但在途重建尚未完成：标记待重建，由在途重建完成时自行检查 fp 决定是否重建
      return;
    }
    // 字段级诊断（定位每次渲染变化的 deps 源；线上稳定后可移除）：
    // 记录各 deps 引用标识，changed/same 一目了然
    const fDetail = {
      mainResult: mainResult ? 'o' : '∅',
      xuePts: terrainXuePoints?.length,
      dragonFeat: dragonFeaturesData ? 'o' : '∅',
      veins: dragonVeins?.length,
      fourSym: fourSymbolsData ? 'o' : '∅',
      waterFeat: waterFeaturesData?.length,
      waterGate: waterGateData ? 'o' : '∅',
      mingTang: mingTangDetailData ? 'o' : '∅',
      sandOrient: sandOrientationData ? 'o' : '∅',
      gorges: filteredGorges?.length,
      facing: facingDegree,
      mergedAnn: annotationsRef.current?.length,
      sketchAnn: sketchAnnRef.current?.length,
      xueIdx: activeXueIndex,
      selPt: selectedPoint ? 'o' : '∅',
    };
    logger.info('阴宅分析', `Cesium 场景重建触发 (fp=${fp === prevFp ? 'same' : 'changed'}) 字段=${JSON.stringify(fDetail)} 引擎=${cesiumEngineRef.current ? '存活' : '已销毁'}`);
    rebuildInflightRef.current = true;
    // B2741①：看门狗启动（45s——正常加载 10-30s 含 chunk+地形；超时=挂起）
    clearLoadWatchdog();
    loadWatchdogRef.current = setTimeout(() => {
      if (!unmountedRef.current && cesiumLoadingRef.current) {
        logger.error('阴宅分析', 'Cesium 卫星3D加载看门狗超时（45s）：chunk/构造/地形挂起，强制解除 loading');
        rebuildInflightRef.current = false;
        setCesiumLoading(false);
        setError('卫星3D加载超时（45秒）——网络或地形服务挂起。请切换视图后重进重试。');
      }
    }, 45000);
    setCesiumLoading(true);
    (async () => {
      try {
        // Cesium 静态资源（Workers/Assets/Widgets）基址：构建时由 scripts/copy_cesium_static.mjs
        // 复制到 dist/cesium/，本地静态托管（国内网络 CDN 不可达曾致 Viewer 构造失败 undefined entities）
        (window as any).CESIUM_BASE_URL = (window as any).CESIUM_BASE_URL
          || '/cesium/';
        const [{ CesiumIntegrationEngine }] = await Promise.all([
          // 引擎 chunk 内含 cesium 样式（cesium_integration.ts 静态 import），无需再动态拉 CSS
          import('../../../engine/fengshui/yang/cesium_integration'),
        ]);
        if (unmountedRef.current || !cesiumContainerRef.current) return;
        // 重建完成时若场景数据已再次变化（fp 更新）：放弃本次，由最新 effect 触发重建
        if (sceneFingerprintRef.current !== fp) return;
        // fp=changed 重建前：显式销毁旧引擎（cleanup 不再销毁，此处接管）
        if (cesiumEngineRef.current) {
          try { cesiumEngineRef.current.destroy(); } catch { /* 已销毁 */ }
          cesiumEngineRef.current = null;
        }
        const engine = new CesiumIntegrationEngine(cesiumContainerRef.current, {
          ionToken: (import.meta as any).env?.VITE_CESIUM_ION_TOKEN || undefined,
        });
        cesiumEngineRef.current = engine;
        // B5685：探针读取图层计数的入口（只读 getLayerDebugStats；不改变渲染）
        try { (window as unknown as { __yinCesiumDebug?: unknown }).__yinCesiumDebug = engine; } catch { /* ignore */ }
        cesiumFailedRef.current = false; // 构造成功：解除失败冻结

        // 2a：拾取交互——点击选点与 2D 地图同一逻辑生成 bbox；Shift拖拽框选；命中要素弹信息卡
        engine.enablePicking({
          onMapClick: (latlng: [number, number]) => pickCallbacksRef.current.handleMapClick(latlng),
          onBboxSelect: (b: [number, number, number, number]) => pickCallbacksRef.current.handleBboxSelect(b),
          onFeaturePick: (info: { title: string; detail?: string; latlng?: [number, number] }) => setCesiumPickInfo(info),
        });

        // R10-5.2：叠加龙脉 —— 3D 专属绘制：寻龙主线立体化（地形跟随+发光+方向箭头+垂直丝带），
        // 支脉/砂脉贴地弱化（半透明细线），与 2D 平面线叙事区分，直观识别龙脊走势。
        // 装饰隔离段 A：龙脉绘制（含 drawDragonRoute3D）——失败只记日志，地球保持显示
        try {
        const route3D = (dragonFeaturesData as any)?.dragonRoute;
        if (route3D && Array.isArray(route3D.path) && route3D.path.length >= 2) {
          // 主线：龙势吉/凶均用高对比红色系（用户反馈：卫星图绿色不易查看；红色在卫星影像上对比最强）
          const shi = route3D.shi as { group?: string } | undefined;
          const routeAccent = shi?.group === '凶' ? '#ff2d2d' : '#ff4d4d';
          await engine.drawDragonRoute3D('route_main', '寻龙主线（' + (route3D.shi?.shi || '') + '）', route3D.path, {
            accent: routeAccent,
            ribbonAlpha: 0.2,
            layerKey: '龙脉',
            // 单脉调试：同时注册到独立图层，veinHidden['route'] 时经 setLayerVisible 隐藏
            extraLayerKey: '龙脉:route',
          });
          if (unmountedRef.current) return;
          // 龙行动画已停用（用户反馈：金色滑行点闪烁干扰；改为龙脉线静态显示）
          // 保留 addRouteTraceAnimation 方法供将来可选启用
          // 支脉：树状分级绘制（主线→一级支→二级支，用户要求"树杆树枝"），红色系，保持「龙脉」图层开关控制
          // 可见性强化：一级支 4px/0.85，二级支 3px/0.65（原 3.5/0.6 与 2/0.35 在卫星图上仍偏淡）
          // P2 崩溃修复：支脉 Entity 数量封顶（龙脉多时 clampToGround 实体过多拖垮 GPU）
          // 按 strength 降序取前 N（高分支脉优先，低分弱支不占图面）
          // 先映射原始索引再排序/截断（排序会打乱顺序；veinHidden 按原始索引 `龙脉:${i}` 寻址）
          // 龙脉重构 F6：上限契约驱动——有标准输出时用 meta.maxDisplayBranches（后端剪枝结果），
          // 无契约（旧报告）回退 MAX_3D_VEINS（GPU 封顶）
          const contractMax3d = (mainResult?.details as any)?.veinStandard?.meta?.maxDisplayBranches as number | undefined;
          const cap3d = Math.max(1, Math.min(contractMax3d ?? MAX_3D_VEINS, MAX_3D_VEINS));
          const branchVeins3d = dragonVeins
            .map((v: any, i: number) => ({ v, i }))
            .filter(({ v }: any) => v.level !== 'main' && Array.isArray(v.path) && v.path.length >= 2)
            .sort((a: any, b: any) => (b.v.strength ?? 0) - (a.v.strength ?? 0))
            .slice(0, cap3d);
          if (branchVeins3d.length > 0 && dragonVeins.filter((v: any) => v.level !== 'main').length > cap3d) {
            logger.info('阴宅分析', `Cesium 支脉绘制数量封顶：已绘制 ${branchVeins3d.length} 条（共 ${dragonVeins.filter((v: any) => v.level !== 'main').length} 条非主脉）`);
          }
          branchVeins3d.forEach(({ v, i }: any) => {
            const isPrimary = v.strength > 45;
            const ent = engine.drawGroundPolyline(
              `vein_branch_${i}`,
              v.name || `支脉${i + 1}`,
              v.path as Array<[number, number]>,
              {
                color: isPrimary ? '#ff5252' : '#ff8a80',
                width: isPrimary ? 4 : 3,
                opacity: isPrimary ? 0.85 : 0.65,
                layerKey: '龙脉',
              }
            );
            // 额外注册到单脉图层：veinHidden 经 setLayerVisible(`龙脉:${i}`) 独立显隐
            if (ent && engine.addToLayer) engine.addToLayer(`龙脉:${i}`, ent);
          });
          // 沿线要素序列：太祖→少祖→父母→剥换→过峡→开帐→束气→入首→结穴（彩色 Billboard）
          const chain3D = (route3D.chain ?? []) as Array<{ key: string; label: string; pos: [number, number]; detail?: string }>;
          // 节点链色表单源化（阶段三 4.1-1）：与 2D TerrainMap 共用契约 NODE_CHAIN_COLORS
          const CHAIN_3D_COLORS = NODE_CHAIN_COLORS;
          if (chain3D.length > 0) {
            const CIRCLED = ['\u2460', '\u2461', '\u2462', '\u2463', '\u2464', '\u2465', '\u2466', '\u2467', '\u2468', '\u2469'];
            const labels = chain3D.map((fc, idx) => ({
              text: `${CIRCLED[idx] ?? `${idx + 1}`} ${fc.label}`,
              // 标签锚点 CLAMP_TO_GROUND 贴地表，海拔传 0（由地形决定），旋转视角不飘移
              position: { longitude: fc.pos[1], latitude: fc.pos[0], altitude: 0 },
              color: CHAIN_3D_COLORS[fc.key] ?? '#ffffff',
              scale: 1.15,
            }));
            engine.addBillboardLabels(labels, '龙脉');
          }
          // 龙势徽章：主线中点 Billboard（吉绿/凶红常显）
          const routePath = route3D.path as [number, number][];
          if (shi && routePath.length > 0) {
            const mid = routePath[Math.floor(routePath.length / 2)];
            engine.addBillboardLabels([{
              text: `龙势·${route3D.shi.shi}（${route3D.shi.group}）`,
              position: { longitude: mid[1], latitude: mid[0], altitude: 0 },
              color: shi.group === '凶' ? '#ff6b6b' : '#51cf66',
              scale: 1.4,
            }], '龙脉');
          }
        } else {
          // 无寻龙主线（旧缓存/未识别）：回退全量龙脉贴地平线（原行为）
          // P2 崩溃修复：Entity 数量封顶 60 条（main 优先，其余按原序截断）
          // 同支脉：先映射原始索引再排序/截断（veinHidden 按原始索引寻址）
          const sortedVeins3d = dragonVeins
            .map((v: any, i: number) => ({ v, i }))
            .sort((a: any, b: any) =>
              Number(b.v?.level === 'main') - Number(a.v?.level === 'main')
            );
          const fallbackVeins3d = sortedVeins3d.slice(0, MAX_3D_VEINS);
          if (fallbackVeins3d.length > 0 && dragonVeins.length > MAX_3D_VEINS) {
            logger.info('阴宅分析', `Cesium 回退龙脉绘制数量封顶：已绘制 ${fallbackVeins3d.length} 条（共 ${dragonVeins.length} 条）`);
          }
          fallbackVeins3d.forEach(({ v, i }: any) => {
            if (Array.isArray(v.path) && v.path.length >= 2) {
              const ent = engine.drawGroundPolyline(
                `vein_${i}`,
                v.name || `龙脉${i + 1}`,
                v.path as Array<[number, number]>,
                {
                  color: v.level === 'main' ? '#e0452a' : v.level === 'branch' ? '#ff5252' : '#ff8a80',
                  width: v.level === 'main' ? 5 : v.level === 'branch' ? 3.5 : 2.5,
                  opacity: v.level === 'main' ? 0.9 : v.level === 'branch' ? 0.8 : 0.6,
                  layerKey: '龙脉',
                }
              );
              if (ent && engine.addToLayer) engine.addToLayer(`龙脉:${i}`, ent);
            }
          });
        }
        } catch (eDecor: any) {
          logger.error('阴宅分析', `Cesium 龙脉装饰绘制失败（地球保持显示）: ${eDecor?.message || eDecor}\n${eDecor?.stack || ''}`);
        }
        // 装饰隔离段 B：穴位/砂手/水口/标注/山峰等叠加 —— 同上独立隔离
        try {
        terrainXuePoints.forEach((p: any, i: number) => {
          if (Array.isArray(p.coordinates)) {
            engine.addXueMarker(
              { latitude: p.coordinates[0], longitude: p.coordinates[1] },
              `穴位${i + 1}`,
              p.score,
              '穴位'
            );
          }
        });
        // 第 2 轮评审遗留优化：3D 左砂/右砂标签（穴位左右 200m，与 2D renderSandArc 同语义，砂手层）
        const xue0c3 = (terrainXuePoints[0] as any)?.coordinates as [number, number] | undefined;
        if (xue0c3 && facingDegree != null) {
          const fs3 = (fourSymbolsData as any);
          const ql = fs3?.qinglong?.score;
          const bh = fs3?.baihu?.score;
          const latFactor = Math.cos(xue0c3[0] * Math.PI / 180) || 1;
          // 3D 砂手弧线（2D renderSandArc 同款：青龙青/白虎银，评分越长弧越展）
          const sandArc3d = (side: 'left' | 'right', score: number | undefined) => {
          const arcAngle = side === 'left' ? (facingDegree - 90 + 360) % 360 : (facingDegree + 90) % 360;
          const arcLength = Math.max((score ?? 50) * 2.5, 60);
          const arcSpread = 60;
          const latF = latFactor;
          const pts: Array<[number, number]> = [];
          for (let a = arcAngle - arcSpread / 2; a <= arcAngle + arcSpread / 2; a += 5) {
            const rad = a * Math.PI / 180;
            const dist = arcLength * (1 - Math.abs(a - arcAngle) / (arcSpread / 2) * 0.3);
            pts.push([xue0c3[0] + (dist / 111320) * Math.cos(rad), xue0c3[1] + (dist / (111320 * latF)) * Math.sin(rad)]);
          }
          if (pts.length >= 2) {
            engine.drawGroundPolyline(
              `sand_arc_3d_${side}`, side === 'left' ? '青龙砂手' : '白虎砂手', pts,
              { color: side === 'left' ? '#00CED1' : '#C0C0C0', width: 2.5, opacity: 0.7, layerKey: '砂手' }
            );
          }
        };
        sandArc3d('left', ql);
        sandArc3d('right', bh);
          const off = (deg: number, m: number): [number, number] => {
            const a = deg * Math.PI / 180;
            return [xue0c3[0] + Math.cos(a) * (m / 111320), xue0c3[1] + Math.sin(a) * (m / (111320 * latFactor))];
          };
          // F8 砂体朝向升级：朝穴/反背类型 + delta（评分同源可视化补缺）
          const so = (sandOrientationData as any);
          const sideLabel = (side: 'qinglong' | 'baihu', score: number | undefined, fallback: string) => {
            const sd = so?.[side];
            if (sd && sd.type && sd.delta !== undefined) {
              const g = sd.type === 'facing_xue';
              return {
                text: `${fallback}·${(sd.type as string) === 'facing_xue' ? '朝穴' : (sd.type as string) === 'facing_away' ? '反背' : (sd.type as string) === 'fleeing' ? '斜飞' : '无砂'}(${sd.delta > 0 ? '+' : ''}${sd.delta})`,
                color: g ? '#4CAF50' : sd.type === 'neutral' ? '#9e9e9e' : '#F44336',
              };
            }
            const sNum = Number(score);
            const hasScore = score != null && Number.isFinite(sNum);
            const c = hasScore && sNum >= 60 ? '#4CAF50' : hasScore && sNum < 40 ? '#F44336' : '#8B4513';
            return { text: `${fallback}${hasScore ? `(${Math.round(sNum)})` : ''}`, color: c };
          };
          const L = sideLabel('qinglong', ql, '左砂');
          const R = sideLabel('baihu', bh, '右砂');
          engine.addBillboardLabels([
            { text: L.text, position: { longitude: off((facingDegree - 90 + 360) % 360, 200)[1], latitude: off((facingDegree - 90 + 360) % 360, 200)[0], altitude: 0 }, color: L.color, scale: 0.95 },
            { text: R.text, position: { longitude: off((facingDegree + 90) % 360, 200)[1], latitude: off((facingDegree + 90) % 360, 200)[0], altitude: 0 }, color: R.color, scale: 0.95 },
          ], '砂手');
        }
        // 第 2 轮评审遗留优化：3D 水口砂六类 + 官鬼禽曜（2D renderDragonDeepFeatures 有，Cesium 补齐）
        const df3 = (dragonFeaturesData as any);
        const wms3 = df3?.waterMouthSands as Array<{ type: string; pos: [number, number]; distM?: number }> | undefined;
        const ggy3 = df3?.guanGuiQinYao as Array<{ kind: string; pos: [number, number]; distM?: number; desc?: string }> | undefined;
        const wmsLabels = [...(wms3 ?? []), ...(ggy3 ?? [])]
          .filter((it: any) => Array.isArray(it.pos) && it.pos.length === 2)
          .map((it: any) => ({
            text: `${it.type ?? it.kind}${it.distM != null && Number.isFinite(Number(it.distM)) ? `·${Math.round(Number(it.distM))}m` : ''}`,
            position: { longitude: it.pos[1], latitude: it.pos[0], altitude: 0 },
            color: '#38bdf8',
            scale: 0.9,
          }));
        if (wmsLabels.length > 0) engine.addBillboardLabels(wmsLabels, '水口砂');
        // 第 2 轮评审遗留优化：3D high 级外煞 ⚠（穴位 popup 有，场景补徽章）
        const highSha = terrainXuePoints.filter((p: any) => (p.shaDetected ?? []).some((s: any) => s.severity === 'high'));
        if (highSha.length > 0) {
          engine.addBillboardLabels(highSha.map((p: any) => ({
            text: '⚠ 重煞',
            position: { longitude: p.coordinates[1], latitude: p.coordinates[0], altitude: 0 },
            color: '#ff6b6b',
            scale: 1.1,
          })), '穴位');
        }
        // R10-5.2：过峡标记（龙脉束气处）→ 注册到 龙脉 图层
        if (gorgesRef.current.length > 0) {
          engine.addGorgeMarkers(gorgesRef.current.map((g, i) => ({
            position: g.coord,
            label: `⏳ 过峡${i + 1}`,
            detail: `龙脉过峡束气处，所属龙脉强度${Number.isFinite(Number(g.veinStrength)) ? Math.round(Number(g.veinStrength)) : '—'}`,
          })), '龙脉');
        }
        // R10-5.2：全要素统一标注 → 注册到 标注 图层
        const allAnnotations = [...annotationsRef.current, ...sketchAnnRef.current];
        if (allAnnotations.length > 0) {
          // drawAnnotations 内部使用 labelCollection/pointCollection，暂不支持独立 layerKey，
          // 但标注内容（四象/明堂等）已在 2D/3D 视图按 layers 控制，Cesium 不额外控制
          engine.drawAnnotations(allAnnotations);
        }
        // R10-5.2：砂峰形体 → 注册到 朝案山 图层
        const NINE_STARS = ['贪狼', '巨门', '禄存', '文曲', '廉贞', '武曲', '破军', '左辅', '右弼'];
        const WUXING_CHARS = ['金', '木', '水', '火', '土'] as const;
        const peaks = [
          { m: facingMountainData, name: '朝山' },
          { m: tableMountainData, name: '案山' },
          { m: leShanData, name: '乐山' },
          { m: guiShanData, name: '鬼山' },
        ];
        for (const { m, name } of peaks) {
          if (!m?.position) continue;
          const alt = await engine.sampleHeight(m.position[1], m.position[0]);
          if (unmountedRef.current) return;
          const star = (m as { nineStar?: { star: string } }).nineStar?.star
            ?? NINE_STARS.find(s => (m.shape || '').includes(s));
          if (star) {
            engine.addStarPeakMarker(
              { longitude: m.position[1], latitude: m.position[0], altitude: alt },
              star, Math.min(100, m.height || 70), '朝案山',
            );
          } else {
            const wx = WUXING_CHARS.find(w => (m.shape || '').includes(w)) || '土';
            engine.drawMountainShape(
              { longitude: m.position[1], latitude: m.position[0], altitude: alt },
              wx, `${name}·${m.shape || ''}`,
              Math.min(200, Math.max(60, (m.height || 100) * 0.8)), '朝案山',
            );
          }
        }
        // 第 2 轮评审遗留优化：星峰五角色补齐——祖山/少祖山/父山（朝/案已在上方 peaks loop）
        // 从 dragonFeatures.starPeaks 读取，addStarPeakMarker 九星柱体 + 角色标签
        const starPeaks3d = (dragonFeaturesData as any)?.starPeaks as Array<{ peakType: string; pos: [number, number]; star: string; variant?: string; auspicious?: boolean; desc?: string; wuxing?: string }> | undefined;
        if (Array.isArray(starPeaks3d)) {
          // 九星→五行映射（2D WX_COLORS 同源：金/木/水/火/土）
          const STAR_WX: Record<string, string> = { 贪狼: '木', 巨门: '土', 禄存: '土', 文曲: '水', 廉贞: '火', 武曲: '金', 破军: '金', 左辅: '土', 右弼: '水' };
          const WX_COLORS: Record<string, string> = { 金: '#E8C4A0', 木: '#4CAF50', 水: '#2196F3', 火: '#F44336', 土: '#A1887F' };
          for (const sp of starPeaks3d) {
            if (sp.peakType !== '祖山' && sp.peakType !== '少祖山' && sp.peakType !== '父山') continue;
            if (!Array.isArray(sp.pos) || sp.pos.length < 2) continue;
            const alt = await engine.sampleHeight(sp.pos[1], sp.pos[0]);
            if (unmountedRef.current) return;
            engine.addStarPeakMarker(
              { longitude: sp.pos[1], latitude: sp.pos[0], altitude: alt },
              sp.star, 65, '星峰',
            );
            // 五行色点 + 五行名（用户反馈：峰未区分五行）——标签带五行色块与五行名
            const wx = sp.wuxing ?? STAR_WX[sp.star] ?? '';
            const wxColor = WX_COLORS[wx] ?? '#888';
            engine.addBillboardLabels([{
              text: `${sp.peakType}·${sp.star}${wx ? `·${wx}行` : ''}${sp.variant ? `·${sp.variant}` : ''}`,
              position: { longitude: sp.pos[1], latitude: sp.pos[0], altitude: 0 },
              color: wxColor,
              scale: 1.0,
            }], '星峰');
          }
        }
        // R10-5.2：穴场吉凶热力 → 注册到 穴场热力 图层
        const heat = mainResult?.details?.xueHeatmap as import('../../../engine/fengshui/yin/xue_heatmap').XueHeatmapResult | undefined;
        if (heat && heat.validCount > 0) {
          const url = heatmapToDataURL(heat, { alpha: 0.45 });
          if (url) {
            engine.addGroundImage(url, heat.bounds, '穴场热力').catch((err: any) =>
              logger.warn('阴宅分析', `穴场热力贴图失败: ${err?.message ?? err}`));
          }
        }
        // R10-5.2：叠加水口 → 注册到 水法 图层
        if (waterGateData?.position) {
          engine.addBillboardLabels([{
            text: `水口${waterGateData.isLocked ? '（关锁）' : ''}`,
            position: { longitude: waterGateData.position[1], latitude: waterGateData.position[0], altitude: 10 },
            color: '#38bdf8',
            scale: 1.1,
          }], '水法');
        }
        // V4b 可视化提升：OSM 道路 3D 贴地线（b_viz 审查：Cesium 零道路）——灰色虚线 + 路名标签
        const roads3d = (mainResult?.details as any)?.osmRoads as Array<{ coordinates?: [number, number][]; name?: string; distance?: number }> | undefined;
        if (Array.isArray(roads3d) && roads3d.length > 0) {
          // 第 1 轮评审 SHOULD-FIX 9：按距穴升序取前 30 条（对齐 Three.js 端），避免密集城区数百条 Entity
          const roadsSorted = [...roads3d]
            .filter(r => Array.isArray(r.coordinates) && r.coordinates.length > 1)
            .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))
            .slice(0, 30); // trunc-ok: Cesium 3D 实体性能配额（与 Three.js 端 roadsVehicle 对齐；总数见 layerCounters）
          roadsSorted.forEach((rd, i) => {
            const rdPath = rd.coordinates as [number, number][];
            engine.drawGroundPolyline(
              `road_3d_${i}`, rd.name ? `道路·${rd.name}` : '道路', rdPath,
              { color: '#94a3b8', width: 2, opacity: 0.75, layerKey: '道路' }
            );
            // 第 1 轮评审 SHOULD-FIX 8：与 2D 对齐——仅距穴 ≤1500m 且每隔 3 条标名
            if (rd.name && i % 3 === 0 && rd.distance != null && rd.distance <= 1500) {
              const mid = rdPath[Math.floor(rdPath.length / 2)];
              engine.addBillboardLabels([{
                text: `🛣 ${rd.name}`,
                position: { longitude: mid[1], latitude: mid[0], altitude: 0 },
                color: '#cbd5e1',
                scale: 0.9,
              }], '道路');
            }
          });
        }
        // V3 可视化提升：3D 补四象扇区/明堂/水法（与 2D 同源数据，贴地立体化）
        // 1) 四象扇区：贴地 polygon（高分绿/低分红），扇区角/范围与引擎 analyzeFourSymbols 一致
        const fs3d = (fourSymbolsData as any);
        const xue0 = terrainXuePoints[0] as any;
        if (fs3d && xue0?.coordinates) {
          const xc: [number, number] = xue0.coordinates;
          const f3 = (facingDegree ?? 180);
          const sectors: Array<{ key: string; name: string; start: number; end: number; rangeM: number }> = [
            { key: 'xuanwu', name: '玄武', start: (f3 + 120) % 360, end: (f3 + 240) % 360, rangeM: 500 },
            { key: 'zhuque', name: '朱雀', start: (f3 - 60 + 360) % 360, end: (f3 + 60) % 360, rangeM: 1500 },
            { key: 'qinglong', name: '青龙', start: (f3 - 135 + 360) % 360, end: (f3 - 60 + 360) % 360, rangeM: 400 },
            { key: 'baihu', name: '白虎', start: (f3 + 60) % 360, end: (f3 + 135) % 360, rangeM: 400 },
          ];
          for (const sec of sectors) {
            const feat = (fs3d as any)[sec.key] as { score?: number } | undefined;
            if (!feat || feat.score == null) continue;
            const pts: Array<[number, number]> = [xc];
            const span = ((sec.end - sec.start) % 360 + 360) % 360;
            const latFactor = Math.cos(xc[0] * Math.PI / 180) || 1;
            const steps = 10;
            for (let i = 0; i <= steps; i++) {
              const d = (sec.start + span * i / steps) % 360;
              const a = d * Math.PI / 180;
              pts.push([
                xc[0] + Math.cos(a) * (sec.rangeM / 111320),
                xc[1] + Math.sin(a) * (sec.rangeM / (111320 * latFactor)),
              ]);
            }
            const score = feat.score;
            const fill = score >= 60 ? '#4CAF50' : score < 40 ? '#F44336' : '#FF9800';
            engine.drawGroundPolygon(`sector_${sec.key}`, `四象·${sec.name}（${Math.round(score)}分）`, pts, {
              fillColor: fill, fillOpacity: 0.12, outlineColor: fill, layerKey: '四象',
            });
          }
        }
        // 2) 明堂聚气区：贴地椭圆（内明堂中心优先）
        const mt3 = (mingTangDetailData as any) ?? ((mainResult?.details as any)?.mingTang as any);
        const mtCenter = mt3?.innerCenter ?? mt3?.outerCenter;
        const mtArea = mt3?.innerArea ?? mt3?.outerArea ?? (mt3 as any)?.area;
        if (mtCenter && mtArea > 0 && xue0?.coordinates) {
          engine.drawGroundEllipse('mingtang_3d', '明堂', [mtCenter[0], mtCenter[1]], Math.sqrt(mtArea / Math.PI), {
            fillColor: '#ffcc00', fillOpacity: 0.14, outlineColor: '#ffcc00', layerKey: '明堂',
          });
        }
        // 3) 水法：来水青色/去水蓝色贴地线（主要 2 条 + 去水 1 条）
        const wf3 = (waterFeaturesData ?? []) as Array<{ flowType?: string; path?: Array<[number, number]> }>;
        const wEntries = wf3.filter(w => w.flowType === '来水' && Array.isArray(w.path) && w.path.length > 1)
          .sort((a, b) => (b.path?.length ?? 0) - (a.path?.length ?? 0)).slice(0, 2); // trunc-ok: 主来水只画 2 条（3D 性能配额）
        const wExits = wf3.filter(w => w.flowType === '去水' && Array.isArray(w.path) && w.path.length > 1)
          .sort((a, b) => (b.path?.length ?? 0) - (a.path?.length ?? 0)).slice(0, 1); // trunc-ok: 主去水只画 1 条（3D 性能配额）
        [...wEntries, ...wExits].forEach((w, i) => {
          const isExit = w.flowType === '去水';
          engine.drawGroundPolyline(
            `water_3d_${i}`, isExit ? '去水' : '来水', w.path as Array<[number, number]>,
            { color: isExit ? '#0066FF' : '#00CED1', width: isExit ? 2.5 : 3, opacity: 0.8, layerKey: '水法' }
          );
        });
        // R10-5.2：罗盘叠加 → 注册到 罗盘 图层
        const focus = (terrainXuePoints[0] as any)?.coordinates
          || selectedPoint
          || mapCenter;
        if (focus) {
          if (terrainXuePoints.length > 0) {
            engine.addCompassOverlay({ longitude: focus[1], latitude: focus[0] }, 80, '罗盘');
          }
          engine.goToLocation({ longitude: focus[1], latitude: focus[0], altitude: 2500 });
        }

        // 初始图层显隐：按 layers 状态设置
        for (const [key, visible] of Object.entries(layers)) {
          if (engine.setLayerVisible) engine.setLayerVisible(key, visible);
        }
        // 初始单脉显隐：veinHidden（route + 各支脉，图层注册方案）
        if (engine.setLayerVisible) {
          engine.setLayerVisible('龙脉:route', !veinHiddenRef.current['route']);
          for (const [k, v] of Object.entries(veinHiddenRef.current)) {
            if (k !== 'route') engine.setLayerVisible(k, !v);
          }
        }
        } catch (eDecor: any) {
          logger.error('阴宅分析', `Cesium 场景装饰绘制失败（地球保持显示）: ${eDecor?.message || eDecor}\n${eDecor?.stack || ''}`);
        }
      } catch (e: any) {
        // 完整错误栈留痕并上报服务端（client_errors-*.jsonl，运维可直接监控）
        logger.error('阴宅分析', `Cesium 卫星3D加载失败: ${e?.message || e}\n${e?.stack || ''}`);
        if (cesiumEngineRef.current) {
          // 引擎已创建成功：装饰阶段异常不黑屏、不冻结，地球保持可用
          return;
        }
        cesiumFailedRef.current = true; // 构造失败才冻结：防 deps 变化无限重建
        // B995：陈旧 chunk（会话中途跨部署）→ 一次性整页重载自愈；否则给可操作提示
        if (reloadOnceForStaleChunk(e?.message || String(e))) {
          return;
        }
        if (!unmountedRef.current) {
          setError(isChunkLoadFailure(e?.message || String(e))
            ? STALE_CHUNK_HINT
            : '卫星3D视图加载失败，请检查网络后重试（已暂停自动重试）');
        }
      } finally {
        clearLoadWatchdog(); // B2741①：完成/异常均解除看门狗
        rebuildInflightRef.current = false;
        if (!unmountedRef.current) setCesiumLoading(false);
      }
    })();
    return () => {
      // 注意：此处【不】销毁 engine、【不】取消在途重建——deps 变化时 React 先跑 cleanup 再跑 effect，
      // 若这里销毁，fp 相同（数据未变）时 effect 重跑会发现引擎为 null 而重建 →
      // 每次渲染都销毁重建（用户实机“反复加载球”根因）。在途重建由 rebuildInflightRef
      // 防并发，完成时自行检查最新 fp。引擎销毁只发生在：
      // ① viewMode 离开 cesium3d（effect 开头分支）② fp 变化重建前（effect 内显式销毁）
      // ③ 组件卸载（下方独立卸载 effect）
    };
    // 第 1 轮评审 SHOULD-FIX 10：activeXueIndex 移出 deps（切穴不再销毁重建整个 Viewer），
    // 场景数据（terrainXuePoints 等）变化时才重建
    // P2-A4：sandOrientationData 加入 deps——沙体朝向标签（左砂/右砂·朝穴/反背）随新一轮分析更新
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, dragonVeins, terrainXuePoints, waterGateData, mainResult, dragonFeaturesData, fourSymbolsData, waterFeaturesData, mingTangDetailData, facingDegree, sandOrientationData]);

  // 装饰增量更新（不重建 Viewer）：合并标注/线稿 + 过峡标记
  React.useEffect(() => {
    const engine = cesiumEngineRef.current;
    if (!engine) return;
    logger.debug('阴宅分析', `Cesium 装饰增量 effect 触发: merged=${annotationsRef.current.length} sketch=${sketchAnnRef.current.length}`);
    try {
      if (typeof engine.drawAnnotations === 'function') {
        const all = [...annotationsRef.current, ...sketchAnnRef.current];
        if (all.length > 0) engine.drawAnnotations(all);
        else if (sketchAnnRef.current.length === 0 && annotationsRef.current.length === 0) {
          engine.drawAnnotations([]); // 清空（风格关闭时移除旧线稿）
        }
      }
      if (typeof engine.addGorgeMarkers === 'function' && gorgesRef.current.length > 0) {
        engine.addGorgeMarkers(gorgesRef.current.map((g, i) => ({
          position: g.coord,
          label: `⏳ 过峡${i + 1}`,
          detail: `龙脉过峡束气处，所属龙脉强度${Number.isFinite(Number(g.veinStrength)) ? Math.round(Number(g.veinStrength)) : '—'}`,
        })), '龙脉');
      }
    } catch (e: any) {
      logger.error('阴宅分析', `Cesium 装饰增量更新失败: ${e?.message || e}\n${e?.stack || ''}`);
    }
  }, [mergedAnnotations, sketchAnnotations, filteredGorges, viewMode]);

  // 组件卸载时销毁引擎（与上面的 effect 解耦：deps 变化不再触发销毁，卸载才销毁）
  React.useEffect(() => () => {
    if (cesiumEngineRef.current) {
      try { cesiumEngineRef.current.destroy(); } catch { /* 已销毁 */ }
      cesiumEngineRef.current = null;
    }
  }, []);
  // B2741①：卸载清看门狗（避免 setState on unmounted）
  React.useEffect(() => () => {
    if (loadWatchdogRef.current != null) { clearTimeout(loadWatchdogRef.current); loadWatchdogRef.current = null; }
  }, []);

  // R10-5.2：图层切换监听 — layers 变化时调用 setLayerVisible 无需重建场景
  React.useEffect(() => {
    const engine = cesiumEngineRef.current;
    if (!engine || !engine.setLayerVisible) return;
    for (const [key, visible] of Object.entries(layers)) {
      engine.setLayerVisible(key, visible);
    }
  }, [layers]);

  // 龙脉单脉显隐监听（veinHidden）——图层注册方案，无重建即时切换。
  // 声明在 layers effect 之后且 deps 含 layers：全局「龙脉」开关重显所有实体后，
  // 此 effect 随后重施单脉隐藏状态（避免全局开→单脉隐藏被覆盖）
  React.useEffect(() => {
    const engine = cesiumEngineRef.current;
    if (!engine || !engine.setLayerVisible) return;
    engine.setLayerVisible('龙脉:route', !veinHidden['route']);
    for (const [k, v] of Object.entries(veinHidden)) {
      if (k !== 'route') engine.setLayerVisible(k, !v);
    }
  }, [veinHidden, layers]);

  // Cesium 切穴 flyTo：activeXueIndex 变化时飞至对应穴位（不重建场景，独立 effect）
  React.useEffect(() => {
    const engine = cesiumEngineRef.current;
    if (!engine || !engine.goToLocation) return;
    const pts = terrainXuePoints as Array<{ coordinates: [number, number] }> | undefined;
    const fp = pts?.[activeXueIndex]?.coordinates;
    if (fp) {
      engine.goToLocation({ longitude: fp[1], latitude: fp[0], altitude: 2500 });
    }
  }, [activeXueIndex, terrainXuePoints]);

  return { cesiumContainerRef, cesiumPickInfo, setCesiumPickInfo, cesiumLoading, cesiumEngineRef };
}