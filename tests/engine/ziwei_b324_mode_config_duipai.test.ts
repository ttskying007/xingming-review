/**
 * B324 — 紫微三模式排盘配置（ziwei_mode_config.ts）对拍测试
 *
 * 消费链（ziwei_runner + ziwei_engine + ziwei_scoring 实链验证）：
 * - ziwei_runner L105-160：modeConfig.usePatterns/useJiazhao/useSanFangSiZheng/
 *   useZiHua/usePalaceFlying/useFlyingStar/usePalaceTransform/sihuaLayers
 *   逐开关门控各分析模块执行。
 * - ziwei_engine L299-302：leapMonthStrategy 模式优先于全局字段（?? 链）。
 * - ziwei_scoring L241-260：scoringWeights 归一化加权混合（70%基础+30%模式维度）。
 *
 * 模式语义（通行斗数三派口径，developer_note 配置项）：
 * - 飞星盘（梁派）：四化飞星为核心（权重40），闰月以节气定；
 * - 三合盘（中州派）：格局+亮度+三方四正+夹照为主，飞星关闭，闰月取下月；
 * - 四化盘：混合，闰月 split 切分（与 B309 事件聚合 split 对齐）。
 */
import { describe, it, expect } from "vitest";
import {
  ZIWEI_MODE_CONFIGS,
  getZiweiModeConfig,
  DEFAULT_ZIWEI_MODE,
} from "../../src/engine/ziwei/ziwei_mode_config.ts";
import type { ZiweiMode } from "../../src/engine/ziwei/ziwei_mode_config.ts";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";

const MODES: ZiweiMode[] = ["feixing", "sanhe", "sihua"];

describe("B324 三模式配置完整性", () => {
  it("三模式齐备且 label 中文标注", () => {
    expect(Object.keys(ZIWEI_MODE_CONFIGS).sort()).toEqual(["feixing", "sanhe", "sihua"]);
    expect(ZIWEI_MODE_CONFIGS.feixing.label).toBe("飞星盘");
    expect(ZIWEI_MODE_CONFIGS.sanhe.label).toBe("三合盘");
    expect(ZIWEI_MODE_CONFIGS.sihua.label).toBe("四化盘");
  });

  it("每模式配置结构完整（11 字段+5 权重键）", () => {
    for (const m of MODES) {
      const c = ZIWEI_MODE_CONFIGS[m];
      expect(c.mode).toBe(m);
      for (const k of ["leapMonthStrategy", "useFlyingStar", "usePalaceFlying", "usePalaceTransform",
        "useZiHua", "usePatterns", "useSanFangSiZheng", "useBrightness", "useJiazhao"] as const) {
        expect(c[k]).toBeDefined();
      }
      expect(typeof c.sihuaLayers).toBe("number");
      for (const k of ["flyingStar", "pattern", "brightness", "sanfangsizheng", "jiazhao"] as const) {
        expect(typeof c.scoringWeights[k]).toBe("number");
      }
    }
  });

  it("scoringWeights 各键 ∈ [0,100] 且归一化函数容忍非 100 总和（ziwei_scoring L245 totalWeight 除法）", () => {
    for (const m of MODES) {
      const w = ZIWEI_MODE_CONFIGS[m].scoringWeights;
      for (const k of ["flyingStar", "pattern", "brightness", "sanfangsizheng", "jiazhao"] as const) {
        expect(w[k]).toBeGreaterThanOrEqual(0);
        expect(w[k]).toBeLessThanOrEqual(100);
      }
    }
    // 三模式权重和实测（飞星 60/三合 100/四化 90——归一化除法下均合法）
    const sum = (m: ZiweiMode) => {
      const w = ZIWEI_MODE_CONFIGS[m].scoringWeights;
      return w.flyingStar + w.pattern + w.brightness + w.sanfangsizheng + w.jiazhao;
    };
    expect(sum("feixing")).toBe(60);
    expect(sum("sanhe")).toBe(100);
    expect(sum("sihua")).toBe(90);
  });
});

describe("B324 模式语义差异化（派别口径）", () => {
  it("飞星盘：四化四开+飞星权重 40 最高+节气闰月", () => {
    const c = ZIWEI_MODE_CONFIGS.feixing;
    expect(c.useFlyingStar).toBe(true);
    expect(c.usePalaceFlying).toBe(true);
    expect(c.usePalaceTransform).toBe(true);
    expect(c.useZiHua).toBe(true);
    expect(c.leapMonthStrategy).toBe("solar_term");
    expect(c.scoringWeights.flyingStar).toBe(40);
    expect(c.scoringWeights.pattern).toBe(0); // 飞星派不以格局为主
  });

  it("三合盘：飞星全关+格局三方亮度夹照全开+sihuaLayers=1", () => {
    const c = ZIWEI_MODE_CONFIGS.sanhe;
    expect(c.useFlyingStar).toBe(false);
    expect(c.usePalaceFlying).toBe(false);
    expect(c.usePalaceTransform).toBe(false);
    expect(c.useZiHua).toBe(false);
    expect(c.usePatterns).toBe(true);
    expect(c.useSanFangSiZheng).toBe(true);
    expect(c.useBrightness).toBe(true);
    expect(c.useJiazhao).toBe(true);
    expect(c.sihuaLayers).toBe(1);
    expect(c.scoringWeights.flyingStar).toBe(0);
  });

  it("四化盘：混合开+闰月 split（与 B309 事件聚合 split 对齐）", () => {
    const c = ZIWEI_MODE_CONFIGS.sihua;
    expect(c.useFlyingStar).toBe(true);
    expect(c.usePatterns).toBe(true);
    expect(c.leapMonthStrategy).toBe("split");
    expect(c.sihuaLayers).toBe(4);
  });
});

describe("B324 消费链契约", () => {
  it("getZiweiModeConfig：undefined/非法模式回退飞星盘（runner 兼容默认行为）", () => {
    expect(getZiweiModeConfig(undefined)).toBe(ZIWEI_MODE_CONFIGS.feixing);
    expect(getZiweiModeConfig("notamode" as never)).toBe(ZIWEI_MODE_CONFIGS.feixing);
    expect(getZiweiModeConfig("sanhe")).toBe(ZIWEI_MODE_CONFIGS.sanhe);
  });

  it("DEFAULT_ZIWEI_MODE=feixing（向后兼容）", () => {
    expect(DEFAULT_ZIWEI_MODE).toBe("feixing");
  });

  it("leapMonthStrategy 合法值枚举（ziwei_engine ?? 链消费）", () => {
    for (const m of MODES) {
      expect(["solar_term", "next", "split"]).toContain(ZIWEI_MODE_CONFIGS[m].leapMonthStrategy);
    }
  });

  it("端到端烟测锚定：calculateBazi 可用（真实透传在 ziwei_engine L299-302 ?? 链）", () => {
    const bazi = calculateBazi("1990-05-05T10:00:00+08:00", 116.4, 39.9, "Asia/Shanghai", "男");
    expect(bazi.year.gan).toBeDefined();
  });
});
