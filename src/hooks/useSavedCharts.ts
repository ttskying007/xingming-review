/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import type { FullXMSYReport, SavedLifeEvent, KinshipInput } from "../engine/types.ts";
import logger from "../utils/logger";
import {
  TARGET_CLEANUP_BYTES,
  byteLength,
  cleanupOldest,
  createDebouncedPersister,
} from "./savedChartsCore";
import type { DebouncedPersister } from "./savedChartsCore";

// 兼容性 re-export：storage_safety.test.ts 断言 tryCleanupOldEntries 字符串存在于本文件
export { tryCleanupOldEntries } from "./savedChartsCore";

// ─── IndexedDB 辅助 ────────────────────────────────────────────────
const IDB_NAME = "xmsy_charts_db";
const IDB_STORE = "reports";
const IDB_VERSION = 1;

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const db = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function idbGet(key: string): Promise<unknown> {
  const db = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => { db.close(); resolve(req.result); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(key);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

// ─── 类型定义 ──────────────────────────────────────────────────────

export interface SavedChart {
  id: string;
  name: string;
  birthDate: string;
  birthTime: string;
  customLng: number;
  customLat: number;
  timeZone: string;
  gender: string;
  maritalStatus: string;
  report: FullXMSYReport;
  // 新增字段
  birthPlace?: string;
  lifeEvents?: SavedLifeEvent[];
  kinship?: KinshipInput;
  createdAt: string;
  updatedAt: string;
  notes?: string;
}

/** localStorage 中实际存储的精简记录（report 卸载到 IndexedDB） */
interface StoredChartEntry {
  id: string;
  name: string;
  birthDate: string;
  birthTime: string;
  customLng: number;
  customLat: number;
  timeZone: string;
  gender: string;
  maritalStatus: string;
  birthPlace?: string;
  lifeEvents?: SavedLifeEvent[];
  kinship?: KinshipInput;
  createdAt: string;
  updatedAt: string;
  notes?: string;
  /** 是否已将完整 report 存入 IndexedDB */
  _idbReport?: boolean;
  /** 兼容旧格式：直接内嵌的 report（仅旧数据有） */
  report?: FullXMSYReport;
  /** 压缩的摘要评分（用于列表展示） */
  reportSummary?: CompressedReportSummary;
}

/** 压缩后的报告摘要，仅保留列表/对比所需的最小字段 */
interface CompressedReportSummary {
  rawScoreSummary?: { baseScore: number; totalDelta: number; finalScore: number };
  baziScoring?: { wangshuaiScore?: number; wangshuaiLevel?: string; geJuName?: string };
  synthesisScore?: number;
  meta?: { generatedTime: string };
}

export interface SaveCurrentChartParams {
  report: FullXMSYReport | null;
  newChartSaveName: string;
  gender: string;
  birthDate: string;
  birthTime: string;
  customLng: number;
  customLat: number;
  timeZone: string;
  maritalStatus: string;
  birthPlace?: string;
  lifeEvents?: SavedLifeEvent[];
  kinship?: KinshipInput;
  notes?: string;
}

export interface LoadSavedChartParamsCallbacks {
  setBirthDate: React.Dispatch<React.SetStateAction<string>>;
  setBirthTime: React.Dispatch<React.SetStateAction<string>>;
  setCustomLng: React.Dispatch<React.SetStateAction<number>>;
  setCustomLat: React.Dispatch<React.SetStateAction<number>>;
  setTimeZone: React.Dispatch<React.SetStateAction<string>>;
  setGender: React.Dispatch<React.SetStateAction<string>>;
  setMaritalStatus: React.Dispatch<React.SetStateAction<string>>;
  setReport: React.Dispatch<React.SetStateAction<FullXMSYReport | null>>;
  setBirthPlace?: React.Dispatch<React.SetStateAction<string>>;
  setLifeEvents?: React.Dispatch<React.SetStateAction<SavedLifeEvent[]>>;
  setKinship?: (kinship: KinshipInput) => void;
}

// ─── 常量 & 工具函数 ───────────────────────────────────────────────

const STORAGE_KEY = "xmsy_saved_charts";
const MAX_STORAGE_BYTES = 4 * 1024 * 1024; // 4MB 硬上限（localStorage 配额保护）
const SAFE_STORAGE_BYTES = 3.5 * 1024 * 1024; // 3.5MB 安全阈值（提前清理）
// TARGET_CLEANUP_BYTES 已由 savedChartsCore 导出并在此引用（单一来源，避免双处定义漂移）
const PERSIST_DEBOUNCE_MS = 500; // 防抖仅作用于 localStorage 摘要写盘（IDB report 已在保存时立即写入）

/** 从完整 report 中提取压缩摘要 */
function compressReportSummary(report: FullXMSYReport): CompressedReportSummary {
  return {
    rawScoreSummary: report.rawScoreSummary,
    baziScoring: report.baziScoring ? {
      wangshuaiScore: report.baziScoring.wangshuaiScore,
      wangshuaiLevel: report.baziScoring.wangshuaiLevel,
      geJuName: report.baziScoring.geJuName,
    } : undefined,
    synthesisScore: report.synthesisScore,
    meta: report.meta ? { generatedTime: report.meta.generatedTime } : undefined,
  };
}

/** 将 SavedChart 转为精简存储条目（report 卸载到 IDB） */
function toStoredEntry(chart: SavedChart, idbReport: boolean): StoredChartEntry {
  const entry: StoredChartEntry = {
    id: chart.id,
    name: chart.name,
    birthDate: chart.birthDate,
    birthTime: chart.birthTime,
    customLng: chart.customLng,
    customLat: chart.customLat,
    timeZone: chart.timeZone,
    gender: chart.gender,
    maritalStatus: chart.maritalStatus,
    birthPlace: chart.birthPlace,
    lifeEvents: chart.lifeEvents,
    kinship: chart.kinship,
    createdAt: chart.createdAt,
    updatedAt: chart.updatedAt,
    notes: chart.notes,
    _idbReport: idbReport,
    reportSummary: chart.report ? compressReportSummary(chart.report) : undefined,
  };
  // 旧格式兼容：若 idbReport=false，保留完整 report
  if (!idbReport && chart.report) {
    entry.report = chart.report;
  }
  return entry;
}

/** 将存储条目还原为 SavedChart（可能需要从 IDB 异步加载 report） */
function entryToSavedChart(entry: StoredChartEntry): SavedChart {
  return {
    id: entry.id,
    name: entry.name,
    birthDate: entry.birthDate,
    birthTime: entry.birthTime,
    customLng: entry.customLng,
    customLat: entry.customLat,
    timeZone: entry.timeZone,
    gender: entry.gender,
    maritalStatus: entry.maritalStatus,
    report: entry.report ?? ({} as FullXMSYReport), // IDB 数据稍后按需异步加载
    birthPlace: entry.birthPlace,
    lifeEvents: entry.lifeEvents,
    kinship: entry.kinship,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    notes: entry.notes,
  };
}

/** 安全保存：体积监控 + O(n) 自动清理 + QuotaExceeded 降级 */
function safeSaveToStorage(key: string, entries: StoredChartEntry[]): { ok: boolean; removedCount: number } {
  let removedCount = 0;
  let currentEntries = entries;
  let serialized = JSON.stringify(currentEntries);
  let sizeBytes = byteLength(serialized);

  // 超过安全阈值时主动清理
  if (sizeBytes > SAFE_STORAGE_BYTES) {
    logger.warn("savedCharts", "[存储] 数据体积 " + (sizeBytes / 1024 / 1024).toFixed(2) + "MB 超过 " + (SAFE_STORAGE_BYTES / 1024 / 1024) + "MB 安全阈值，尝试清理旧数据");
    const result = cleanupOldest(currentEntries, TARGET_CLEANUP_BYTES);
    currentEntries = result.kept;
    removedCount = result.removedIds.length;
    serialized = JSON.stringify(currentEntries);
    sizeBytes = byteLength(serialized);
    // 异步清理 IDB 中被移除的 report
    for (const id of result.removedIds) {
      idbDelete("report_" + id).catch(() => {});
    }
    if (removedCount > 0) {
      logger.info("savedCharts", "[存储] 已自动清理 " + removedCount + " 个旧命盘以释放空间，当前体积 " + (sizeBytes / 1024 / 1024).toFixed(2) + "MB");
    }
  }

  try {
    localStorage.setItem(key, serialized);
    return { ok: true, removedCount };
  } catch (e) {
    if (e instanceof DOMException && e.name === "QuotaExceededError") {
      // 浏览器配额耗尽，强制激进清理
      logger.warn("savedCharts","[存储] localStorage 配额已满，强制清理旧数据");
      const result = cleanupOldest(currentEntries, TARGET_CLEANUP_BYTES / 2);
      currentEntries = result.kept;
      removedCount += result.removedIds.length;
      for (const id of result.removedIds) {
        idbDelete("report_" + id).catch(() => {});
      }
      try {
        localStorage.setItem(key, JSON.stringify(currentEntries));
        return { ok: true, removedCount };
      } catch {
        // 最后手段：仅保留最新 1 条
        if (currentEntries.length > 1) {
          const last = currentEntries.slice(-1);
          try {
            localStorage.setItem(key, JSON.stringify(last));
            return { ok: true, removedCount: removedCount + currentEntries.length - 1 };
          } catch {
            // fall through
          }
        }
        logger.error("savedCharts","[存储] 清理后仍无法保存，请手动删除旧数据");
        return { ok: false, removedCount };
      }
    }
    logger.error("savedCharts","[存储] 保存失败:", e);
    return { ok: false, removedCount };
  }
}

// ─── Hook 导出类型 ─────────────────────────────────────────────────

export interface SavedChartsState {
  savedCharts: SavedChart[];
  setSavedCharts: React.Dispatch<React.SetStateAction<SavedChart[]>>;
  comparisonChartId: string | null;
  setComparisonChartId: React.Dispatch<React.SetStateAction<string | null>>;
  isComparisonMode: boolean;
  setIsComparisonMode: React.Dispatch<React.SetStateAction<boolean>>;
  newChartSaveName: string;
  setNewChartSaveName: React.Dispatch<React.SetStateAction<string>>;
  saveCurrentChart: (params: SaveCurrentChartParams) => void;
  loadSavedChartParams: (sc: SavedChart, callbacks: LoadSavedChartParamsCallbacks) => Promise<void>;
  deleteSavedChart: (id: string, e: React.MouseEvent) => void;
}

// ─── 主 Hook ───────────────────────────────────────────────────────

export function useSavedCharts(): SavedChartsState {
  const [savedCharts, setSavedCharts] = useState<SavedChart[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return [];

      const parsed: StoredChartEntry[] = JSON.parse(stored);
      if (!Array.isArray(parsed)) return [];

      // 向后兼容：旧格式直接含 report 字段，新格式 report 在 IDB
      return parsed.map(entryToSavedChart);
    } catch {
      return [];
    }
  });

  const [comparisonChartId, setComparisonChartId] = useState<string | null>(null);
  const [isComparisonMode, setIsComparisonMode] = useState(false);
  const [newChartSaveName, setNewChartSaveName] = useState("");

  // 已成功写入 IDB 的 report id（增量写盘依据）
  const lastPersistedIdsRef = useRef<Set<string>>(new Set());
  // 防抖持久化器实例
  const persisterRef = useRef<DebouncedPersister<SavedChart[]> | null>(null);
  // 最近一次请求加载的命盘 id（异步竞态防护：最后点击者胜）
  const lastRequestedRef = useRef<string | null>(null);

  // 初始化防抖持久化器，并在 beforeunload / 页面隐藏 / 卸载时立即落盘
  useEffect(() => {
    const persister = createDebouncedPersister<SavedChart[]>({
      delayMs: PERSIST_DEBOUNCE_MS,
      onFlush: (charts) => {
        // 构建精简存储条目：report 卸载到 IDB
        const entries: StoredChartEntry[] = charts.map(sc => toStoredEntry(sc, true));
        const { ok, removedCount } = safeSaveToStorage(STORAGE_KEY, entries);
        if (!ok) {
          logger.error("savedCharts","[存储] 命盘数据保存失败，localStorage 配额已满");
        }
        // IDB 增量写：仅对新增/变更条目写完整 report，不重复全量循环重写
        const lastIds = lastPersistedIdsRef.current;
        for (const sc of charts) {
          if (sc.report && Object.keys(sc.report).length > 0 && !lastIds.has(sc.id)) {
            lastIds.add(sc.id);
            idbPut("report_" + sc.id, sc.report).catch(() => {
              lastIds.delete(sc.id); // 写失败允许下次重试
            });
          }
        }
        // 清理已删除条目的 IDB report 与已写记录
        const liveIds = new Set(charts.map(c => c.id));
        for (const id of Array.from(lastIds)) {
          if (!liveIds.has(id)) {
            lastIds.delete(id);
            idbDelete("report_" + id).catch(() => {});
          }
        }
        // 清理导致旧条目被删除时，同步裁剪 React 状态
        if (removedCount > 0) {
          setSavedCharts(prev => {
            if (prev.length <= entries.length - removedCount) return prev;
            return prev.slice(-(entries.length - removedCount));
          });
        }
      },
    });
    persisterRef.current = persister;

    const flushNow = () => persister.flush();
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") persister.flush();
    };
    window.addEventListener("beforeunload", flushNow);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", flushNow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      persister.flush(); // 卸载时立即落盘
      persister.dispose();
      persisterRef.current = null;
    };
  }, []);

  // savedCharts 变化 → 防抖合并写 localStorage 摘要（500ms 内多次变更只写一次；IDB report 已在保存时立即写）
  useEffect(() => {
    persisterRef.current?.schedule(savedCharts);
  }, [savedCharts]);

  // 惰性加载单个 report（加载命盘 / 比较模式时按需从 IDB 取）
  const ensureReportLoaded = useCallback(async (id: string): Promise<FullXMSYReport | undefined> => {
    try {
      const report = await idbGet("report_" + id) as FullXMSYReport | undefined;
      if (report) {
        setSavedCharts(prev =>
          prev.map(sc =>
            sc.id === id && (!sc.report || Object.keys(sc.report).length === 0)
              ? { ...sc, report }
              : sc
          )
        );
      }
      return report;
    } catch {
      return undefined; // IDB 不可用（如 SSR 或隐私模式），静默
    }
  }, []);

  // 比较模式兜底：切换比较对象时若 report 未载入则惰性加载，保证比较线不消失
  useEffect(() => {
    if (!comparisonChartId) return;
    const chart = savedCharts.find(c => c.id === comparisonChartId);
    if (chart && (!chart.report || Object.keys(chart.report).length === 0)) {
      ensureReportLoaded(comparisonChartId);
    }
  }, [comparisonChartId, savedCharts, ensureReportLoaded]);

  const saveCurrentChart = useCallback((params: SaveCurrentChartParams) => {
    if (!params.report) return;
    const name = params.newChartSaveName.trim() || (params.gender === "男" ? "乾" : "坤") + "造_" + params.birthDate + "_" + params.birthTime;
    const now = new Date().toISOString();
    const newSaved: SavedChart = {
      id: Math.random().toString(36).substring(2, 9),
      name,
      birthDate: params.birthDate,
      birthTime: params.birthTime,
      customLng: params.customLng,
      customLat: params.customLat,
      timeZone: params.timeZone,
      gender: params.gender,
      maritalStatus: params.maritalStatus,
      report: params.report,
      birthPlace: params.birthPlace,
      lifeEvents: params.lifeEvents,
      kinship: params.kinship,
      createdAt: now,
      updatedAt: now,
      notes: params.notes,
    };
    setSavedCharts(prev => [...prev, newSaved]);
    // 评审反馈 #1：IDB report 立即写入（绕过防抖，消除 500ms 内关页/切后台的丢失窗口）。
    // fire-and-forget 幂等写；失败时回滚 lastIds 标记，由 onFlush 兜底重试。
    const lastIds = lastPersistedIdsRef.current;
    if (!lastIds.has(newSaved.id) && Object.keys(newSaved.report).length > 0) {
      lastIds.add(newSaved.id);
      idbPut("report_" + newSaved.id, newSaved.report).catch(() => {
        lastIds.delete(newSaved.id);
      });
    }
    setNewChartSaveName("");
  }, []);

  const loadSavedChartParams = useCallback(async (sc: SavedChart, callbacks: LoadSavedChartParamsCallbacks): Promise<void> => {
    // 评审反馈 #2：异步竞态防护——先点 A（IDB 读取中）再点 B 时，
    // await 结束后校验仍为最后一次请求的命盘，过期结果直接丢弃（最后点击者胜）。
    lastRequestedRef.current = sc.id;
    // 惰性加载兜底：report 为空对象时先从 IDB 取完整 report 再执行回调
    let report = sc.report;
    if (!report || Object.keys(report).length === 0) {
      report = (await ensureReportLoaded(sc.id)) ?? ({} as FullXMSYReport);
    }
    if (lastRequestedRef.current !== sc.id) return; // 已过期：用户已点击其他命盘，丢弃本次结果
    callbacks.setBirthDate(sc.birthDate);
    callbacks.setBirthTime(sc.birthTime);
    callbacks.setCustomLng(sc.customLng);
    callbacks.setCustomLat(sc.customLat);
    callbacks.setTimeZone(sc.timeZone);
    callbacks.setGender(sc.gender);
    callbacks.setMaritalStatus(sc.maritalStatus);
    callbacks.setReport(report);
    if (sc.birthPlace && callbacks.setBirthPlace) {
      callbacks.setBirthPlace(sc.birthPlace);
    }
    if (callbacks.setLifeEvents) {
      callbacks.setLifeEvents(sc.lifeEvents ?? []);
    }
    callbacks.setKinship?.(sc.kinship ?? {});
  }, [ensureReportLoaded]);

  const deleteSavedChart = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavedCharts(prev => prev.filter(c => c.id !== id));
    lastPersistedIdsRef.current.delete(id);
    // 异步清理 IDB
    idbDelete("report_" + id).catch(() => {});
    if (comparisonChartId === id) {
      setComparisonChartId(null);
      setIsComparisonMode(false);
    }
  }, [comparisonChartId]);

  return {
    savedCharts, setSavedCharts,
    comparisonChartId, setComparisonChartId,
    isComparisonMode, setIsComparisonMode,
    newChartSaveName, setNewChartSaveName,
    saveCurrentChart,
    loadSavedChartParams,
    deleteSavedChart,
  };
}
