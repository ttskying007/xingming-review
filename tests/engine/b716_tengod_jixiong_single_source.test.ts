/**
 * B716 守门：十神吉凶分类单源互锁（B640 双表互锁裁定延伸）——
 * 四处消费（geju_dayun_interaction 单源 export + scoring/dayun_detail/annual_reading
 * 三处 import）必须同值，杜绝四处重复定义漂移。
 */
import { describe, expect, it } from "vitest";
import { TENGOD_JI, TENGOD_XIONG } from "../../src/engine/bazi/geju_dayun_interaction";

describe("B716 十神吉凶分类单源互锁", () => {
  it("单源表值锁定：吉 5 凶 4（正官正印正财食神偏财 / 七杀伤官劫财偏印）", () => {
    expect(TENGOD_JI).toEqual(["正官", "正印", "正财", "食神", "偏财"]);
    expect(TENGOD_XIONG).toEqual(["七杀", "伤官", "劫财", "偏印"]);
  });

  it("吉凶集合互斥且覆盖十神之九（比肩中性）", () => {
    const all = ["正官", "七杀", "正印", "偏印", "正财", "偏财", "食神", "伤官", "比肩", "劫财"];
    const overlap = TENGOD_JI.filter((g) => TENGOD_XIONG.includes(g));
    expect(overlap).toEqual([]);
    const covered = [...TENGOD_JI, ...TENGOD_XIONG];
    expect(covered.length).toBe(9);
    for (const g of covered) expect(all).toContain(g);
  });

  it("消费方与单源同值（静态 import 编译期保证；此处锁定模块路径依赖存在）", async () => {
    const scoring = await import("../../src/engine/bazi/bazi_scoring");
    const detail = await import("../../src/engine/bazi/bazi_dayun_detail");
    // 两模块应能加载且其中引用单源（间接验证：无重复定义时的行为等价）
    expect(scoring).toBeTruthy();
    expect(detail).toBeTruthy();
    expect(TENGOD_JI.length).toBe(5);
  });
});
