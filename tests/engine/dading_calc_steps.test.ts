/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 算法过程 calcSteps 展示验证
 *
 * 验证四个引擎的 calcSteps 输出格式、步骤序号、公式描述。
 */

import { describe, it, expect } from "vitest";
import {
  buildCalcDadingSteps,
  buildYuanShuSteps,
  buildZhongTianSteps,
  buildHouTianSteps,
  buildShaoziXiantianSteps,
  buildShaoziHoutianSteps,
  buildTiebanSteps,
  type CalcStep,
} from "../../src/engine/dading/dading_calc_steps.ts";

// ── 导入引擎获取真实数据 ──
import { calcDading } from "../../src/engine/dading/dading_engine.ts";
import { xianTianYuanShu, zhongTian, houTianShu } from "../../src/engine/dading/dading_yuncheng.ts"; // B3935 改名
import { xianTian, houTianGua as szHouTian, tianMing, diMing, renMing } from "../../src/engine/dading/dading_shaozi.ts";

const PILLARS = { year: "甲子", month: "丙寅", day: "戊寅", hour: "壬子" };

describe("大定数 calcSteps", () => {
  const r = calcDading(PILLARS);
  const steps = buildCalcDadingSteps(r);

  it("步骤数 >= 6 (4柱+错综+拆解+格局)", () => {
    expect(steps.length).toBeGreaterThanOrEqual(6);
  });

  it("每步有完整字段", () => {
    for (const s of steps) {
      expect(s.step).toBeGreaterThan(0);
      expect(s.label).toBeTruthy();
      expect(s.formula).toBeTruthy();
      expect(s.output).toBeDefined();
    }
  });

  it("首步是年柱取数", () => {
    expect(steps[0].label).toContain("年柱");
    expect(steps[0].label).toContain("甲子");
    expect(steps[0].output).toBe(84);
  });

  it("包含先天总数步骤", () => {
    const totalStep = steps.find(s => s.label.includes("错数") || s.label.includes("综数"));
    expect(totalStep).toBeDefined();
    expect(totalStep!.output).toBe(970);
  });

  it("包含元会运世拆解", () => {
    const seatStep = steps.find(s => s.label.includes("元会运世"));
    expect(seatStep).toBeDefined();
  });
});

describe("流年全周期 calcSteps", () => {
  const ys = xianTianYuanShu("甲子", "丙寅", "戊寅", "壬子");
  const zt = zhongTian(ys.total, ["甲子", "丙寅", "戊寅", "壬子"]);
  const ht = houTianShu(zt.value, ["甲子", "丙寅", "戊寅", "壬子"]);

  it("先天元数 steps: 4柱+总 = 5步", () => {
    const steps = buildYuanShuSteps(ys);
    expect(steps.length).toBe(5);
    expect(steps[0].output).toBe(84);
    expect(steps[4].output).toBe(970);
  });

  it("中天会数 steps: 4纳音+总 = 5步", () => {
    const steps = buildZhongTianSteps(ys.total, zt);
    expect(steps.length).toBe(5);
    expect(steps[4].output).toBe(1068);
  });

  it("后天运数 steps: 4纳音+总 = 5步", () => {
    const steps = buildHouTianSteps(zt.value, ht);
    expect(steps.length).toBe(5);
    expect(steps[4].output).toBe(1754);
  });

  it("各组步骤序号独立递增", () => {
    const ysSteps = buildYuanShuSteps(ys);
    const ztSteps = buildZhongTianSteps(ys.total, zt);
    const htSteps = buildHouTianSteps(zt.value, ht);
    for (const group of [ysSteps, ztSteps, htSteps]) {
      for (let i = 1; i < group.length; i++) {
        expect(group[i].step).toBeGreaterThan(group[i - 1].step);
      }
    }
  });
});

describe("邵子神数 calcSteps", () => {
  const p = { year: "壬午", month: "丁未", day: "庚辰", hour: "辛巳" };
  const xt = xianTian(p, "女", 2002);

  it("先天卦 steps: 5步", () => {
    const steps = buildShaoziXiantianSteps(xt);
    expect(steps.length).toBe(5);
    expect(steps[0].label).toContain("天数");
    expect(steps[4].label).toContain("先天命卦");
    expect(steps[4].output).toBe(xt.gua);
  });

  it("先天卦天数/地数正确", () => {
    const steps = buildShaoziXiantianSteps(xt);
    expect(steps[0].output).toBe(xt.tian);
    expect(steps[1].output).toBe(xt.di);
  });

  it("后天卦 steps: 3步", () => {
    const tm = tianMing(28);
    const dm = diMing(27);
    const ht = szHouTian(p, "女", tm, dm, 9544, xt.tian, xt.di);
    const steps = buildShaoziHoutianSteps(ht);
    expect(steps.length).toBe(3);
    expect(steps[2].output).toContain(ht.gua);
    expect(steps[2].output).toContain(ht.bian);
  });
});

describe("铁板神数 calcSteps", () => {
  it("7步完整链路", () => {
    const xt = { yueMing: 9, shiMing: 7, num: 5 };
    const wy = { yin: "羽", num: 5 };
    const rm = 7;
    const sy = 4;
    const kk = { he: 11, ke: "正刻" };
    const benShu = 914;
    const htm = 7;

    const steps = buildTiebanSteps(xt, wy, rm, sy, kk, benShu, htm);
    expect(steps.length).toBe(7);
    expect(steps[0].label).toContain("先天命数");
    expect(steps[0].output).toBe(5);
    expect(steps[4].label).toContain("考刻");
    expect(steps[4].output).toBe("正刻");
    expect(steps[5].label).toContain("本命数");
    expect(steps[5].output).toBe(914);
    expect(steps[6].label).toContain("后天命数");
    expect(steps[6].output).toBe(7);
  });

  it("步骤序号连续", () => {
    const steps = buildTiebanSteps(
      { yueMing: 1, shiMing: 1, num: 3 },
      { yin: "宫", num: 1 },
      1, 1, { he: 2, ke: "初刻" }, 181, 4,
    );
    for (let i = 0; i < steps.length; i++) {
      expect(steps[i].step).toBe(i + 1);
    }
  });
});

describe("CalcStep 格式一致性", () => {
  it("所有 build 函数输出符合 CalcStep 接口", () => {
    const allSteps: CalcStep[] = [
      ...buildCalcDadingSteps(calcDading(PILLARS)),
      ...buildYuanShuSteps(xianTianYuanShu("甲子", "丙寅", "戊寅", "壬子")),
      ...buildShaoziXiantianSteps(xianTian({ year: "壬午", month: "丁未", day: "庚辰", hour: "辛巳" }, "女", 2002)),
      ...buildTiebanSteps(
        { yueMing: 9, shiMing: 7, num: 5 },
        { yin: "羽", num: 5 },
        7, 4, { he: 11, ke: "正刻" }, 914, 7,
      ),
    ];

    for (const s of allSteps) {
      expect(typeof s.step).toBe("number");
      expect(typeof s.label).toBe("string");
      expect(typeof s.formula).toBe("string");
      expect(typeof s.input).toBe("object");
      expect(s.output).toBeDefined();
    }
    expect(allSteps.length).toBeGreaterThan(20);
  });
});
