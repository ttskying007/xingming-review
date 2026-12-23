/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Source Edition Manager (星命易学平台版本与校正文献管理器)
 * Standardizes source editions, text versions, and provides historical context and custom rule deviations.
 */

import { SourceEditionVal } from "./types.ts";

export interface SourceEditionMeta {
  id: SourceEditionVal;
  title: string;
  shortName: string;
  description: string;
  publicationDate: string;
  historyContext: string;
  ruleCorrectionPolicy: string;
  verified: boolean;
}

export class SourceEditionManager {
  private static EDITIONS: Record<string, SourceEditionMeta> = {
    XMSY_V1_GUJI: {
      id: "XMSY_V1_GUJI",
      title: "《星命易学》四库本公开文本",
      shortName: "四库本公开文本",
      description: "基于公开可核验文本建立规则库；当前规则校勘进行中。",
      publicationDate: "公元1773年（清乾隆三十八年）",
      historyContext: "基于《星命易学》公开可核验文本进行现代计算推导，重点核验其流年大限及星曜亮度规则。",
      ruleCorrectionPolicy: "遵循传统星历及古法判断，当前规则库已导入500条核验规则。",
      verified: true
    }
  };

  /**
   * Returns verification status of an edition
   */
  public static sourceVerification(id: SourceEditionVal): boolean {
    return id === "XMSY_V1_GUJI";
  }

  /**
   * Returns metadata for the selected source edition.
   */
  public static getEditionMeta(id: SourceEditionVal): SourceEditionMeta {
    return this.EDITIONS[id] || this.EDITIONS.XMSY_V1_GUJI;
  }

  /**
   * Applies the edition-specific multiplier or correction to state score delta.
   */
  public static applyRuleScale(id: string, baseDelta: number, isPositive: boolean): number {
    if (id === "XMSY_V1_GUJI") {
      // Guji: extreme weight on negative aspects
      return isPositive ? Math.round(baseDelta * 1.0) : Math.round(baseDelta * 1.15);
    }
    return baseDelta;
  }
}
