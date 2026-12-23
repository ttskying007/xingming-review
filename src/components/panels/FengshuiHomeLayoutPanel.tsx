/**
 * 住宅风水设计面板 v4.0 — 三区布局版（E19）
 *
 * 左侧参数栏：户型输入（绘制/上传/预设）+ 风水参数 + 家庭成员
 * 中央主视图：平面图编辑/预览、3D效果图、真3D数字孪生
 * 右侧结果栏：八宅/紫白分析卡片 + 布局方案 + 古籍条文 + 气流诊断
 * 计算按钮悬浮固定，计算中骨架屏；移动端降级底部抽屉。
 */

import React, { useState, useCallback, useEffect, useRef, useMemo, Suspense, lazy } from 'react';
import { Home, Pencil, Compass, Box, Sparkles, BookOpen, ChevronDown, ChevronUp, Sofa, Wind } from 'lucide-react';
import { YangPassageEvidenceSection } from '../common/YangPassageEvidenceSection';
import { recognizeFloorPlanAsync } from '../../engine/fengshui/yang/floorplan_worker_client';
import { calculateAuspiciousPositions, type AuspiciousResult } from '../../engine/fengshui/yang/auspicious_positions';
import type { MemberGuaAnalysis, ConstructionEvent } from '../../engine/fengshui/yang/family_events';
import FamilyMemberInput from '../forms/FamilyMemberInput';
import type { ResidentialLayoutInput, ResidentialLayoutDesign, FamilyMember } from '../../engine/fengshui/yang/residential_layout_engine';
import type { RecognitionResult } from '../../engine/fengshui/yang/floorplan_recognition';
import type { FloorPlan } from '../../engine/fengshui/yang/floorplan_models';
import {
  saveCurrentFloorPlan, loadCurrentFloorPlan,
  listSavedPlans, saveNamedPlan, deleteNamedPlan,
  type SavedFloorPlan,
} from '../../engine/fengshui/yang/floorplan_storage';
import { TWENTY_FOUR_MOUNTAINS } from '../../engine/fengshui/constants';
import type { FengshuiPassage } from '../../engine/fengshui/passages';
import { PRESET_FLOORPLANS } from '../../data/preset_floorplans';
import { generateCFDData, type CFDData } from '../visualizations/CFDOverlay';
import { autoPlaceFurniture } from '../visualizations/IsometricFurniture';
import { adaptAutoFurnitureToItems } from '../visualizations/furniture_adapters';
import type { FurniturePlacement } from '../visualizations/IsometricRenderer';
import type { MarkerData } from '../visualizations/FengshuiMarkers';
import FloorPlanThumbnail from '../visualizations/FloorPlanThumbnail';
import { simulateQiFlowAsync } from '../../engine/fengshui/yang/qi_flow_worker_client';
import { cacheManager, buildQiFlowCacheKey } from '../../utils/cache_service';
import type { QiFlowResult } from '../../engine/fengshui/yang/qi_flow_physics';
// B2985：analyzeOccupantBazi 实现经引擎桥动态加载（其静态闭包 bazi_engine 1.5MB）
import { detectMissingCorners, type MissingCornerReport } from '../../engine/fengshui/yang/missing_corner';
import { useBirthInputStore } from '../../stores/birthInputStore';
import { getReportBridge } from '../../utils/report_data_bridge'; // B1842：玄空飞星真数据源
import { layoutFurnitureToPlan } from '../../engine/fengshui/yang/furniture_adapter';
import { generateOccupantHeat, generateCustomerFlowPaths } from '../../engine/fengshui/yang/occupant_activity';
import { generateLiunianStarMarkers } from '../../engine/fengshui/yang/sha_markers_3d';
import { calculateBazhai, type BazhaiResult } from '../../engine/fengshui/yang/bazhai_residential';
import { calculateZibaiOverlay } from '../../engine/fengshui/yang/zibai_overlay';
import { analyzeLiunianShenshaByYear } from '../../engine/fengshui/yang/liunian_shensha';
import ThreePaneLayout, { ResultSkeleton } from '../layout/ThreePaneLayout';
import LazyReveal from '../layout/LazyReveal';
// G54 图形样式面板（字号/线宽/线色/背景，localStorage 持久化）
import GraphStylePanel from '../common/GraphStylePanel';
// G61 左侧参数栏折叠卡片（要点折叠、完整信息平铺）
import CollapsibleCard from '../common/CollapsibleCard';
import { softErrorMessage } from '../../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹

// 懒加载重组件
const FloorPlanEditor = lazy(() => import('../visualizations/FloorPlanEditor'));
const IsometricRenderer = lazy(() => import('../visualizations/IsometricRenderer'));
const DigitalTwinViewerLazy = lazy(() => import('../visualizations/DigitalTwinViewer'));
const House3DScene = lazy(() => import('../visualizations/House3DScene'));
// 家具五行材质编辑器（命名导出，lazy 需包装为 default）
const ResidentialEditorLazy = lazy(() =>
  import('../fengshui/ResidentialEditor').then(m => ({ default: m.ResidentialEditor }))
);
// R2b 室内气场模拟视图
const QiFieldSimView = lazy(() => import('./yang/QiFieldSimView'));
// 流派详批（用户反馈：住宅布局只有八宅紫白——接入 22 门派合参）
const SchoolsDetailSection = lazy(() => import('../fengshui/SchoolsDetailSection'));
const MissingCornerLazy = lazy(() => import('../visualizations/MissingCornerGrid'));

// ═══ B2985 重引擎桥（面板首开轻量化）═══
// 由来：designResidentialLayout/planRemedyPlacements/assessConstructionEvents/computeRoomLuckMap
// 四链经 shop_layout_engine→passage_rule_engine→条文桶(3.6MB源码)+bazi/luopan，静态 import 时
// 被 manualChunks 全部卷入 engine-fengshui chunk（1668KB）→ 面板首开关键路径。
// 改为挂载后 requestIdleCallback 后台加载，await 引擎就绪后再用（调用点语义不变）。
type FengshuiEngineModules = {
  designResidentialLayout: typeof import('../../engine/fengshui/yang/residential_layout_engine').designResidentialLayout;
  planRemedyPlacements: typeof import('../../engine/fengshui/yang/remedy_placement_engine').planRemedyPlacements;
  assessConstructionEvents: typeof import('../../engine/fengshui/yang/family_events').assessConstructionEvents;
  computeRoomLuckMap: typeof import('../../engine/fengshui/yang/room_luck_map').computeRoomLuckMap;
  analyzeOccupantBazi: typeof import('../../engine/fengshui/yang/mingli_fengshui').analyzeOccupantBazi;
};
let fengshuiEngineModules: FengshuiEngineModules | null = null;
let fengshuiEnginePromise: Promise<FengshuiEngineModules> | null = null;
function loadFengshuiEngineModules(): Promise<FengshuiEngineModules> {
  if (fengshuiEngineModules) return Promise.resolve(fengshuiEngineModules);
  if (!fengshuiEnginePromise) {
    fengshuiEnginePromise = Promise.all([
      import('../../engine/fengshui/yang/residential_layout_engine'),
      import('../../engine/fengshui/yang/remedy_placement_engine'),
      import('../../engine/fengshui/yang/family_events'),
      import('../../engine/fengshui/yang/room_luck_map'),
      import('../../engine/fengshui/yang/mingli_fengshui'),
    ]).then(([rle, rpe, fe, rlm, mf]) => {
      fengshuiEngineModules = {
        designResidentialLayout: rle.designResidentialLayout,
        planRemedyPlacements: rpe.planRemedyPlacements,
        assessConstructionEvents: fe.assessConstructionEvents,
        computeRoomLuckMap: rlm.computeRoomLuckMap,
        analyzeOccupantBazi: mf.analyzeOccupantBazi,
      };
      return fengshuiEngineModules;
    }).catch((err) => { fengshuiEnginePromise = null; throw err; });
  }
  return fengshuiEnginePromise;
}
// 常量在模块顶层的兜底值（引擎未就绪时展示用；真值见 qi_flow_physics.QI_FLOW_DISCLAIMER）
const QI_FLOW_DISCLAIMER_FALLBACK = '气流/风场为示意性模拟，非实测数据';

/** 解码图片文件为 ImageData：优先 createImageBitmap 异步解码 + 大图降采样，降级用 Image 元素 */
async function decodeImageFile(file: File, maxDim = 4096): Promise<ImageData> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas: HTMLCanvasElement | OffscreenCanvas =
      typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    return ctx.getImageData(0, 0, w, h);
  }
  // 降级：传统 Image 元素解码
  const img = new Image();
  const url = URL.createObjectURL(file);
  try {
    img.src = url;
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; });
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ═══════════════════════════════════════
// 中央视图类型
// ═══════════════════════════════════════
type ViewId = 'plan' | 'render3d' | 'true3d' | 'furniture' | 'qisim';

const VIEWS: { id: ViewId; label: string; icon: React.ReactNode }[] = [
  { id: 'plan', label: '平面图', icon: <Pencil className="w-3.5 h-3.5" /> },
  { id: 'render3d', label: '效果图', icon: <Box className="w-3.5 h-3.5" /> },
  { id: 'true3d', label: '真3D', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'qisim', label: '气场模拟', icon: <Wind className="w-3.5 h-3.5" /> },
  { id: 'furniture', label: '家具五行', icon: <Sofa className="w-3.5 h-3.5" /> },
];

