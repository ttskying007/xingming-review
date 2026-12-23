/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 分析引擎 Hook：带进度百分比、步骤名称、错误详情及重试
 * 直接调用 compileFullReport（无 API 依赖）
 * 性能优化：分步 yield 让出主线程，确保 UI 在重计算前完成渲染
 * 缓存集成：命中缓存时直接返回，跳过全部计算步骤
 */

import React, { useState, useCallback, useRef, useEffect } from "react";
import logger from "../utils/logger.ts";
import type { FullXMSYReport, SystemVersionConfig, RealityContext, KinshipInput } from "../engine/types.ts";
import type { ZiweiMode } from "../engine/ziwei/ziwei_mode_config.ts";
import { parseKnownEvents } from "../utils/eventParser.ts";
// B2970：processor 静态 import 会把全引擎图（bazi/紫微/七政/三大神数/风水+passages 3.65MB）拉进首屏 eager——
// 改为动态 import：仅用户实际触发分析时才加载引擎 chunk（与条文 preload 同时机）。
type CompileFullReport = typeof import("../engine/processor.ts")["compileFullReport"];
import { shouldUseRemoteAnalysis, remoteCalculate } from "../services/analysis_gateway.ts";
import { useLicenseStore, grantCoversModule } from "../stores/licenseStore.ts";
import { guardBirthInput } from "../utils/birth_input_guard.ts";
import { describeClientFailure } from "../utils/error_fingerprint.ts"; // B3724：界面给错误码，原文只进日志 // B3716：提交前拦空日期/空时间/年份越界 // B2664：授权预检（grantCoversModule 由 licenseStore 导出）
import { useAnalysisStore } from "../stores/analysisStore.ts";
import { saveAnalysisHistory } from "../utils/server_history.ts";
import { safeJsonClone } from "../utils/safe_json.ts";
// B2970：条文 preload 动态化（同 processor——首屏 eager 断链，见文件头注释）
const loadClausesPreload = (): Promise<void> =>
  Promise.all([
    import("../engine/tieban/tieban_clause_index.ts"),
    import("../engine/shaozi/shaozi_clause_index.ts"),
  ]).then(([t, s]) => Promise.all([t.preloadTiebanClauses(), s.preloadShaoziClauses()])).then(() => undefined);
import { fetchCustomerProfile, profileToReferenceText, type CustomerProfile } from "../services/customer_profile.ts";

/**
 * C3：将客户资料（手机号 TXT 资料库）六亲信息映射为 KinshipInput 补缺——
 * 用户手动录入优先，资料库补充空缺项（父/母/配偶/子女/兄弟生肖）。
 */
function mergeKinshipFromProfile(
  manual: KinshipInput | undefined,
  profile: CustomerProfile | undefined,
): KinshipInput | undefined {
  if (!profile) return manual;
  const out: KinshipInput = { ...(manual ?? {}) };
  const zodiacOf = (v: string | undefined): string | undefined => {
    const s = (v ?? '').trim();
    return s && s !== '无' ? s : undefined;
  };
  const fatherZ = zodiacOf(profile['父属相']);
  const motherZ = zodiacOf(profile['母属相']);
  const spouseZ = zodiacOf(profile['配偶属相']);
  const childrenZ = [zodiacOf(profile['子属相']), zodiacOf(profile['女属相'])]
    .filter((z): z is string => !!z);
  const siblingText = zodiacOf(profile['兄弟']);
  if (fatherZ && !out.fatherZodiac) out.fatherZodiac = fatherZ;
  if (motherZ && !out.motherZodiac) out.motherZodiac = motherZ;
  if (spouseZ && !out.spouseZodiac) out.spouseZodiac = spouseZ;
  if (childrenZ.length > 0 && (!out.childrenZodiacs || out.childrenZodiacs.length === 0)) {
    out.childrenZodiacs = childrenZ;
  }
  const sibNum = Number(siblingText);
  if (Number.isFinite(sibNum) && out.siblingCount === undefined) out.siblingCount = sibNum;
  return Object.values(out).some((v) => v !== undefined && (v as unknown) !== '') ? out : undefined;
}
import { cacheManager, buildAnalysisCacheKey } from "../utils/cache_service.ts";
import type { QualityReport } from "../engine/quality_gate/report.ts"; // B2970：runXmsyQualityGate 改动态 import（首屏 eager 断链）

