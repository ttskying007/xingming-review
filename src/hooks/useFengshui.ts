/**
 * 风水分析 Hook — 管理阳宅分析与罗盘的 loading/error/result 状态
 *
 * 直接调用引擎函数（非 API 请求），避免不存在的路由导致前端崩溃。
 * 阴宅分析已全面迁至 panels/yin/useYinAnalysis（Worker 客户端 + 动态 import），
 * 原 useYinHouse 主线程直调旁路已封死移除（阶段2 W4 计算分层）。
 */

import { useState, useCallback, useRef } from 'react';
import type { FengshuiReport, YangHouseInput } from '../engine/fengshui/types';
import type { LuopanAnalysis } from '../engine/fengshui/luopan_engine';
import { analyzeYangHouse } from '../engine/fengshui/yang/index';
import { analyzeLuopan } from '../engine/fengshui/luopan_engine';
import { shouldUseRemoteAnalysis, remoteYangAnalysis } from '../services/analysis_gateway';
import { cacheManager, buildYangAnalysisCacheKey, stableJsonStringify } from '../utils/cache_service';
import { setYangReportForExport } from '../utils/report_data_bridge';
import { logger } from '../utils/logger';
import { softErrorMessage } from '../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹

// ===== 阳宅分析状态 =====

export interface YangHouseState {
  report: FengshuiReport | null;
  loading: boolean;
  error: string;
  analyze: (input: YangHouseInput) => Promise<void>;
  reset: () => void;
}

export function useYangHouse(): YangHouseState {
  const [report, setReport] = useState<FengshuiReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(false);

  const analyze = useCallback(async (input: YangHouseInput) => {
    abortRef.current = false;
    setLoading(true);
    setError('');

    // 需求⑥：浏览器持久缓存——同入参命中时直接复用报告（inputFingerprint 覆盖全部影响结果的字段）
    const cacheKey = buildYangAnalysisCacheKey({
      sitting: input.sitting,
      facing: input.facing,
      floor: input.floor,
      moveInYear: input.moveInYear,
      ownerBirthYear: input.ownerBirthYear,
      gender: input.gender,
      schools: input.schools,
      environFeatures: input.environFeatures,
      inputFingerprint: stableJsonStringify(input),
    });
    try {
      const cached = await cacheManager.get(cacheKey) as FengshuiReport | null;
      if (cached && !abortRef.current) {
        setReport(cached);
        setYangReportForExport(cached);
        setLoading(false);
        return;
      }
    } catch (cacheErr) {
      logger.warn('cache', '[cache] 阳宅缓存查询异常，继续正常计算:', cacheErr);
    }

    try {
      // R8 评分 API 化：enforce 开启走服务端；否则直接调用引擎（setTimeout 让 UI 先渲染 loading）
      const data = shouldUseRemoteAnalysis()
        ? await remoteYangAnalysis(input)
        : await new Promise<FengshuiReport>((resolve, reject) => {
            setTimeout(() => {
              try {
                resolve(analyzeYangHouse(input));
              } catch (e) {
                reject(e);
              }
            }, 0);
          });

      if (!abortRef.current) {
        setReport(data);
        // 写入报告导出数据桥（R7）：导出面板在别的 Tab 也能取到最近分析结果
        setYangReportForExport(data);
        // 需求⑥：写入缓存（异步，不阻塞 UI）
        try {
          const serializableData = JSON.parse(JSON.stringify(data));
          await cacheManager.set(cacheKey, serializableData, { memoryTtl: 60 * 60 * 1000, persistentTtl: 30 });
        } catch (cacheErr) {
          logger.warn('cache', '[cache] 阳宅结果写入缓存失败（不影响结果）:', cacheErr);
        }
      }
    } catch (err: any) {
      if (!abortRef.current) {
        setError(softErrorMessage('阳宅分析', err, '可调整坐向/流派后重试'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    abortRef.current = true;
    setReport(null);
    setError('');
    setLoading(false);
  }, []);

  return { report, loading, error, analyze, reset };
}

// ===== 罗盘分析状态 =====

export interface LuopanState {
  result: LuopanAnalysis | null;
  loading: boolean;
  error: string;
  analyze: (degree: number) => Promise<void>;
}

export function useLuopan(): LuopanState {
  const [result, setResult] = useState<LuopanAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const analyze = useCallback(async (degree: number) => {
    setLoading(true);
    setError('');

    try {
      const data = await new Promise<LuopanAnalysis>((resolve, reject) => {
        setTimeout(() => {
          try {
            resolve(analyzeLuopan(degree));
          } catch (e) {
            reject(e);
          }
        }, 0);
      });

      setResult(data);
    } catch (err: any) {
      setError(softErrorMessage('罗盘分析', err, '可调整参数后重试'));
    } finally {
      setLoading(false);
    }
  }, []);

  return { result, loading, error, analyze };
}