// ═══════════════════════════════════════
// 主组件
// ═══════════════════════════════════════

export default function FengshuiHomeLayoutPanel() {
  // ─── B2985 重引擎就绪状态（首开轻量化：挂载后 idle 后台加载，加载完不重渲染骨架）───
  const [engineReady, setEngineReady] = useState(!!fengshuiEngineModules);
  useEffect(() => {
    if (fengshuiEngineModules) return;
    let cancelled = false;
    const kick = () => {
      loadFengshuiEngineModules()
        .then(() => { if (!cancelled) setEngineReady(true); })
        .catch((err) => console.warn('风水重引擎后台加载失败（点击推算时重试）:', err));
    };
    const ric = (window as any).requestIdleCallback;
    if (typeof ric === 'function') ric(kick, { timeout: 4000 });
    else setTimeout(kick, 1200);
    return () => { cancelled = true; };
  }, []);

  // ─── 视图状态 ───
  const [activeView, setActiveView] = useState<ViewId>('plan');
  const [useEditor, setUseEditor] = useState(false);
  // G54 图形样式面板展开状态
  const [showStylePanel, setShowStylePanel] = useState(false);

  // ─── 户型数据 ───
  const [floorPlan, setFloorPlan] = useState<FloorPlan | null>(null);
  const [recognitionResult, setRecognitionResult] = useState<RecognitionResult | null>(null);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
  const [uploadProgress, setUploadProgress] = useState<{ step: number; total: number; msg: string } | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // ─── 户型方案本地持久化（板块4：修复刷新后失效 + 方案命名/加载）───
  const [savedPlans, setSavedPlans] = useState<SavedFloorPlan[]>(() => listSavedPlans());
  const [planName, setPlanName] = useState('');
  const floorPlanRestoredRef = useRef(false);

  // 挂载时恢复上次编辑中的户型（若存在）
  useEffect(() => {
    if (floorPlanRestoredRef.current) return;
    floorPlanRestoredRef.current = true;
    const restored = loadCurrentFloorPlan();
    if (restored) {
      setFloorPlan(restored);
    }
  }, []);

  // 户型变化自动持久化（编辑/识别/加载后刷新不丢失）
  useEffect(() => {
    if (!floorPlanRestoredRef.current) return;
    saveCurrentFloorPlan(floorPlan);
  }, [floorPlan]);

  // ─── 风水参数 ───
  const [sitting, setSitting] = useState('子');
  const [facing, setFacing] = useState('午');
  const [moveInYear, setMoveInYear] = useState(2024);
  const [ownerBirthYear, setOwnerBirthYear] = useState(1985);
  const [ownerGender, setOwnerGender] = useState<'male' | 'female'>('male');
  // 命盘联动：宅主生日/时辰 + 喜用神自动推导来源标记（B系列：阳宅布局与命盘输入打通）
  const [ownerBirthMonth, setOwnerBirthMonth] = useState<number | undefined>(undefined);
  const [ownerBirthDay, setOwnerBirthDay] = useState<number | undefined>(undefined);
  const [ownerBirthHour, setOwnerBirthHour] = useState<number | undefined>(undefined);
  const [favorableSource, setFavorableSource] = useState<'auto' | 'manual'>('manual');
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [favorableElements, setFavorableElements] = useState<string[]>([]);
  const [floor, setFloor] = useState(1);

  // 命盘联动：首次挂载从全局命盘输入（birthInputStore）同步宅主生日/性别，并自动推导喜用神（用户可手工覆盖）
  const importOwnerFromBirthInput = useCallback((silent: boolean) => {
    const b = useBirthInputStore.getState();
    // 命盘默认值（当年-1/1 12:00）视为未填：不覆盖面板当前值
    const untouched = b.month === 1 && b.day === 1 && b.year === new Date().getFullYear();
    if (untouched && silent) return;
    if (!untouched) {
      setOwnerBirthYear(b.year);
      setOwnerBirthMonth(b.month);
      setOwnerBirthDay(b.day);
      setOwnerBirthHour(b.hour);
      setOwnerGender(b.gender);
    }
    // B2985：analyzeOccupantBazi（→bazi_engine 1.5MB 闭包）经桥异步，不阻首开
    loadFengshuiEngineModules().then(({ analyzeOccupantBazi: fn }) => {
      const r = fn(b.year, b.month, b.day, b.hour, b.gender);
      if (r) {
        setFavorableElements([r.favorable, r.xishen].filter((e, i, a) => e && a.indexOf(e) === i));
        setFavorableSource('auto');
      }
    }).catch(() => { /* 桥失败时保持手填路径 */ });
  }, []);
  useEffect(() => { importOwnerFromBirthInput(true); }, [importOwnerFromBirthInput]);
  // 动土/装修事件录入（W3）
  const [constructionEvents, setConstructionEvents] = useState<ConstructionEvent[]>([]);

  // ─── 分析结果 ───
  const [design, setDesign] = useState<ResidentialLayoutDesign | null>(null);
  const [auspicious, setAuspicious] = useState<AuspiciousResult | null>(null);
  // 摆件趋吉避凶规划（W4c 引擎输出）+ 八宅结果（编辑器九宫底色用）；PlacementPlan 类型经桥动态模块内联引用
  const [remedyPlans, setRemedyPlans] = useState<import('../../engine/fengshui/yang/remedy_placement_engine').PlacementPlan[]>([]);
  const [bazhaiResult, setBazhaiResult] = useState<BazhaiResult | null>(null);
  // 逐成员命卦适配分析（W3）
  const [memberAnalyses, setMemberAnalyses] = useState<MemberGuaAnalysis[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [missingCorner, setMissingCorner] = useState<MissingCornerReport | null>(null);
  const [showPassages, setShowPassages] = useState(false);
  const [expandedRoom, setExpandedRoom] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>('bazhai');

  // ─── 3D渲染状态 ───
  const [cfdMode, setCfdMode] = useState<'wind' | 'light' | 'combined' | 'people'>('combined');
  // ─── 流年神煞标注年份（默认当前年）───
  const [liunianYear, setLiunianYear] = useState(new Date().getFullYear());
  // ─── 真3D气流物理状态 ───
  const [qiFlowResult, setQiFlowResult] = useState<any>(null);

  // ═══ 计算衍生数据 ═══

  // CFD 数据
  const cfdData: CFDData | undefined = useMemo(() => {
    if (!floorPlan) return undefined;
    return generateCFDData(floorPlan, sitting, facing);
  }, [floorPlan, sitting, facing]);

  // 人气模型：活动热力 + 动线（纯函数，住宅降级为入口→客厅/餐厅）
  const peopleData = useMemo(() => {
    if (!floorPlan) return undefined;
    try {
      return {
        heat: generateOccupantHeat(floorPlan),
        customerPaths: generateCustomerFlowPaths(floorPlan),
      };
    } catch {
      return undefined;
    }
  }, [floorPlan]);

  // 流年神煞星曜标注（环绕户型外圈，科技3D常显）
  const liunianMarkers = useMemo(() => {
    if (!floorPlan) return [];
    try {
      return generateLiunianStarMarkers(sitting, facing, liunianYear, floorPlan.dimensions);
    } catch {
      return [];
    }
  }, [floorPlan, sitting, facing, liunianYear]);

  // 自动计算真实气流（debounce 800ms；Worker→后端→主线程三级降级），替代假 CFD 依赖
  useEffect(() => {
    if (!floorPlan) { setQiFlowResult(null); return; }
    const controller = new AbortController();
    let cancelled = false;
    const timer = setTimeout(() => {
      // 需求⑥：浏览器持久缓存——同户型同坐向命中时直接复用模拟结果
      const qiKey = buildQiFlowCacheKey({ floorPlan, sitting, facing });
      cacheManager.get(qiKey)
        .then((cached) => {
          if (cancelled) return;
          if (cached) { setQiFlowResult(cached as QiFlowResult); return; }
          return simulateQiFlowAsync(floorPlan, sitting, facing, { timeout: 30000, signal: controller.signal })
            .then((res) => {
              if (cancelled) return;
              setQiFlowResult(res);
              cacheManager.set(qiKey, res).catch(() => {});
            });
        })
        .catch((err: any) => {
          if (!err?.message?.includes('取消')) console.error('Auto qi flow error:', err);
        });
    }, 800);
    return () => { cancelled = true; clearTimeout(timer); controller.abort(); };
  }, [floorPlan, sitting, facing]);

  // 自动家具布局（等轴测降级视图用）
  const furniturePlacements: FurniturePlacement[] = useMemo(() => {
    if (!floorPlan) return [];
    return floorPlan.rooms.flatMap(room => autoPlaceFurniture(room));
  }, [floorPlan]);

  // 房间级吉凶映射（地板着色 + 悬浮星曜牌，与门店面板同源）
  // B2985：房间级吉凶映射改为引擎就绪后异步计算（原 useMemo 静态引引擎，把 1743KB 传递链拖入首开）
  const [roomLuckData, setRoomLuckData] = useState<any>(undefined);
  useEffect(() => {
    if (!floorPlan?.rooms?.length) { setRoomLuckData(undefined); return; }
    let cancelled = false;
    loadFengshuiEngineModules().then(({ computeRoomLuckMap }) => {
      if (cancelled) return;
      try { setRoomLuckData(computeRoomLuckMap(floorPlan, { sitting, facing, moveInYear })); }
      catch { setRoomLuckData(undefined); }
    }).catch(() => { if (!cancelled) setRoomLuckData(undefined); });
    return () => { cancelled = true; };
  }, [floorPlan, sitting, facing, moveInYear]);

  // 科技 3D 用户型：分析完成后以风水引擎规划的家具（含摆位理由）替换通用自动摆位
  const floorPlanFor3D = useMemo(() => {
    if (!floorPlan) return null;
    if (!design?.furnitureList?.length) return floorPlan;
    return { ...floorPlan, furniture: layoutFurnitureToPlan(design.furnitureList) };
  }, [floorPlan, design]);

  // 吉凶位标注
  const markers: MarkerData[] = useMemo(() => {
    return auspicious?.markers || [];
  }, [auspicious]);

  // 相关古籍条文（动态按需加载条文大 chunk，避免拖入面板首屏）
  const [relatedPassages, setRelatedPassages] = useState<FengshuiPassage[]>([]);
  useEffect(() => {
    if (!design) { setRelatedPassages([]); return; }
    let cancelled = false;
    // 统一经 passage_provider 取数：与引擎消费口径一致（含自定义条文注入）
    import('../../engine/fengshui/passages/passage_provider').then(({ getAllPassages }) => {
      if (cancelled) return;
      const keywords = ['阳宅', '住宅', '卧室', '厨房', '客厅', '门', '灶', '床', '飞星', '八宅'];
      setRelatedPassages(getAllPassages().filter(p =>
        keywords.some(kw => p.text.includes(kw) || (p.chapter ?? '').includes(kw))
      ).slice(0, 15)); // trunc-ok: 条文关键词匹配结果取前 15 条入状态（非直接展示；面板另有全量入口）
    }).catch(() => { /* 条文加载失败不阻断分析 */ });
    return () => { cancelled = true; };
  }, [design]);

  const ELEMENTS = ['金', '木', '水', '火', '土'];

  // ═══ 事件处理 ═══

  const handleCancelRecognition = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setUploadStatus('idle');
    setUploadProgress(null);
  }, []);

  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus('processing');
    setUploadProgress({ step: 0, total: 10, msg: '读取图片...' });
    setError('');

    // 创建 AbortController 以支持取消
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      // 优先 createImageBitmap（异步解码不阻塞主线程），大图(>4096px)解码时先降采样
      const imageData = await decodeImageFile(file);

      // 使用 Web Worker 异步识别（不阻塞主线程）
      const result = await recognizeFloorPlanAsync(imageData, {
        timeout: 30000,
        signal: controller.signal,
        onProgress: (step, total, msg) => {
          setUploadProgress({ step, total, msg });
        },
      });

      setRecognitionResult(result);
      // 合并 AI 墙体/窗户进 floorPlan：编辑器/缩略图/气流引擎均消费 floorPlan.walls，
      // 不合并则识别结果只有房间矩形、墙线丢失（用户反馈“墙体识别不准”的直接原因）
      const plan = result.floorPlan;
      plan.walls = (result.walls || []).map((w, i) => ({
        id: `ai_wall_${i}`, x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2,
        thickness: w.thickness, isLoadBearing: w.isLoadBearing,
      }));
      plan.windows = (result.windows || []).map((wd, i) => ({
        id: `ai_win_${i}`, x: wd.x, y: wd.y, width: wd.width, height: wd.height,
      }));
      setFloorPlan(plan);
      setUploadStatus('done');
      setUploadProgress(null);
      // 识别完成自动进入编辑器：用户立即可见墙体/门窗叠加，并可手工校正
      setUseEditor(true);
      setActiveView('plan');
    } catch (err: any) {
      if (err.message?.includes('取消')) {
        setUploadStatus('idle');
      } else if (err?.fallback === false) {
        // 非平面图/用户取消等不可回退错误：诊断提示已完整，直接展示（不包裹失败前缀）
        setError(softErrorMessage('户型识别', err));
        setUploadStatus('error');
      } else {
        setError(softErrorMessage('户型图识别', err, '可换一张更清晰的图'));
        setUploadStatus('error');
      }
      setUploadProgress(null);
    } finally {
      abortControllerRef.current = null;
    }
  }, []);

  // ─── 户型方案：命名保存 / 加载 / 删除 ───
  const handleSaveNamedPlan = useCallback(() => {
    if (!floorPlan) { setError('暂无户型可保存，请先绘制/识别/选择'); return; }
    setSavedPlans(saveNamedPlan(planName, floorPlan));
    setPlanName('');
  }, [floorPlan, planName]);

  const handleLoadNamedPlan = useCallback((entry: SavedFloorPlan) => {
    setFloorPlan(entry.plan);
    setUseEditor(true);
    setActiveView('plan');
  }, []);

  const handleDeleteNamedPlan = useCallback((id: string) => {
    setSavedPlans(deleteNamedPlan(id));
  }, []);

  // 识别完成后进入手工校正编辑器
  const handleEnterManualEdit = useCallback(() => {
    setUseEditor(true);
    setActiveView('plan');
  }, []);

  // B2985：改为 async——重引擎经桥加载就绪后再推算（首开不再静态等待 1668KB 引擎 chunk）
  const handleAnalyze = useCallback(async () => {
    if (!floorPlan) { setError('请先绘制或导入户型'); return; }
    setLoading(true);
    setError('');
    try {
      const { designResidentialLayout, planRemedyPlacements, assessConstructionEvents } = await loadFengshuiEngineModules();
      const { analyzeFamilyMembersGua } = await import('../../engine/fengshui/yang/family_events');
      // 住宅布局分析
      const input: ResidentialLayoutInput = {
        floorPlan, sitting, facing, moveInYear,
        ownerBirthYear, ownerGender, familyMembers,
        favorableElements: favorableElements.length > 0 ? favorableElements : undefined,
        floor,
      };
      // B1842：接入真玄空飞星数据——此前恒传空壳 mockReport，extractPalaceStars
      // 零产出（星{N}_palace{M} token/能量图玄空输入从未生效，B1394 契约形状无数据可流）
      const bridgeReport = getReportBridge().yangReport as any;
      const layoutReport = (bridgeReport?.schoolResults?.length ? bridgeReport : { results: [], summary: { overallScore: 0, recommendations: [] } }) as any;
      const result = designResidentialLayout(input, layoutReport);
      setDesign(result);

      // 缺角缺卦检测（几何九宫覆盖 + 八卦类象，与设计结果并列展示）
      setMissingCorner(detectMissingCorners(floorPlan));

      // 八宅 + 紫白综合吉凶位计算
      const auspResult = calculateAuspiciousPositions(floorPlan, {
        sitting, facing,
        birthYear: ownerBirthYear,
        gender: ownerGender,
        currentYear: moveInYear,
      });
      setAuspicious(auspResult);

      // 逐成员命卦（东四/西四）与宅卦比对（含户主）
      setMemberAnalyses(analyzeFamilyMembersGua(sitting, [
        { role: '户主', birthYear: ownerBirthYear, gender: ownerGender },
        ...familyMembers,
      ]));

      // B2985：事件推算同步重算（覆盖引擎桥异步效应可能落后的一次录入变更）
      setEventAssessments(assessConstructionEvents(constructionEvents));

      // 摆件趋吉避凶规划（八宅+紫白+流年神煞 → 建议位/高度/理由/条文）
      try {
        const bz = calculateBazhai(sitting, ownerBirthYear, ownerGender);
        const zb = calculateZibaiOverlay(sitting, liunianYear, 1);
        const ln = analyzeLiunianShenshaByYear(liunianYear, sitting, facing);
        const remedy = planRemedyPlacements({ floorPlan, bazhai: bz, zibai: zb, liunian: ln, residential: true });
        setBazhaiResult(bz);
        setRemedyPlans(remedy.plans);
      } catch (remedyErr) {
        console.warn('摆件规划失败（不阻断主分析）:', remedyErr);
        setRemedyPlans([]);
      }
    } catch (err: any) {
      setError(softErrorMessage('住宅布局分析', err, '可检查户型与坐向后重试'));
    } finally {
      setLoading(false);
    }
  }, [floorPlan, sitting, facing, moveInYear, ownerBirthYear, ownerGender, familyMembers, favorableElements, floor, liunianYear, constructionEvents]);

  // B2985：事件宜忌改为引擎就绪后异步计算（空数组时短路——引擎未就绪时 assessment 结果与空数组语义一致）
  const [eventAssessments, setEventAssessments] = useState<import('../../engine/fengshui/yang/family_events').EventAssessment[]>([]);
  useEffect(() => {
    if (constructionEvents.length === 0) { setEventAssessments([]); return; }
    let cancelled = false;
    loadFengshuiEngineModules().then(({ assessConstructionEvents }) => {
      if (!cancelled) setEventAssessments(assessConstructionEvents(constructionEvents));
    }).catch(() => { /* 引擎加载失败时不展示事件推算（与分析失败路径一致不阻断录入） */ });
    return () => { cancelled = true; };
  }, [constructionEvents]);

  // ═══ 渲染 ═══
  return (
    <div className="h-full p-3">
      <ThreePaneLayout
        leftTitle="户型与参数"
        rightTitle="分析结果"
        header={
          <div className="glass-card glow-border rounded-xl px-3 py-2 shrink-0">
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Home className="w-5 h-5 text-emerald-400" />
              住宅风水设计
              <span className="ml-auto text-xs font-normal text-slate-500 hidden sm:block">
                户型绘制 → 多维推算(八宅/飞星/紫白) → 3D效果图 + CFD流体
              </span>
            </h2>
          </div>
        }
        left={
          <ParamsPane
            {...{
              useEditor, setUseEditor, floorPlan, setFloorPlan,
              uploadStatus, uploadProgress, recognitionResult, handleImageUpload, handleCancelRecognition,
              handleEnterManualEdit,
              savedPlans, planName, setPlanName,
              handleSaveNamedPlan, handleLoadNamedPlan, handleDeleteNamedPlan,
              sitting, setSitting, facing, setFacing, moveInYear, setMoveInYear,
              floor, setFloor, ownerBirthYear, setOwnerBirthYear, ownerGender, setOwnerGender,
              importOwnerFromBirthInput, favorableSource, setFavorableSource,
              favorableElements, setFavorableElements, familyMembers, setFamilyMembers,
              constructionEvents, setConstructionEvents, ELEMENTS,
            }}
          />
        }
        center={
          <div className="flex flex-col gap-2 h-full">
            {/* 视图切换 + G54 图形样式入口（GraphStylePanel：字号/线宽/线色/背景） */}
            <div className="flex gap-1 bg-theme-card rounded-lg p-1 border border-theme shrink-0">
              {VIEWS.map(v => (
                <button
                  key={v.id}
                  onClick={() => setActiveView(v.id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                    activeView === v.id
                      ? 'bg-gradient-to-r from-emerald-900/60 to-teal-900/60 text-emerald-300 border border-emerald-500/30 shadow-lg shadow-emerald-900/20'
                      : 'text-slate-500 hover:text-slate-300 hover:bg-theme-inset'
                  }`}
                >
                  {v.icon}
                  {v.label}
                </button>
              ))}
              <button
                onClick={() => setShowStylePanel(v => !v)}
                title="图形样式（字号/线宽/线色/背景）"
                className={`px-2 rounded-md text-xs transition-all cursor-pointer ${showStylePanel ? 'bg-theme-inset text-amber-300 border border-amber-500/30' : 'text-slate-500 hover:text-slate-300 hover:bg-theme-inset'}`}
              >
                🎨
              </button>
            </div>
            {showStylePanel && (
              <div className="glass-card rounded-xl p-2 border border-theme shrink-0">
                <GraphStylePanel />
              </div>
            )}
            {/* 主视图内容 */}
            {activeView === 'plan' && (
              <PlanView floorPlan={floorPlan} setFloorPlan={setFloorPlan} useEditor={useEditor} />
            )}
            {activeView === 'render3d' && (
              <Render3DView floorPlan={floorPlanFor3D} furniture={furniturePlacements} cfdData={cfdData} qiFlowResult={qiFlowResult} markers={markers} cfdMode={cfdMode} setCfdMode={setCfdMode} peopleData={peopleData} liunianMarkers={liunianMarkers} liunianYear={liunianYear} setLiunianYear={setLiunianYear} roomLuck={roomLuckData} energyMaps={design?.energyDistribution} overallScore={design?.overallScore} placementPlans={remedyPlans} />
            )}
            {activeView === 'true3d' && (
              <True3DView floorPlan={floorPlan} sitting={sitting} facing={facing} moveInYear={moveInYear} qiFlowResult={qiFlowResult} setQiFlowResult={setQiFlowResult} auspicious={auspicious} />
            )}
            {/* R2b 室内气场模拟：流体速度场 + 黏菌信息素 + 气口调参 + 采光/九宫 */}
            {activeView === 'qisim' && (
              <Suspense fallback={<div className="h-[400px] flex items-center justify-center text-slate-500 text-xs">加载气场模拟…</div>}>
                <QiFieldSimView
                  floorPlan={floorPlan}
                  facing={floorPlan?.orientation ?? 180}
                  onInletsChange={(qiInlets) => setFloorPlan(fp => fp ? { ...fp, qiInlets } : fp)}
                />
              </Suspense>
            )}
            {/* 家具风水布局器（九宫吉凶底色 + 摆件建议卡 + 拖拽实时吉凶反馈） */}
            {activeView === 'furniture' && (
              <div className="glass-card rounded-xl p-2 flex-1 min-h-0 overflow-auto">
                <Suspense fallback={<div className="h-[400px] flex items-center justify-center text-slate-500 text-xs">加载家具编辑器...</div>}>
                  <ResidentialEditorLazy
                    floorPlan={floorPlanFor3D}
                    bazhai={bazhaiResult}
                    roomLuck={roomLuckData}
                    placementPlans={remedyPlans}
                    sitting={sitting}
                    liunianYear={liunianYear}
                  />
                </Suspense>
              </div>
            )}
          </div>
        }
        right={
          loading ? <ResultSkeleton cards={3} /> : (
            <ResultsPane
              {...{
                design, auspicious, error, floorPlan, qiFlowResult,
                relatedPassages, showPassages, setShowPassages, expandedRoom, setExpandedRoom,
                memberAnalyses, eventAssessments,
                expandedSection, setExpandedSection,
                sitting, facing, liunianYear,
                ownerBirthYear, ownerBirthMonth, ownerBirthDay, ownerBirthHour, ownerGender, floor,
                missingCorner,
              }}
            />
          )
        }
        floatingAction={
          <button
            onClick={handleAnalyze}
            disabled={loading || !floorPlan}
            title={!floorPlan ? '请先在左侧创建或选择户型' : ''}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-bold hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 cursor-pointer transition-all shadow-lg shadow-emerald-900/40"
          >
            {loading ? '⏳ 正在推算...' : '🏠 启动多维风水推算'}
          </button>
        }
      />
    </div>
  );
}

// ═══════════════════════════════════════
// 左栏：户型输入 + 风水参数
// ═══════════════════════════════════════

function ParamsPaneBase(props: any) {
  const {
    useEditor, setUseEditor, floorPlan, setFloorPlan,
    uploadStatus, uploadProgress, recognitionResult, handleImageUpload, handleCancelRecognition,
    handleEnterManualEdit,
    savedPlans, planName, setPlanName,
    handleSaveNamedPlan, handleLoadNamedPlan, handleDeleteNamedPlan,
    sitting, setSitting, facing, setFacing, moveInYear, setMoveInYear,
    floor, setFloor, ownerBirthYear, setOwnerBirthYear, ownerGender, setOwnerGender,
    importOwnerFromBirthInput, favorableSource, setFavorableSource,
    favorableElements, setFavorableElements, familyMembers, setFamilyMembers,
    constructionEvents, setConstructionEvents, ELEMENTS,
  } = props;

  return (
    <>
      {/* 户型输入方式 */}
      <CollapsibleCard title="户型输入">
        <div className="grid grid-cols-3 gap-1.5">
          <button onClick={() => setUseEditor(true)} className={`p-2 rounded-lg border text-center cursor-pointer transition-colors ${useEditor ? 'border-blue-500/60 bg-blue-950/30' : 'border-blue-500/30 bg-blue-950/10 hover:bg-blue-950/30'}`}>
            <Pencil className="w-4 h-4 mx-auto text-blue-400 mb-0.5" />
            <span className="text-xs text-blue-300 block">手动绘制</span>
          </button>
          <label className="p-2 rounded-lg border border-purple-500/30 bg-purple-950/10 hover:bg-purple-950/30 transition-colors text-center cursor-pointer">
            <Compass className="w-4 h-4 mx-auto text-purple-400 mb-0.5" />
            <span className="text-xs text-purple-300 block">上传识别</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
          </label>
          <button onClick={() => setUseEditor(false)} className={`p-2 rounded-lg border text-center cursor-pointer transition-colors ${!useEditor ? 'border-emerald-500/60 bg-emerald-950/30' : 'border-emerald-500/30 bg-emerald-950/10 hover:bg-emerald-950/30'}`}>
            <Home className="w-4 h-4 mx-auto text-emerald-400 mb-0.5" />
            <span className="text-xs text-emerald-300 block">选择预设</span>
          </button>
        </div>
        {uploadStatus === 'processing' && (
          <div className="mt-2">
            <p className="text-xs text-amber-400 animate-pulse">
              {uploadProgress ? `${uploadProgress.msg} (${uploadProgress.step}/${uploadProgress.total})` : '正在AI识别户型图...'}
            </p>
            <button onClick={handleCancelRecognition} className="text-xs text-red-400 hover:text-red-300 cursor-pointer mt-0.5">取消识别</button>
          </div>
        )}
        {uploadStatus === 'done' && recognitionResult && (
          <div className="mt-2 space-y-1.5">
            <p className={`text-xs ${recognitionResult.confidence >= 0.6 ? 'text-green-400' : 'text-amber-400'}`}>
              识别完成 — 置信度 {(recognitionResult.confidence * 100).toFixed(0)}%
            </p>
            {recognitionResult.confidence < 0.6 && (
              <p className="text-xs text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded px-1.5 py-1">
                识别置信度偏低，建议进行手工校正以提高准确度
              </p>
            )}
            {recognitionResult.confidence < 0.3 && recognitionResult.debugInfo?.length > 0 && (
              <p className="text-[10px] text-slate-500 leading-relaxed break-all">
                诊断: {recognitionResult.debugInfo.slice(-3).join('；')}
              </p>
            )}
            <button
              onClick={handleEnterManualEdit}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-amber-500/50 bg-amber-950/30 hover:bg-amber-900/40 text-amber-200 text-xs font-medium cursor-pointer transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              手工校正识别结果
            </button>
          </div>
        )}
      </CollapsibleCard>

      {/* 户型方案库（本地持久化：命名保存 / 加载 / 删除）——B2988：次要区默认收起，挂载不渲染子树 */}
      <CollapsibleCard title="户型方案库" defaultOpen={false}>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
            placeholder="方案名称"
            className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-theme-card border border-theme text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500/50"
          />
          <button
            onClick={handleSaveNamedPlan}
            className="px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-950/20 hover:bg-emerald-900/40 text-emerald-300 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
          >
            保存当前
          </button>
        </div>
        {savedPlans.length > 0 ? (
          <ul className="mt-2 space-y-1 max-h-40 overflow-auto">
            {savedPlans.map((entry: SavedFloorPlan) => (
              <li key={entry.id} className="flex items-center gap-1.5 rounded-lg bg-theme-card/60 border border-theme px-2 py-1">
                <button
                  onClick={() => handleLoadNamedPlan(entry)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                  title="加载到编辑器"
                >
                  <span className="block text-xs text-slate-200 truncate">{entry.name}</span>
                  <span className="block text-xs text-slate-500">
                    {new Date(entry.savedAt).toLocaleString('zh-CN')} · {entry.plan?.rooms?.length ?? 0} 房间
                  </span>
                </button>
                <button
                  onClick={() => handleDeleteNamedPlan(entry.id)}
                  className="shrink-0 text-xs text-red-400 hover:text-red-300 cursor-pointer px-1"
                  title="删除方案"
                >
                  删除
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-slate-500">暂无保存的方案，绘制/识别后可命名保存，刷新不丢失</p>
        )}
      </CollapsibleCard>

      {/* 预设户型选择 */}
      {!useEditor && (
        <CollapsibleCard title="预设户型模板" defaultOpen={false}>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESET_FLOORPLANS.map((plan: FloorPlan) => (
              <button
                key={plan.id}
                onClick={() => setFloorPlan(plan)}
                className={`p-2 rounded-lg border text-center transition-all cursor-pointer ${
                  floorPlan?.id === plan.id
                    ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-300'
                    : 'border-theme bg-[#12122a] text-slate-400 hover:border-slate-500/40 hover:text-slate-200'
                }`}
              >
                <div className="text-xs font-bold">{plan.name}</div>
                <div className="text-xs text-slate-500 mt-0.5">{plan.rooms.length}个房间</div>
              </button>
            ))}
          </div>
          {floorPlan && (
            <div className="mt-2 p-2 rounded-lg bg-emerald-950/10 border border-emerald-500/20">
              <p className="text-xs text-emerald-400">
                已选: {floorPlan.name} | {floorPlan.dimensions.width}×{floorPlan.dimensions.height} | {floorPlan.rooms.length}房间
              </p>
            </div>
          )}
        </CollapsibleCard>
      )}

      {/* 风水参数 */}
      <CollapsibleCard
        title={<span className="flex items-center gap-1.5"><Compass className="w-3.5 h-3.5 text-amber-400" />风水参数</span>}
        defaultOpen={false}
      >
        <div className="space-y-2">
          <div>
            <label className="text-xs text-slate-500 block mb-1">坐山</label>
            <select value={sitting} onChange={(e: any) => setSitting(e.target.value)} className="w-full px-2 py-1.5 rounded-lg bg-[#1a1a2e] border border-theme text-slate-200 text-xs">
              {TWENTY_FOUR_MOUNTAINS.map((m: string) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">朝向</label>
            <select value={facing} onChange={(e: any) => setFacing(e.target.value)} className="w-full px-2 py-1.5 rounded-lg bg-[#1a1a2e] border border-theme text-slate-200 text-xs">
              {TWENTY_FOUR_MOUNTAINS.map((m: string) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">入伙年份</label>
            <input type="number" value={moveInYear} onChange={(e: any) => setMoveInYear(+e.target.value)} className="w-full px-2 py-1.5 rounded-lg bg-[#1a1a2e] border border-theme text-slate-200 text-xs" />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">楼层</label>
            <input type="number" value={floor} onChange={(e: any) => setFloor(+e.target.value)} min={1} className="w-full px-2 py-1.5 rounded-lg bg-[#1a1a2e] border border-theme text-slate-200 text-xs" />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">户主出生年</label>
            <input type="number" value={ownerBirthYear} onChange={(e: any) => setOwnerBirthYear(+e.target.value)} className="w-full px-2 py-1.5 rounded-lg bg-[#1a1a2e] border border-theme text-slate-200 text-xs" />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">性别</label>
            <select value={ownerGender} onChange={(e: any) => setOwnerGender(e.target.value)} className="w-full px-2 py-1.5 rounded-lg bg-[#1a1a2e] border border-theme text-slate-200 text-xs">
              <option value="male">男</option>
              <option value="female">女</option>
            </select>
          </div>
        </div>
        {/* 命盘联动：一键从主命盘（出生信息面板）导入宅主生日/性别，并自动推导喜用神 */}
        <div className="mt-1.5 flex items-center gap-2">
          <button
            onClick={() => importOwnerFromBirthInput(false)}
            className="px-2 py-1 rounded text-[10px] cursor-pointer bg-sky-600/30 text-sky-300 border border-sky-500/40 hover:bg-sky-600/50"
          >
            ⇦ 从命盘导入宅主
          </button>
          {favorableSource === 'auto' && <span className="text-[11px] text-emerald-400">喜用神已按八字自动推导（手工点击五行将转为手选）</span>}
        </div>
        <div className="mt-2">
          <label className="text-xs text-slate-500 block mb-1">喜用五行</label>
          <div className="flex gap-1.5">
            {ELEMENTS.map((el: string) => (
              <button key={el} onClick={() => { setFavorableSource('manual'); setFavorableElements((prev: string[]) => prev.includes(el) ? prev.filter((e: string) => e !== el) : [...prev, el]); }}
                className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-colors ${favorableElements.includes(el) ? 'bg-amber-600/40 text-amber-200 border border-amber-500/50' : 'bg-[#1a1a2e] text-slate-400 border border-theme'}`}>
                {el}
              </button>
            ))}
          </div>
        </div>

        {/* 家庭成员（公共组件：角色/生年月日时/性别，属相自动推导） */}
        <FamilyMemberInput members={familyMembers} onChange={setFamilyMembers} className="mt-2" />

        {/* 动土/装修事件录入（W3） */}
        <div className="mt-2">
          <div className="flex items-center justify-between">
            <label className="text-xs text-slate-500">动土/装修事件</label>
            <button
              onClick={() => setConstructionEvents((prev: any[]) => [...prev, {
                id: `ev_${Date.now()}_${prev.length}`, type: '装修',
                startDate: `${new Date().getFullYear()}-06-01`, direction: '东',
              }])}
              className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
            >+ 添加</button>
          </div>
          {constructionEvents.map((ev: any, i: number) => (
            <div key={ev.id} className="mt-1.5 p-1.5 rounded bg-[#12122a] border border-theme space-y-1">
              <div className="flex gap-1.5 items-center">
                <select value={ev.type} onChange={(e: any) => { const arr = [...constructionEvents]; arr[i] = { ...arr[i], type: e.target.value }; setConstructionEvents(arr); }} className="w-14 px-1 py-1 rounded bg-[#1a1a2e] border border-theme text-slate-200 text-xs">
                  {['动土', '装修', '修造', '搬迁'].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={ev.direction} onChange={(e: any) => { const arr = [...constructionEvents]; arr[i] = { ...arr[i], direction: e.target.value }; setConstructionEvents(arr); }} className="w-14 px-1 py-1 rounded bg-[#1a1a2e] border border-theme text-slate-200 text-xs">
                  {['北', '东北', '东', '东南', '南', '西南', '西', '西北'].map(d => <option key={d} value={d}>{d}方</option>)}
                </select>
                <button onClick={() => setConstructionEvents((prev: any[]) => prev.filter((_: any, idx: number) => idx !== i))} className="ml-auto text-red-400 text-xs cursor-pointer">删除</button>
              </div>
              <div className="flex gap-1.5 items-center">
                <input type="date" value={ev.startDate} onChange={(e: any) => { const arr = [...constructionEvents]; arr[i] = { ...arr[i], startDate: e.target.value }; setConstructionEvents(arr); }} className="flex-1 px-1.5 py-1 rounded bg-[#1a1a2e] border border-theme text-slate-200 text-xs" />
                <span className="text-xs text-slate-600">至</span>
                <input type="date" value={ev.endDate || ''} onChange={(e: any) => { const arr = [...constructionEvents]; arr[i] = { ...arr[i], endDate: e.target.value || undefined }; setConstructionEvents(arr); }} className="flex-1 px-1.5 py-1 rounded bg-[#1a1a2e] border border-theme text-slate-200 text-xs" />
              </div>
            </div>
          ))}
        </div>
      </CollapsibleCard>
    </>
  );
}

// ═══════════════════════════════════════
// 中央视图 1：平面图（编辑器 / 预览）
// ═══════════════════════════════════════

function PlanViewBase({ floorPlan, setFloorPlan, useEditor }: any) {
  if (useEditor) {
    return (
      <div className="glass-card rounded-xl p-3 flex-1 min-h-0">
        <Suspense fallback={<div className="h-[400px] flex items-center justify-center text-slate-500 text-xs">加载编辑器...</div>}>
          <FloorPlanEditor
            initialFloorPlan={floorPlan || undefined}
            onFloorPlanChange={setFloorPlan}
            storeMode={false}
          />
        </Suspense>
      </div>
    );
  }
  if (!floorPlan) {
    return (
      <div className="glass-card rounded-xl p-8 text-center flex-1 flex flex-col items-center justify-center">
        <Home className="w-10 h-10 text-slate-600 mb-3" />
        <p className="text-sm text-slate-400">请在左侧选择预设户型、上传户型图或切换手动绘制</p>
      </div>
    );
  }
  return (
    <div className="glass-card rounded-xl p-3 flex-1 min-h-0 flex flex-col">
      <p className="text-xs text-slate-500 mb-2 shrink-0">
        {floorPlan.name} | 尺寸 {floorPlan.dimensions.width}×{floorPlan.dimensions.height} | 房间: {floorPlan.rooms.map((r: any) => r.name).join('、')}
      </p>
      <div className="flex-1 min-h-0">
        <FloorPlanThumbnail floorPlan={floorPlan} height="100%" />
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
// 中央视图 2：3D效果图
// ═══════════════════════════════════════

function Render3DViewBase({ floorPlan, furniture, cfdData, qiFlowResult, markers, cfdMode, setCfdMode, peopleData, liunianMarkers, liunianYear, setLiunianYear, roomLuck, energyMaps, overallScore, placementPlans }: any) {
  // 默认科技 3D 场景，可切回等轴测（降级）
  const [renderEngine, setRenderEngine] = useState<'tech' | 'iso'>('tech');
  // 自动布局家具 → House3DScene FurnitureItem（memo 防父级重渲染重建 3D 场景）
  // 优先级：引擎规划/用户放置家具（floorPlan.furniture）> 自动摆位 > null（回退，防空数组遮蔽）
  const techFurniture = useMemo(() => {
    if (floorPlan?.furniture?.length) return floorPlan.furniture;
    const auto = adaptAutoFurnitureToItems(furniture ?? []);
    return auto.length ? auto : null;
  }, [floorPlan, furniture]);
  if (!floorPlan) {
    return (
      <div className="glass-card rounded-xl p-8 text-center flex-1 flex flex-col items-center justify-center">
        <Box className="w-10 h-10 text-slate-600 mb-3" />
        <p className="text-sm text-slate-400">请先在左侧创建户型</p>
        <p className="text-xs text-slate-600 mt-1">户型数据准备就绪后，将自动生成3D等轴测效果图</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 flex-1 min-h-0">
      {/* 引擎切换 + CFD 模式切换 */}
      <div className="flex items-center gap-2 px-2 shrink-0">
        <span className="text-xs text-slate-500">引擎:</span>
        {([['tech', '科技3D'], ['iso', '等轴测']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setRenderEngine(id)}
            className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-colors ${renderEngine === id ? 'bg-cyan-600/30 text-cyan-300 border border-cyan-500/50' : 'text-slate-500 border border-transparent hover:text-slate-300'}`}>
            {label}
          </button>
        ))}
        <span className="text-xs text-slate-500 ml-2">叠加层:</span>
        {(['combined', 'wind', 'light', 'people'] as const).map(mode => (
          <button key={mode} onClick={() => setCfdMode(mode)}
            className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-colors ${cfdMode === mode ? 'bg-blue-600/30 text-blue-300 border border-blue-500/50' : 'text-slate-500 border border-transparent hover:text-slate-300'}`}>
            {mode === 'combined' ? '综合' : mode === 'wind' ? '风场流线' : mode === 'light' ? '光场热力' : '人气'}
          </button>
        ))}
        <span className="text-xs text-slate-500 ml-2">流年:</span>
        <input
          type="number"
          value={liunianYear}
          onChange={(e: any) => setLiunianYear(+e.target.value || new Date().getFullYear())}
          className="w-16 px-1.5 py-1 rounded bg-[#1a1a2e] border border-theme text-slate-200 text-xs"
        />
      </div>

      {/* 渲染器：科技3D（默认）/ 等轴测（降级） */}
      <div className="glass-card rounded-xl p-2 overflow-hidden flex-1 min-h-0">
        <Suspense fallback={<div className="h-[500px] flex items-center justify-center text-slate-500 text-xs">渲染中...</div>}>
          {renderEngine === 'tech' ? (
            <House3DScene
              floorPlan={floorPlan}
              qiFlowResult={qiFlowResult || undefined}
              markers={markers}
              cfdData={cfdData}
              cfdMode={cfdMode}
              peopleData={peopleData}
              liunianMarkers={liunianMarkers}
              roomLuck={roomLuck}
              energyMaps={energyMaps}
              overallScore={overallScore}
              placementPlans={placementPlans}
              furniture={techFurniture}
              width={850}
              height={550}
            />
          ) : (
            <IsometricRenderer
              floorPlan={floorPlan}
              furniture={furniture}
              cfdData={cfdData}
              qiFlowResult={qiFlowResult || undefined}
              markers={markers}
              width={850}
              height={550}
              showCFD={true}
              cfdMode={cfdMode === 'people' ? 'combined' : cfdMode}
              showGrid={false}
            />
          )}
        </Suspense>
      </div>

      {/* 图例 */}
      <div className="flex flex-wrap gap-3 px-2 text-xs text-slate-500 shrink-0">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />吉位</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" />凶位</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" />财位</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" />健康位</span>
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-gradient-to-r from-blue-500 to-red-500 rounded" />风速(低→高)</span>
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-gradient-to-r from-indigo-800 to-yellow-300 rounded" />照度(暗→亮)</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
// 中央视图 3：真3D数字孪生（Three.js 全功能）
// ═══════════════════════════════════════

function True3DViewBase({ floorPlan, sitting, facing, moveInYear, qiFlowResult, setQiFlowResult, auspicious }: any) {
  const [computing, setComputing] = useState(false);
  const [computeProgress, setComputeProgress] = useState('');
  const qiFlowAbortRef = useRef<AbortController | null>(null);

  // 自动计算气流物理（Worker → 后端 → 主线程 三级降级，不阻塞UI）
  const handleComputeQiFlow = useCallback(async () => {
    if (!floorPlan || computing) return;
    setComputing(true);
    setComputeProgress('启动气流模拟...');
    const controller = new AbortController();
    qiFlowAbortRef.current = controller;
    try {
      const result = await simulateQiFlowAsync(floorPlan, sitting, facing, {
        timeout: 30000,
        signal: controller.signal,
        onProgress: (_step, _total, msg) => setComputeProgress(msg),
      });
      setQiFlowResult(result);
    } catch (err: any) {
      if (!err?.message?.includes('取消')) {
        console.error('Qi flow simulation error:', err);
      }
    } finally {
      qiFlowAbortRef.current = null;
      setComputing(false);
      setComputeProgress('');
    }
  }, [floorPlan, sitting, facing, setQiFlowResult, computing]);

  if (!floorPlan) {
    return (
      <div className="glass-card rounded-xl p-8 text-center flex-1 flex flex-col items-center justify-center">
        <Sparkles className="w-10 h-10 text-slate-600 mb-3" />
        <p className="text-sm text-slate-400">请先在左侧创建户型</p>
        <p className="text-xs text-slate-600 mt-1">Three.js 全功能真3D场景：气流物理 + 煞位标注 + 太极场 + 九星球</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 flex-1 min-h-0">
      {/* 气流物理计算 */}
      <div className="flex items-center gap-2 px-2 shrink-0">
        <button
          onClick={handleComputeQiFlow}
          disabled={computing}
          className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all bg-gradient-to-r from-blue-600/40 to-cyan-600/40 text-cyan-300 border border-cyan-500/30 hover:border-cyan-400/60 disabled:opacity-50"
        >
          {computing ? `⚙️ ${computeProgress || '计算中...'}` : '🌊 计算气流物理'}
        </button>
        {computing && (
          <button
            onClick={() => qiFlowAbortRef.current?.abort()}
            className="px-2 py-1.5 rounded-lg text-xs text-red-300 border border-red-500/30 hover:border-red-400/60 cursor-pointer"
          >
            取消
          </button>
        )}
        {qiFlowResult ? (
          <span className="text-xs text-emerald-400">
            ✓ 气场评分: {qiFlowResult.overallScore}/100 |
            路径: {qiFlowResult.paths?.length || 0}条 |
            太极场: {qiFlowResult.taijiFields?.length || 0}个
          </span>
        ) : (
          <span className="text-xs text-slate-500">点击计算后可查看气流/太极场动画</span>
        )}
        {qiFlowResult && (
          <span className="text-[10px] text-amber-400/90">⚠ {qiFlowResult.disclaimer || QI_FLOW_DISCLAIMER_FALLBACK}</span>
        )}
      </div>

      {/* Three.js 3D场景 */}
      <div className="glass-card rounded-xl overflow-hidden flex-1 min-h-[420px]">
        <Suspense fallback={<div className="h-full flex items-center justify-center text-slate-500 text-xs">加载Three.js引擎...</div>}>
          <DigitalTwinViewerLazy
            floorPlan={floorPlan}
            qiFlowResult={qiFlowResult || undefined}
            sitting={sitting}
            facing={facing}
            year={moveInYear}
            zibaiPalaces={auspicious?.zibai?.palaces}
            className="w-full h-full"
          />
        </Suspense>
      </div>

      {/* 说明 */}
      <div className="glass-card rounded-xl p-3 space-y-1 shrink-0">
        <p className="text-xs text-slate-400 font-medium">ℹ️ 真3D场景功能：</p>
        <div className="grid grid-cols-2 gap-1 text-xs text-slate-500">
          <span>🌬️ 风场粒子动画（实时）</span>
          <span>🌊 气流路径流线（贴壁而行）</span>
          <span>☯️ 太极场同心圆脉动</span>
          <span>⚠️ 煞位标注（八宅/流年）</span>
          <span>⭐ 九星能量球浮动</span>
          <span>🧭 二十四山罗盘叠加</span>
          <span>👁️ 俯瞰/斜视/南向/漫游视角</span>
          <span>🔒 图层独立开关控制</span>
          <span className="text-amber-400/80">⚠️ {QI_FLOW_DISCLAIMER_FALLBACK}</span>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
// 右栏：分析结果卡片 + 条文引用
// ═══════════════════════════════════════

function ResultsPaneBase(props: any) {
  const {
    design, auspicious, error, floorPlan, qiFlowResult,
    relatedPassages, showPassages, setShowPassages, expandedRoom, setExpandedRoom,
    memberAnalyses, eventAssessments,
    expandedSection, setExpandedSection,
    sitting, facing, liunianYear,
    ownerBirthYear, ownerBirthMonth, ownerBirthDay, ownerBirthHour, ownerGender, floor,
    missingCorner,
  } = props;

  const renderSection = (title: string, key: string, content: React.ReactNode) => {
    const open = expandedSection === key;
    return (
      <div className="border border-theme rounded-lg overflow-hidden mb-2">
        <button
          onClick={() => setExpandedSection(open ? null : key)}
          className="w-full flex items-center justify-between px-3 py-2 bg-theme-inset text-slate-200 text-xs font-bold hover:bg-[#222244] transition-colors rounded-none cursor-pointer"
        >
          <span>{title}</span>
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {open && <div className="px-3 py-2 text-[11px] text-slate-300 space-y-1.5">{content}</div>}
      </div>
    );
  };

  return (
    <>
      {error && (
        <div className="glass-card rounded-xl p-3 border border-red-500/30">
          <p className="text-xs text-red-400">{error}</p>
        </div>
      )}
      {!design && !auspicious && !error && (
        <div className="glass-card rounded-xl p-6 text-center">
          <Sparkles className="w-8 h-8 mx-auto text-slate-600 mb-2" />
          <p className="text-xs text-slate-400">尚未分析</p>
          <p className="text-xs text-slate-600 mt-1">
            {floorPlan ? '点击中央底部按钮启动多维风水推算' : '请先在左侧创建或选择户型'}
          </p>
        </div>
      )}

      {/* 八宅 + 紫白结果 */}
      {renderSection('🎓 流派详批（22 门派合参）', 'schools', (
        <Suspense fallback={<div className="h-24 flex items-center justify-center text-slate-500 text-xs">加载流派详批…</div>}>
          <SchoolsDetailSection sitting={sitting} facing={facing} moveInYear={liunianYear} ownerBirthYear={ownerBirthYear} ownerBirthMonth={ownerBirthMonth} ownerBirthDay={ownerBirthDay} ownerBirthHour={ownerBirthHour} gender={ownerGender} floor={floor} />
        </Suspense>
      ))}
      {missingCorner && renderSection('📐 缺角缺卦检测', 'missing', (
        <Suspense fallback={<div className="h-24 flex items-center justify-center text-slate-500 text-xs">加载缺角检测…</div>}>
          <MissingCornerLazy report={missingCorner} />
        </Suspense>
      ))}
      {auspicious && renderSection('📊 八宅 + 紫白飞星综合分析', 'bazhai', (
        <LazyReveal placeholderHeight={220}>
        <div className="glass-card rounded-xl p-3">
          <h3 className="text-xs font-bold text-slate-200 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            八宅 + 紫白飞星综合分析
          </h3>
          <div className="p-2 rounded-lg bg-purple-950/10 border border-purple-500/20 mb-2">
            <p className="text-xs text-purple-300 leading-relaxed">{auspicious.summary}</p>
            <p className="text-xs text-amber-300 mt-1">综合评分: <span className="text-lg font-bold">{auspicious.overallScore}</span>/100</p>
          </div>

          {/* B528：财神位落位检测——户型内 god_of_wealth 家具是否落在生气财位（提示不擅改） */}
          {(() => {
            const gw = floorPlan?.furniture?.find((f: any) => f.kind === 'god_of_wealth');
            if (!gw || !floorPlan) return null;
            const wealthMark = auspicious.markers.find((m: any) => m.type === 'wealth');
            if (!wealthMark) return null;
            const dims = floorPlan.dimensions;
            const cx = gw.x + gw.width / 2, cy = gw.y + gw.height / 2;
            const dist = Math.hypot(cx - wealthMark.worldX, cy - wealthMark.worldY);
            const tol = Math.min(dims.width, dims.height) * 0.25;
            const onWealth = dist <= tol;
            const dirLabel = (wealthMark as any).subLabel ?? (wealthMark as any).label ?? '';
            return (
              <div className={`p-2 rounded-lg border mb-2 ${onWealth ? 'border-emerald-500/30 bg-emerald-950/20' : 'border-amber-500/30 bg-amber-950/20'}`}>
                <p className={`text-xs leading-relaxed ${onWealth ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {onWealth
                    ? `✓ 财神位已落在生气财位（${dirLabel}），得位`
                    : `⚠ 财神位未在生气财位（${dirLabel}），八宅生气方宜设神位/招财摆件，建议移至该方位附近`}
                </p>
              </div>
            );
          })()}

          {/* 八宅八方位 */}
          <h4 className="text-xs text-slate-400 font-bold mb-1.5">八宅吉凶方位（宅卦{auspicious.bazhai.houseGua}盘）</h4>
          <div className="grid grid-cols-4 gap-1.5 mb-2">
            {auspicious.bazhai.positions.map((pos: any) => (
              <div key={pos.direction} className={`p-1.5 rounded text-center border ${pos.isAuspicious ? 'border-emerald-500/30 bg-emerald-950/20' : 'border-red-500/30 bg-red-950/20'}`}>
                <div className="text-xs text-slate-500">{pos.direction}</div>
                <div className={`text-xs font-bold ${pos.isAuspicious ? 'text-emerald-400' : 'text-red-400'}`}>{pos.starName}</div>
                <div className="text-[11px] text-slate-500">{pos.score > 0 ? '+' : ''}{pos.score}</div>
              </div>
            ))}
          </div>

          {/* B2747：命卦星盘分列对照（《八宅明镜》以命为主口径）——命宅不配时看命卦吉方 */}
          {auspicious.bazhai.mingGuaPositions && (
            <>
              <h4 className="text-xs text-slate-400 font-bold mb-1.5">
                命卦{auspicious.bazhai.personalGua}（{auspicious.bazhai.personalType}）吉凶方位对照
                {!auspicious.bazhai.isMatched && <span className="text-amber-400 ml-1">· 宅命不配，宜优先取命卦吉方</span>}
              </h4>
              <div className="grid grid-cols-4 gap-1.5 mb-2">
                {auspicious.bazhai.mingGuaPositions.map((pos: any) => (
                  <div key={`ming-${pos.direction}`} className={`p-1.5 rounded text-center border ${pos.isAuspicious ? 'border-emerald-500/30 bg-emerald-950/20' : 'border-red-500/30 bg-red-950/20'}`}>
                    <div className="text-xs text-slate-500">{pos.direction}</div>
                    <div className={`text-xs font-bold ${pos.isAuspicious ? 'text-emerald-400' : 'text-red-400'}`}>{pos.starName}</div>
                    <div className="text-[11px] text-slate-500">{pos.score > 0 ? '+' : ''}{pos.score}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* 紫白飞星九宫 */}
          <h4 className="text-xs text-slate-400 font-bold mb-1.5">玄空飞星九宫（{auspicious.zibai.period}运）</h4>
          <div className="grid grid-cols-3 gap-1">
            {[[4, 9, 2], [3, 5, 7], [8, 1, 6]].flat().map(pid => {
              const palace = auspicious.zibai.palaces.find((p: any) => p.palaceId === pid);
              if (!palace) return <div key={pid} />;
              return (
                <div key={pid} className={`p-1.5 rounded border text-center ${palace.combinedScore >= 65 ? 'border-emerald-500/30 bg-emerald-950/10' : palace.combinedScore >= 45 ? 'border-slate-600/40 bg-slate-900/20' : 'border-red-500/30 bg-red-950/10'}`}>
                  <div className="text-[11px] text-slate-500">{palace.palaceName}</div>
                  <div className="text-xs font-bold text-slate-200">山{palace.mountainStar} 向{palace.facingStar}</div>
                  <div className={`text-xs ${palace.combinedScore >= 65 ? 'text-emerald-400' : palace.combinedScore >= 45 ? 'text-slate-400' : 'text-red-400'}`}>{palace.combinedScore}分</div>
                </div>
              );
            })}
          </div>
        </div>
        </LazyReveal>
      ))}

      {/* 逐成员命卦适配（W3） */}
      {memberAnalyses?.length > 0 && renderSection(`👪 家庭成员命卦适配 (${memberAnalyses.length})`, 'members', (
        <LazyReveal placeholderHeight={120}>
        <div className="glass-card rounded-xl p-3">
          <h3 className="text-xs font-bold text-slate-200 mb-2">👪 家庭成员命卦适配</h3>
          <div className="space-y-1.5">
            {memberAnalyses.map((ma: any, i: number) => (
              // B4578：资料不全的成员**也列出来**并说明原因（此前被引擎 filter 静默丢弃，用户以为漏了人）
              ma.status === 'undecided' ? (
                <div key={i} className="p-2 rounded-lg border border-slate-600/40 bg-slate-800/20" data-testid="home_member_undecided">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-200 font-bold">{ma.role}</span>
                    {ma.zodiac ? <span className="text-slate-500">属{ma.zodiac}</span> : null}
                    <span className="ml-auto px-1.5 py-0.5 rounded text-xs bg-slate-700/40 text-slate-400">命卦未判定</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{ma.reason}</p>
                </div>
              ) : (
              <div key={i} className={`p-2 rounded-lg border ${ma.isMatched ? 'border-emerald-500/25 bg-emerald-950/10' : 'border-amber-500/25 bg-amber-950/10'}`}>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-200 font-bold">{ma.role}</span>
                  <span className="text-slate-500">{ma.birthYear}年 属{ma.zodiac}</span>
                  <span className="text-purple-300">命卦{ma.personalGua}（{ma.personalType}）</span>
                  <span className={`ml-auto px-1.5 py-0.5 rounded text-xs ${ma.isMatched ? 'bg-emerald-900/40 text-emerald-300' : 'bg-amber-900/40 text-amber-300'}`}>
                    宅命{ma.isMatched ? '相配' : '不配'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{ma.suggestion}</p>
              </div>
              )
            ))}
          </div>
        </div>
        </LazyReveal>
      ))}

      {/* 动土/装修事件宜忌（W3） */}
      {eventAssessments?.length > 0 && renderSection(`🚧 动土/装修事件推算 (${eventAssessments.length})`, 'events', (
        <LazyReveal placeholderHeight={100}>
        <div className="glass-card rounded-xl p-3">
          <h3 className="text-xs font-bold text-slate-200 mb-2">🚧 动土/装修事件推算</h3>
          <div className="space-y-1.5">
            {eventAssessments.map((ea: any, i: number) => (
              <div key={i} className={`p-2 rounded-lg border ${ea.severity === 'danger' ? 'border-red-500/30 bg-red-950/15' : ea.severity === 'caution' ? 'border-amber-500/25 bg-amber-950/10' : 'border-emerald-500/25 bg-emerald-950/10'}`}>
                <p className={`text-xs font-bold ${ea.severity === 'danger' ? 'text-red-300' : ea.severity === 'caution' ? 'text-amber-300' : 'text-emerald-300'}`}>
                  {ea.severity === 'danger' ? '⚠️' : ea.severity === 'caution' ? '⚡' : '✅'} {ea.summary}
                </p>
                <ul className="mt-1 space-y-0.5">
                  {ea.verdicts.map((v: string, j: number) => (
                    <li key={j} className="text-xs text-slate-400 leading-relaxed">• {v}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        </LazyReveal>
      ))}

      {/* 布局方案结果 */}
      {design && renderSection('🏠 布局方案 — 综合评分 ' + design.overallScore + '/100', 'design', (
        <LazyReveal placeholderHeight={200}>
        <div className="glass-card rounded-xl p-3">
          <h3 className="text-xs font-bold text-slate-200 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            布局方案 — 综合评分 <span className="text-amber-300 text-base">{design.overallScore}/100</span>
          </h3>

          {/* 逐空间分析 */}
          {Object.entries(design.rooms).map(([roomId, roomDesign]: [string, any]) => {
            const rd = roomDesign;
            const roomFurniture = design.furnitureList.filter((f: any) => f.room === roomId);
            const sourceRoom = floorPlan?.rooms.find((r: any) => r.id === roomId);
            return (
              <div key={roomId} className="mb-2 border border-theme rounded-lg overflow-hidden">
                <button onClick={() => setExpandedRoom(expandedRoom === roomId ? null : roomId)}
                  className="w-full flex items-center justify-between px-3 py-2 bg-[#1a1a2e] text-slate-200 text-xs font-bold cursor-pointer hover:bg-[#222244]">
                  <span className="flex items-center gap-2">
                    {sourceRoom?.name || roomId}
                    {/* B1599：房间类型徽章（此前产出不显示） */}
                    {rd.roomType && <span className="text-[10px] px-1 py-0.5 rounded bg-indigo-900/60 text-indigo-300">{rd.roomType}</span>}
                    {rd.direction && <span className="text-[10px] text-slate-400">{rd.direction}</span>}
                    <span className={`text-xs px-1.5 py-0.5 rounded ${rd.score >= 70 ? 'bg-emerald-900/40 text-emerald-300' : rd.score >= 50 ? 'bg-amber-900/40 text-amber-300' : 'bg-red-900/40 text-red-300'}`}>{rd.score}分</span>
                  </span>
                  {expandedRoom === roomId ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                {expandedRoom === roomId && (
                  <div className="px-3 py-2 text-xs text-slate-300 space-y-2">
                    <p className="text-slate-400 bg-[#12122a] rounded p-2">{rd.analysis}</p>
                    {/* B1676：配色方案色卡（此前产出不显示——RoomDesign.colorScheme 孤儿接通，面向装修设计师） */}
                    {rd.colorScheme && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] text-slate-500 font-bold">配色方案:</span>
                        {(['wall', 'floor', 'accent'] as const).map((k) => {
                          const hex = rd.colorScheme?.hexValues?.[
                            k === 'wall' ? 0 : k === 'floor' ? 1 : 2
                          ] || rd.colorScheme?.[k];
                          return (
                            <span key={k} className="flex items-center gap-1">
                              <span className="w-3.5 h-3.5 rounded border border-white/20 inline-block" style={{ background: hex }} />
                              <span className="text-[10px] text-slate-400">{k === 'wall' ? '墙面' : k === 'floor' ? '地板' : '强调'}</span>
                              <span className="text-[10px] text-slate-600 font-mono">{hex}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {roomFurniture.length > 0 && (
                      <div>
                        <p className="text-xs text-slate-500 font-bold mb-1">家具 ({roomFurniture.length}件):</p>
                        {roomFurniture.map((f: any) => (
                          <div key={f.id} className="flex items-start gap-1.5 ml-2 mb-1">
                            <span className="text-amber-400">•</span>
                            <span className="text-slate-200 font-bold">{f.name}</span>
                            {/* B1599：家具优先级徽章 + 约束条件（此前产出不显示） */}
                            {f.priority === 'required' && <span className="text-[10px] px-1 rounded bg-rose-900/50 text-rose-300">必需</span>}
                            {f.priority === 'recommended' && <span className="text-[10px] px-1 rounded bg-amber-900/50 text-amber-300">宜设</span>}
                            {f.priority === 'optional' && <span className="text-[10px] px-1 rounded bg-slate-800 text-slate-400">可选</span>}
                            <span className="text-xs text-slate-500">{f.reason}</span>
                            {f.constraints?.length > 0 && <span className="text-[10px] text-slate-600">（{f.constraints.join('；')}）</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* 建议 + 古籍 */}
          {design.recommendations?.length > 0 && (
            <div className="mt-2 p-2 rounded-lg bg-amber-950/10 border border-amber-500/20">
              {design.recommendations.map((r: string, i: number) => (
                <p key={i} className="text-xs text-slate-300 mb-0.5">• {r}</p>
              ))}
            </div>
          )}
          {/* B1568：布局引擎条文证据链展示（此前产出但不显示） */}
          <YangPassageEvidenceSection evidence={design.passageEvidence} scoreAdjustment={design.passageScoreAdjustment} />
          <button onClick={() => setShowPassages(!showPassages)} className="flex items-center gap-1 mt-2 text-xs text-blue-400 hover:text-blue-300 cursor-pointer">
            <BookOpen className="w-3 h-3" />{showPassages ? '收起' : '查看'}古籍条文 ({relatedPassages.length})
          </button>
          {showPassages && (
            <div className="mt-2 space-y-1.5 max-h-52 overflow-y-auto">
              {relatedPassages.map((p: any, i: number) => (
                <div key={i} className="p-1.5 rounded bg-[#12122a] border border-theme text-xs">
                  <span className="text-amber-400/70 font-bold">{p.source}</span>
                  <span className="text-slate-500 ml-1">{p.text.slice(0, 80)}...</span>
                </div>
              ))}
            </div>
          )}
        </div>
        </LazyReveal>
      ))}

      {/* 气流诊断信息 */}
      {qiFlowResult?.diagnostics && qiFlowResult.diagnostics.length > 0 && renderSection('📊 气流诊断', 'qi', (
        <LazyReveal placeholderHeight={80}>
        <div className="glass-card rounded-xl p-3">
          <p className="text-xs text-amber-400 font-medium mb-1">📊 气流诊断：</p>
          <ul className="space-y-0.5">
            {qiFlowResult.diagnostics.map((d: string, i: number) => (
              <li key={i} className="text-xs text-slate-400">{d}</li>
            ))}
          </ul>
        </div>
        </LazyReveal>
      ))}
    </>
  );
}

// ═══════════════════════════════════════
// E20：子面板 memo 化 —— 主组件任一状态变更时，
// props 未变的分区跳过重渲染，切断连锁重渲染链
// ═══════════════════════════════════════
const ParamsPane = React.memo(ParamsPaneBase);
const PlanView = React.memo(PlanViewBase);
const Render3DView = React.memo(Render3DViewBase);
const True3DView = React.memo(True3DViewBase);
const ResultsPane = React.memo(ResultsPaneBase);