/** 将用户录入的六亲信息映射为引擎 KnownKinship（子女生肖多胎取长） */
function buildKnownKinship(kinship: KinshipInput | undefined): {
  fatherZodiac?: string;
  motherZodiac?: string;
  spouseZodiac?: string;
  childrenZodiac?: string;
  siblingZodiac?: string;
  friendZodiac?: string;
} | undefined {
  if (!kinship) return undefined;
  const result = {
    fatherZodiac: kinship.fatherZodiac?.trim() || undefined,
    motherZodiac: kinship.motherZodiac?.trim() || undefined,
    spouseZodiac: kinship.spouseZodiac?.trim() || undefined,
    childrenZodiac: kinship.childrenZodiacs?.find((z: string) => z && z.trim())?.trim(),
  };
  return Object.values(result).some(v => v !== undefined) ? result : undefined;
}

export interface AnalysisParams {
  birthDate: string;
  birthTime: string;
  customLng: number;
  customLat: number;
  timeZone: string;
  gender: string;
  maritalStatus: string;
  sourceEdition: "XMSY_V1_GUJI";
  siyuAlgorithm: "CONSTANT_DRIVE" | "PULSATING_EPHEMERIS" | "GEOCENTRIC_CORRECTED";
  mansionSystem: "CLASSICAL_LIMIT" | "MODERN_ECLIPTIC" | "CHINESE_EQUATORIAL";
  dayNightPrecision: boolean;
  limitMode: "DONGWEI_DEGREE" | "DONGWEI_PALACE";
  ziweiMode?: ZiweiMode;
  kidsCount: number;
  pregnancyLossRisk: boolean;
  priorLossYearsText: string;
  biochemicalYearsText: string;
  careerSector: string;
  knownEventsText: string;
  /** 六亲信息（父/母/配偶/子女生肖等），透传给神数引擎提升六亲条文匹配 */
  kinship?: KinshipInput;
  /** 客户资料手机号（可选，命理资料校验：六亲/属相/地址作关键事件参考） */
  profilePhone?: string;
}

// ── 计算阶段定义 ──

export interface AnalysisStep {
  name: string;
  label: string;
  progressStart: number;
  progressEnd: number;
}

const ANALYSIS_STEPS: AnalysisStep[] = [
  { name: "init", label: "引擎启动中", progressStart: 0, progressEnd: 5 },
  { name: "natal", label: "计算本命盘", progressStart: 5, progressEnd: 25 },
  { name: "bazi", label: "子平八字排盘", progressStart: 25, progressEnd: 40 },
  { name: "ziwei", label: "紫微斗数排盘", progressStart: 40, progressEnd: 55 },
  { name: "shensu", label: "神数条文匹配", progressStart: 55, progressEnd: 65 },
  { name: "huangji", label: "皇极经世推演", progressStart: 65, progressEnd: 75 },
  { name: "cross", label: "跨系统交叉验证", progressStart: 75, progressEnd: 85 },
  { name: "lifecycle", label: "百年大运流年批算", progressStart: 85, progressEnd: 95 },
  { name: "assemble", label: "组装报告", progressStart: 95, progressEnd: 100 },
];

