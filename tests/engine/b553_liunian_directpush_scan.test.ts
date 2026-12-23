/**
 * B553 守门：流年干支直推（复制漂移）静态扫描锁（B511-B513 修复线复发预防）。
 *
 * 背景：B511/B512/B513 先后修复 BaziPanel/ZiweiPanel/ZiweiChartSVG 的
 * 「公历年整直推流年干支」与「当前日期立春界引擎口径」错位（1/1~立春段错一年）。
 * 本锁扫描 src/components + src/hooks + src/utils 全部 ts/tsx：
 *  - 任何文件出现 `(year|y|currentYear) - 4` / `- 1984` 型干支直推算式即须在
 *    ALLOWLIST 登记并注明口径（年份列表标签=公历年粒度合法；当前日期锚定=必须走
 *    resolveLiunianGanZhi/getLiunianGanZhiNow 引擎口径）；
 *  - 新文件触碰该算式 → 本测试失败 → 强制人工审计（防复制漂移第 7+ 例）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";

// 白名单：文件 → 口径说明（B553 静态审计逐个核verify过）
const ALLOWLIST: Record<string, string> = {
  // 年份列表行标签（公历年粒度，每行=整年；B553 审计：非当前日期锚定，合法）
  "BaziPanel.tsx": "L1389 兜底 yearlyScores 行标签（公历年粒度；引擎数据在列时不用兜底）",
  "ZiweiChartSVG.tsx": "getLiunianGanZhiList 逐年标签（B512 诚实标注：全年窗，当前流年走 getLiunianGanZhiNow 立春口径）",
  // 用户手选年份（用户输入=年粒度意图）
  "BaziRelationGraph.tsx": "L714 手选流年选择器（用户年粒度输入）",
  // 负数安全 + 年粒度（B553 审计：diff 有 +10/+12 mod 守卫，limitStartYear 年粒度）
  "AstroChartSVG.tsx": "L352 大限起始年化曜（diff 负数守卫齐全，年粒度标签）",
  // 风水太岁年干（moveInYear 用户年粒度输入；P2 登记：太岁换年立春界，年粒度输入无法消解，择日校验走 date_selection 体系）
  "useYangDerived.ts": "L101 都天杀年干（moveInYear 年粒度输入；太岁立春界问题 P2 存目）",
  // B3254 审计：B2985 从 family_events.ts 抽离的生肖纯函数（zodiacOfYear(year) 调用方传入年，无当前日期锦定；立春界 P2 与 family_events 同源存目）
  "zodiac_cn.ts": "zodiacOfYear 年粒度换算（调用方传年；B2985 性能抽离批，立春界 P2 同 family_events 存目）",
};

function* walkFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) yield* walkFiles(p);
    else if (/\.(tsx?|ts)$/.test(name) && !name.includes(".test.")) yield p;
  }
}

const PATTERN = /\(\s*(?:currentYear|year|y|moveInYear|limitStartYear)\s*-\s*(?:4|1984|baseYear)\s*\)|parseInt\([^)]+\)\s*-\s*4\s*\)/;

describe("B553 流年干支直推静态扫描锁", () => {
  it("直推算式仅存在于白名单文件", () => {
    const offenders: string[] = [];
    for (const base of ["src/components", "src/hooks", "src/utils"]) {
      for (const file of walkFiles(base)) {
        const rel = file.replace(/\\/g, "/");
        const baseName = rel.split("/").pop()!;
        if (ALLOWLIST[baseName]) continue; // 白名单按文件名登记（重名文件按全路径核对）
        const content = readFileSync(file, "utf-8");
        if (PATTERN.test(content)) offenders.push(rel);
      }
    }
    expect(
      offenders,
      `新文件触碰流年干支直推算式，须人工审计口径后在 ALLOWLIST 登记：\n${offenders.join("\n")}`,
    ).toEqual([]);
  });

  it("白名单文件均真实存在且命中算式（防白名单腐化）", () => {
    for (const name of Object.keys(ALLOWLIST)) {
      const hits: string[] = [];
      for (const base of ["src/components", "src/hooks", "src/utils"]) {
        for (const file of walkFiles(base)) {
          const rel = file.replace(/\\/g, "/");
          if (rel.split("/").pop() !== name) continue;
          if (PATTERN.test(readFileSync(file, "utf-8"))) hits.push(rel);
        }
      }
      expect(hits, `白名单项 ${name} 应真实命中直推算式`).not.toHaveLength(0);
    }
  });
});
