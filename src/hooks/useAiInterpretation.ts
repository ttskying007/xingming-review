/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback } from "react";
import type { FullXMSYReport } from "../engine/types.ts";
import logger from "../utils/logger";
import { buildInterpretPayload } from "../utils/interpret_payload";

export interface AiInterpretationState {
  aiInterpretation: string;
  setAiInterpretation: React.Dispatch<React.SetStateAction<string>>;
  aiLoading: boolean;
  setAiLoading: React.Dispatch<React.SetStateAction<boolean>>;
  showAibook: boolean;
  setShowAibook: React.Dispatch<React.SetStateAction<boolean>>;
  getGeminiInterpretation: () => Promise<void>;
}

export function useAiInterpretation(report: FullXMSYReport | null): AiInterpretationState {
  const [aiInterpretation, setAiInterpretation] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  const [showAibook, setShowAibook] = useState(false);

  const getGeminiInterpretation = useCallback(async () => {
    if (!report) return;
    setAiLoading(true);
    setAiInterpretation("");
    try {
      // B3689：**只发服务端 prompt 真正要用的字段**。
      // 原先整份 report 回传，`baziChart.ancientReadings` 一份就 10.5MB → 26MB 请求体 →
      // express.json 10MB 上限 → 413 →「AI 解盘」对重报告永久不可用（真实用户日志可核）。
      const payload = buildInterpretPayload(report);
      if (payload.truncated) logger.warn("aiInterpret", `解读请求体已截断至 ${(payload.bytes / 1024 / 1024).toFixed(1)}MB（原报告过大）`);
      const res = await fetch("/api/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report: payload.report }),
      });
      if (!res.ok) {
        // B3526：把服务端的**具体原因**带给用户，而不是笼统的「响应异常」。
        // 起因：B3524 给 AI 端点加了配额（6 次/分钟）与模块守卫，若仍走笼统文案，
        // 用户看到「AI解盘服务器响应异常」根本不知道该等一分钟还是去兑换模块。
        const body = await res.json().catch(() => null) as { error?: string; module?: unknown } | null;
        // 服务端已经给了可执行文案（如「AI 解读请求过于频繁（6 次/分钟）」）→ 直接用它，别叠加重复提示；
        // 只有在没有 error 文本时才按状态码兜底。
        const fallbackByStatus = res.status === 429 ? '请求过于频繁，请稍后再试'
          : (res.status === 403 ? '需要命理模块授权，请到账户页兑换'
            : (res.status === 413 ? '报告体量超出上限' : `HTTP ${res.status}`));
        throw new Error(body?.error?.trim() ? body.error : fallbackByStatus);
      }
      const data = await res.json();
      setAiInterpretation(data.interpretation);
    } catch (err: any) {
      logger.error("aiInterpret",err);
      setAiInterpretation("AI 命理大模型解读失败：" + err.message);
    } finally {
      setAiLoading(false);
    }
  }, [report]);

  return {
    aiInterpretation, setAiInterpretation,
    aiLoading, setAiLoading,
    showAibook, setShowAibook,
    getGeminiInterpretation,
  };
}
