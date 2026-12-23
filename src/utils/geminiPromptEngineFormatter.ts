/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 多引擎结果 → Gemini Prompt 文本格式化器
 *
 * 将 FullXMSYReport 中新增的紫微斗数、子平八字五维评分、铁板神数、
 * 邵子神数、皇极经世等结构化计算结果，渲染为 Gemini 可读的自然语言
 * 输入段。各段在对应引擎数据缺失时自动降级跳过，避免编造数据。
 */

import type { FullXMSYReport } from "../engine/types.ts";

export function formatEngineResultsForPrompt(report: FullXMSYReport): string {
  const sections: string[] = [];

  // ───────────────────────────────────────────
  // 1. 紫微斗数排盘结果
  // ───────────────────────────────────────────
  if (report.ziweiChart) {
    const z = report.ziweiChart;
    const mingPalace = z.palaces[z.mingGong];
    const shenPalace = z.palaces[z.shenGong];

    const mingStars = mingPalace?.mainStars?.length
      ? mingPalace.mainStars.join("、")
      : "空宫";
    const mingBrightness = mingPalace?.brightness || "平";
    const shenStars = shenPalace?.mainStars?.length
      ? shenPalace.mainStars.join("、")
      : "空宫";

    // 紧凑的十二宫星曜分布摘要（仅主星 + 四化标记）
    const palaceSummary = z.palaces
      .map((p) => {
        const starText = p.mainStars.join("、") || "空宫";
        const sihuaText = p.sihua.length ? `〔${p.sihua.join("/")}〕` : "";
        return `${p.name}(${p.dizhi})：${starText}${sihuaText}`;
      })
      .join("； ");

    // 四化分布
    const sihuaText =
      `化禄：${z.sihua.lu}、化权：${z.sihua.quan}、化科：${z.sihua.ke}、化忌：${z.sihua.ji}`;

    // 当前大限：按命主当前年龄落入的限宫
    let daxianText = "无法确定";
    try {
      const birthYear = new Date(report.inputData.birthDateTime).getFullYear();
      const currentYear = new Date().getFullYear();
      const currentAge = Math.max(0, currentYear - birthYear);
      const currentDaxian = z.daxian.find(
        (d) => currentAge >= d.startAge && currentAge <= d.endAge
      );
      if (currentDaxian) {
        const daxianPalace = z.palaces[currentDaxian.palace];
        const daxianStars = daxianPalace
          ? [...daxianPalace.mainStars, ...daxianPalace.auxStars].join("、")
          : "";
        daxianText = `${currentDaxian.startAge}-${currentDaxian.endAge}岁 ${daxianPalace?.name || "未知"}宫（${daxianStars || "空宫"}）`;
      }
    } catch {
      daxianText = "计算失败";
    }

    sections.push(`## 紫微斗数排盘结果
- 命宫：${mingStars}（${mingBrightness}）
- 身宫：${shenStars}
- 各宫星曜分布摘要：${palaceSummary}
- 四化分布：${sihuaText}
- 当前大限宫位及主星：${daxianText}`);
  }

  // ───────────────────────────────────────────
  // 2. 子平八字五维评分
  // ───────────────────────────────────────────
  if (report.baziScoring) {
    const b = report.baziScoring;
    sections.push(`## 子平八字五维评分
- 日主旺衰：${b.wangshuaiScore}/100（${b.wangshuaiLevel}）
- 格局：${b.geJuName}
- 喜用神：${b.xiElements.join("、") || "中和，不强制喜忌"}
- 五维分：月令${b.yuelingScore}/30、根气${b.genqiScore}/30、透干${b.touganbangfuScore}/20、合冲${b.hechongxinghaiScore}/10、调候${b.tiaohouScore}/8`);
  }

  // ───────────────────────────────────────────
  // 3. 铁板神数
  // ───────────────────────────────────────────
  if (report.tiebanResult) {
    const t = report.tiebanResult;
    const clauses = t.clauses.length
      ? t.clauses
          .slice(0, 6)
          .map(
            (c, idx) =>
              `${idx + 1}. [第${c.id}条｜${c.domain}] ${c.clause}（来源：${c.source}，置信${Math.round(c.confidence * 100)}%）`
          )
          .join("\n")
      : "无匹配条文";

    sections.push(`## 铁板神数
- 太玄数：${t.taixuanTotal}
- 匹配条文：
${clauses}`);
  }

  // ───────────────────────────────────────────
  // 4. 邵子神数
  // ───────────────────────────────────────────
  if (report.shaoziResult) {
    const s = report.shaoziResult;
    const yh = s.yuanHuiYunShi;
    const clauses = s.clauses.length
      ? s.clauses
          .slice(0, 6)
          .map(
            (c, idx) =>
              `${idx + 1}. [第${c.id}条｜${c.category}] ${c.clause}（来源：${c.source}）`
          )
          .join("\n")
      : "无匹配条文";

    sections.push(`## 邵子神数
- FactSum：${s.factSum}
- 元会运世：上元${yh.hui}会${yh.yun}运${yh.shi}世
- 匹配条文：
${clauses}`);
  }

  // ───────────────────────────────────────────
  // 5. 皇极经世
  // ───────────────────────────────────────────
  if (report.huangjiResult) {
    const h = report.huangjiResult;
    const currentYear = new Date().getFullYear();
    const recent5 = h.yearlyScores
      .filter((ys) => ys.year >= currentYear - 2 && ys.year <= currentYear + 2)
      .sort((a, b) => a.year - b.year)
      .map((ys) => `${ys.year}年：${ys.gua}（${ys.finalScore}分）`)
      .join("、");

    sections.push(`## 皇极经世
- 值年卦：${h.annualGua}（卦气分：${h.guaEnergy}，综合分：${h.finalScore}）
- 流年趋势（近5年）：${recent5 || "无数据"}`);
  }

  return sections.join("\n\n");
}
