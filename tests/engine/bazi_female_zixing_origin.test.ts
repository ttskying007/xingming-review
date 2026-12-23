/**
 * 女命子星口径溯源测试（B103）
 *
 * 发现（2026-09）：bazi_female_analysis（静态）注释「食神为女、伤官为子」
 * 与 bazi_kinship（事件）「女命食神为子」存在口径差异——查证为古籍版本分歧：
 * - 《渊海子平》论女命子息：「女命取伤官是子，食神是女；若见印绶枭神，难得子也」
 * - 《三命通会》卷十论女命：「食神得地子利也」「食为子息」
 * 处理：两处各按古籍口径实现，均补溯源注释，不合并（诚实标注版本分歧）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("女命子星口径溯源标注", () => {
  const femaleSrc = readFileSync(path.resolve(process.cwd(), "src/engine/bazi/bazi_female_analysis.ts"), "utf-8");
  const kinshipSrc = readFileSync(path.resolve(process.cwd(), "src/engine/bazi/event_rules_kinship.ts"), "utf-8");

  it("bazi_female_analysis 注明《渊海子平》伤官为子口径", () => {
    expect(femaleSrc).toContain("渊海子平");
    expect(femaleSrc).toContain("伤官是子");
    expect(femaleSrc).toContain("版本分歧");
  });

  it("bazi_kinship 注明《三命通会》食神为子口径", () => {
    expect(kinshipSrc).toContain("三命通会");
    expect(kinshipSrc).toContain("食神得地子利也");
    expect(kinshipSrc).toContain("版本分歧");
  });

  it("两处均诚实标注异文（不隐瞒口径差异）", () => {
    expect(femaleSrc).toContain("不合并");
    expect(kinshipSrc).toContain("渊海子平");
  });
});