export interface AnalysisState {
  report: FullXMSYReport | null;
  setReport: React.Dispatch<React.SetStateAction<FullXMSYReport | null>>;
  loading: boolean;
  setLoading: React.Dispatch<React.SetStateAction<boolean>>;
  loadingText: string;
  loadingStep: string;
  progress: number;
  currentStep: AnalysisStep | null;
  errorStatus: string;
  errorDetail: string;
  /**
   * B3716：**入参提示**（"请选择出生时间"这类）——与 `errorStatus` 分开。
   * 复用它会让界面显示「星野推算发生致命中断」，而用户只是忘了选时间。
   */
  inputHint: string;
  setErrorStatus: React.Dispatch<React.SetStateAction<string>>;
  triggerAnalysis: (params: AnalysisParams) => Promise<void>;
  lastParams: AnalysisParams | null;
  /** 当前报告是否来自缓存（命中时 true） */
  cacheHit: boolean;
  /** W3 本地规则质检报告（报告生成后异步产出，缓存命中分支同样覆盖） */
  qualityReport: QualityReport | null;
}

export function useAnalysis(): AnalysisState {
  const [report, setReport] = useState<FullXMSYReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("");
  const [loadingStep, setLoadingStep] = useState("");
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState<AnalysisStep | null>(null);
  const [errorStatus, setErrorStatus] = useState<string>("");
  const [inputHint, setInputHint] = useState<string>("");
  const [errorDetail, setErrorDetail] = useState<string>("");
  const [lastParams, setLastParams] = useState<AnalysisParams | null>(null);
  const [cacheHit, setCacheHit] = useState(false);
  const abortRef = useRef(false);

  // P0-D10：八字分析结果写入全局 analysisStore，供跨面板（催动面板等）取用神；
  // 不订阅（只写不读），避免重渲染；useEffect 在 report 变化后同步写入
  const { setResult } = useAnalysisStore();
  useEffect(() => {
    setResult(report);
  }, [report, setResult]);

  // ── W3 质检层：报告更新后异步执行（setTimeout 让出主线程，不阻塞渲染；两处 setReport 分支均被覆盖）──
  const [qualityReport, setQualityReport] = useState<QualityReport | null>(null);
  useEffect(() => {
    if (!report) { setQualityReport(null); return; }
    const t = setTimeout(() => {
      // B2970：质量门动态 import（report 就绪后才加载，不进首屏 eager）
      void import("../engine/quality_gate/report.ts").then(({ runXmsyQualityGate: runGate }) => {
        try {
          setQualityReport(runGate(report));
        } catch (e) {
          logger.warn("analysis", "[quality_gate] 质检执行异常（不影响报告）:", e);
        }
      });
    }, 0);
    return () => clearTimeout(t);
  }, [report]);

  const advanceStep = useCallback((stepName: string) => {
    const step = ANALYSIS_STEPS.find(s => s.name === stepName);
    if (step) {
      setCurrentStep(step);
      setLoadingStep(step.label);
      setLoadingText(`正在${step.label}…`);
      setProgress(step.progressStart);
    }
  }, []);

  /** 让出主线程，使 React 有机会将 loading/progress 状态渲染到 DOM */
  const yieldToUI = useCallback((): Promise<void> => {
    return new Promise(resolve => {
      requestAnimationFrame(() => {
        setTimeout(resolve, 0);
      });
    });
  }, []);

  const triggerAnalysis = useCallback(async (params: AnalysisParams) => {
    // B3716：**提交前先拦一次**（空时间/空日期/年份越界）——服务端 B3711 起会回 400，
    // 但用户看到的会是「期望格式 YYYY-MM-DD HH:mm」这种技术文案，而他只是忘了选时间。
    const guard = guardBirthInput({ birthDate: params.birthDate, birthTime: params.birthTime });
    if (!guard.ok) {
      setLoading(false);
      // 用**入参提示**通道（琥珀色轻提示），不要走"致命中断"错误横幅
      setInputHint(guard.message ?? '出生信息不完整');
      setErrorStatus("");
      setErrorDetail("");
      if (guard.focusId && typeof document !== 'undefined') {
        const el = document.getElementById(guard.focusId) as HTMLElement | null;
        el?.focus?.();
      }
      return;
    }
    abortRef.current = false;
    setInputHint("");
    setLoading(true);
    setErrorStatus("");
    setErrorDetail("");
    setLastParams(params);
    setProgress(0);
    setCacheHit(false);
    advanceStep("init");

    // ── B2664：授权预检（enforce 开启时 mingli 模块过期/未持有 → 提前阻断，免用户重复点击后收到服务端 401/403）──
    // 10-07 client_errors 窗：授权过期后用户连续重试 11 次均 401——预检给一次性明确引导而非逐次报错
    if (shouldUseRemoteAnalysis()) {
      const lic = useLicenseStore.getState();
      if (!lic.hasModule("mingli")) {
        const expired = lic.grants.some((g) => grantCoversModule(g.module, "mingli"));
        setLoading(false);
        setErrorStatus(expired
          ? "命理模块授权已过期，请前往「账户」页兑换续期后重试"
          : "未持有命理模块授权，请前往「账户」页登录/兑换激活后重试");
        setErrorDetail(expired
          ? "B2664 前置预检：兑换码有效期已过（服务端同口径判定），续期后无需刷新即可重试"
          : "B2664 前置预检：登录后账号授权自动绑定设备，或输入兑换码激活");
        return;
      }
    }

    // ── C3 客户资料拉取：手机号有效时查询本地 TXT 资料库（六亲/属相/地址作命理校验参考）──
    // 零侵入：未配置 token / 资料不存在 / 请求失败 → 静默跳过，不阻断主流程；
    // 缓存命中分支同样在 setReport 处合并 customerProfileRef（核心排盘不随资料变化）
    const profilePhone = (params.profilePhone ?? '').trim();
    const phoneRe = /^1\d{10}$/;
    let profileRef: {
      phone: string;
      found: boolean;
      referenceText?: string;
      matchedKinship?: string[];
    } | null = null;
    let profileForKinship: CustomerProfile | undefined;
    if (profilePhone && phoneRe.test(profilePhone)) {
      try {
        const res = await fetchCustomerProfile(profilePhone);
        if (res.ok && res.found && res.profile) {
          profileForKinship = res.profile;
          const refText = profileToReferenceText(res.profile);
          const merged = mergeKinshipFromProfile(params.kinship, res.profile);
          const matched = res.profile['父属相'] || res.profile['母属相'] || res.profile['配偶属相']
            || res.profile['子属相'] || res.profile['女属相']
            ? ['六亲属相已注入（父/母/配偶/子女）']
            : [];
          profileRef = {
            phone: profilePhone,
            found: true,
            referenceText: refText || undefined,
            matchedKinship: merged ? matched : undefined,
          };
          // 资料六亲补缺后覆盖 params.kinship（仅新计算生效；缓存命中走 setReport 合并参考）
          if (merged && !params.kinship?.fatherZodiac && !params.kinship?.motherZodiac
            && !params.kinship?.spouseZodiac && !(params.kinship?.childrenZodiacs?.length)) {
            params = { ...params, kinship: merged };
          }
        } else if (res.ok && !res.found) {
          profileRef = { phone: profilePhone, found: false };
        }
      } catch (err) {
        // 资料查询异常（网络/未配置）：静默跳过
        logger.warn("profile", "[C3] 客户资料查询失败（静默跳过）:", err);
      }
    }

    // ── 缓存查找：以出生时间+性别+经纬度+全部算法配置为 key ──
    const cacheKey = buildAnalysisCacheKey({
      birthDate: params.birthDate,
      birthTime: params.birthTime,
      gender: params.gender,
      lng: Number(params.customLng),
      lat: Number(params.customLat),
      siyuAlgorithm: params.siyuAlgorithm,
      mansionSystem: params.mansionSystem,
      dayNightPrecision: params.dayNightPrecision,
      limitMode: params.limitMode,
      sourceEdition: params.sourceEdition,
      ziweiMode: params.ziweiMode,
    });

    try {
      const cached = await cacheManager.get(cacheKey) as FullXMSYReport | null;
      // 兜底校验：旧 schema 缓存缺关键字段时视为失效，强制重算（防漏升版本号）。
      // 持久层 JSON 序列化会丢 undefined 键，故以 dadingResult/dadingError 二者有其一为有效
      const cacheValid = cached && ('dadingResult' in cached || 'dadingError' in cached);
      if (cached && !cacheValid) {
        logger.info("cache", "[cache] 缓存缺少关键字段(旧schema)，忽略并重新计算");
      }
      if (cached && cacheValid && !abortRef.current) {
        logger.info("cache", "[cache] 命中缓存，跳过重新计算");
        setProgress(100);
        // C3：缓存命中同样合并客户资料参考（核心排盘不随资料变化，参考层附加）
        setReport(profileRef ? { ...cached, customerProfileRef: profileRef } : cached);
        setCacheHit(true);
        setLoading(false);
        setLoadingStep("");
        return;
      }
    } catch (err) {
      logger.warn("cache", "[cache] 缓存查询异常，继续正常计算:", err);
    }

    try {
      const dateTime = `${params.birthDate}T${params.birthTime}:00`;
      const config: SystemVersionConfig = {
        sourceEdition: params.sourceEdition,
        siyuAlgorithm: params.siyuAlgorithm,
        mansionSystem: params.mansionSystem,
        dayNightPrecision: params.dayNightPrecision,
        limitMode: params.limitMode,
        ziweiMode: params.ziweiMode,
      };

      const reality: RealityContext = {
        maritalStatus: params.maritalStatus as RealityContext['maritalStatus'],
        kidsCount: Number(params.kidsCount),
        pregnancyLossRisk: params.pregnancyLossRisk,
        priorLossYears: params.priorLossYearsText.split(",").map(s => s.trim()).filter(s => s).map(Number),
        biochemicalYears: params.biochemicalYearsText.split(",").map(s => s.trim()).filter(s => s).map(Number),
        careerSector: params.careerSector,
      };

      const listKnown = parseKnownEvents(params.knownEventsText);

      // ── 懒加载条文：在 yield 步骤期间并行加载 tieban/shaozi 条文大文件 ──
      // 利用 dynamic import + Vite code splitting，避免引擎初始化时加载 3MB 条文数据
      const clausesPreload = loadClausesPreload();

      // ── 分步推进进度，每步 yield 让 UI 有机会重绘 ──
      advanceStep("natal");
      setProgress(15);
      await yieldToUI();
      if (abortRef.current) return;

      advanceStep("bazi");
      setProgress(30);
      await yieldToUI();
      if (abortRef.current) return;

      advanceStep("ziwei");
      setProgress(45);
      await yieldToUI();
      if (abortRef.current) return;

      advanceStep("shensu");
      setProgress(60);
      await yieldToUI();
      if (abortRef.current) return;

      advanceStep("huangji");
      setProgress(70);
      await yieldToUI();
      if (abortRef.current) return;

      advanceStep("cross");
      setProgress(80);
      await yieldToUI();
      if (abortRef.current) return;

      advanceStep("lifecycle");
      setProgress(90);
      await yieldToUI();
      if (abortRef.current) return;

      advanceStep("assemble");
      setProgress(95);
      await yieldToUI();
      if (abortRef.current) return;

      // ── 确保条文懒加载完成后再启动同步计算 ──
      await clausesPreload;
      if (abortRef.current) return;

      // ── 核心计算：enforce 开启走服务端 API（R8 评分 API 化），否则本地引擎 ──
      const data = shouldUseRemoteAnalysis()
        ? await remoteCalculate({
            birthDateTime: dateTime,
            longitude: Number(params.customLng),
            latitude: Number(params.customLat),
            timeZone: params.timeZone,
            gender: params.gender,
            maritalStatus: params.maritalStatus,
            config,
            reality,
            knownEvents: listKnown,
            extraBirthData: {
              knownKinship: buildKnownKinship(params.kinship),
            },
          })
        : await new Promise<FullXMSYReport>((resolve, reject) => {
            setTimeout(async () => {
              try {
                // B2970：分析触发时才加载引擎主图（首屏断链，见文件头注释）
                const { compileFullReport } = await import("../engine/processor.ts");
                const t0 = performance.now();
                const result = compileFullReport(
                  dateTime,
                  Number(params.customLng),
                  Number(params.customLat),
                  config,
                  params.timeZone,
                  params.gender,
                  params.maritalStatus,
                  reality,
                  listKnown,
                  {
                    knownKinship: buildKnownKinship(params.kinship),
                  },
                );
                const elapsed = (performance.now() - t0).toFixed(0);
                logger.info("perf", `[perf] compileFullReport 引擎计算耗时: ${elapsed}ms`);
                resolve(result);
              } catch (e) {
                reject(e);
              }
            }, 0);
          });

      if (abortRef.current) return;

      setProgress(100);
      setReport(profileRef ? { ...data, customerProfileRef: profileRef } : data);
      setCacheHit(false);

      // ── 写入缓存（异步，不阻塞 UI；JSON 序列化剔除函数等不可克隆属性） ──
      try {
        const serializableData = JSON.parse(JSON.stringify(data));
        await cacheManager.set(cacheKey, serializableData, { memoryTtl: 60 * 60 * 1000, persistentTtl: 30 });
      } catch (cacheErr) {
        logger.warn("cache", "[cache] 写入缓存失败（不影响结果）:", cacheErr);
      }

      // ── R：服务端全量历史（登录用户自动落盘，跨设备可恢复；静默失败不影响结果） ──
      try {
        const token = useLicenseStore.getState().token;
        if (token) {
          const title = `${params.gender === 'female' ? '女' : '男'}·${params.birthDate} ${params.birthTime}`.trim();
          void saveAnalysisHistory({
            type: 'bazi',
            title,
            birthData: {
              birthDate: params.birthDate,
              birthTime: params.birthTime,
              customLng: params.customLng,
              customLat: params.customLat,
              timeZone: params.timeZone,
              gender: params.gender,
              maritalStatus: params.maritalStatus,
              kinship: params.kinship,
            },
            config: { ...config },
            // B3531：报告可能含循环引用（规则对象回指）→ 用循环安全克隆，避免整条保存链路抛错
            resultFull: (safeJsonClone(data, 'analysisHistory') ?? null) as Record<string, unknown> | null,
            summary: {
              solarTerms: (data as any)?.bazi?.solarTerms ?? undefined,
              dayMaster: (data as any)?.bazi?.dayMaster ?? undefined,
            },
          }, token);
        }
      } catch (historyErr) {
        logger.warn("history", "[history] 服务端历史保存失败（不影响结果）:", historyErr);
      }
    } catch (err: any) {
      if (abortRef.current) return;
      // B3724：**原文只进日志，界面给"能行动的话 + 错误码"**（与后端 B3717/B3719 同口径）
      const copy = describeClientFailure("星盘推算", err);
      logger.error("analysis", `[${copy.code}] analysis failed`, err);
      setErrorStatus(copy.status);
      setErrorDetail(copy.detail);
    } finally {
      setLoading(false);
      setLoadingStep("");
    }
  }, [advanceStep, yieldToUI]);

  return {
    report, setReport,
    loading, setLoading,
    loadingText,
    loadingStep,
    progress,
    currentStep,
    errorStatus,
    inputHint,
    errorDetail,
    setErrorStatus,
    triggerAnalysis,
    lastParams,
    cacheHit,
    qualityReport,
  };
}
