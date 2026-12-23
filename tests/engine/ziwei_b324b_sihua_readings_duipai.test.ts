/**
 * B324b — 四化飞星文本化解读库（ziwei_sihua_readings.ts）休眠孤库锁定测试
 *
 * B324 审计：本库 220 行 src/tests/批命 全域零引用（休眠孤库），四化解读
 * 实际由 ziwei_jiazhao/ziwei_zihua 等活体链路承担。暂保留数据资产，
 * 锁定 4化×12宫=48 条完整性防静默腐化；文本系通行教材总结（developer_note）。
 */
import { describe, it, expect } from "vitest";
import {
  SIHUA_PALACE_READINGS,
} from "../../src/engine/ziwei/ziwei_sihua_readings.ts";

const HUAS = ["禄", "权", "科", "忌"] as const;
const PALACES_12 = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];

describe("B324b 休眠孤库数据完整性（4×12=48）", () => {
  it("总数 48，每化恰 12 宫、每宫恰 4 化", () => {
    expect(SIHUA_PALACE_READINGS.length).toBe(48);
    for (const h of HUAS) {
      expect(SIHUA_PALACE_READINGS.filter(r => r.hua === h).length).toBe(12);
    }
    for (const p of PALACES_12) {
      expect(SIHUA_PALACE_READINGS.filter(r => r.palace === p).length).toBe(4);
    }
  });

  it("hua/palace 均在合法集合（无错字漂移）", () => {
    for (const r of SIHUA_PALACE_READINGS) {
      expect(HUAS).toContain(r.hua);
      expect(PALACES_12).toContain(r.palace);
    }
  });

  it("无重复键（hua+palace 唯一）", () => {
    const keys = SIHUA_PALACE_READINGS.map(r => `${r.hua}/${r.palace}`);
    expect(new Set(keys).size).toBe(48);
  });

  it("四域文本齐备非空（career/wealth/marriage/health）", () => {
    for (const r of SIHUA_PALACE_READINGS) {
      expect(r.reading.length).toBeGreaterThanOrEqual(15);
      expect(r.domains.career.length).toBeGreaterThan(0);
      expect(r.domains.wealth.length).toBeGreaterThan(0);
      expect(r.domains.marriage.length).toBeGreaterThan(0);
      expect(r.domains.health.length).toBeGreaterThan(0);
    }
  });
});

describe("B324b 语义方向抽查（四化通行口径防漂移）", () => {
  it("化禄主福禄/化权主权柄/化科主名声/化忌主阻滞（命宫条目）", () => {
    const ming = (h: string) => SIHUA_PALACE_READINGS.find(r => r.hua === h && r.palace === "命宫")!;
    expect(ming("禄").reading).toMatch(/福禄|丰足|顺遂/);
    expect(ming("权").reading).toMatch(/权|强势|掌/);
    expect(ming("科").reading).toMatch(/名声|名望|文书|才华/);
    expect(ming("忌").reading).toMatch(/阻滞|不顺|困扰|阻碍|波折/);
  });
});
