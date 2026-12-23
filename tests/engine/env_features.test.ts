/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * R2a 外环境标注引擎测试：煞气几何检测 / 特征→token 合并 / 四象砂 / Store CRUD。
 */

import { describe, it, expect, beforeEach } from "vitest";
import {
  detectSha, bearingDeg, angleDiff, dirLabel, bowSideOf, haversineMeters,
  type EnvFeature,
} from "../../src/engine/fengshui/sha_detection.ts";
import {
  expandEnvFeatures, fourSymbolsFromMountains,
} from "../../src/engine/fengshui/env_feature_merge.ts";
import { useEnvFeatureStore } from "../../src/stores/envFeatureStore.ts";

const TARGET: [number, number] = [30.0, 120.0];

function tgt(): EnvFeature {
  return { id: "t", type: "target", points: [TARGET], enabled: true };
}

// ── 小多边形山体（围绕给定中心） ──
function mountainAt(id: string, center: [number, number]): EnvFeature {
  const [la, ln] = center;
  return {
    id, type: "mountain", enabled: true,
    points: [[la + 0.0002, ln], [la, ln + 0.0002], [la - 0.0002, ln], [la, ln - 0.0002]],
  };
}

describe("R2a 几何工具", () => {
  it("bearingDeg 正东≈90 正南≈180 正西≈270", () => {
    expect(Math.round(bearingDeg([30, 120], [30, 120.01]))).toBe(90);
    expect(Math.round(bearingDeg([30, 120], [29.99, 120]))).toBe(180);
    expect(Math.round(bearingDeg([30, 120], [30, 119.99]))).toBe(270);
  });
  it("angleDiff 取最小夹角", () => {
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(10, 350)).toBe(20);
    expect(angleDiff(0, 180)).toBe(180);
  });
  it("dirLabel 八方映射", () => {
    expect(dirLabel(0)).toBe("北");
    expect(dirLabel(90)).toBe("东");
    expect(dirLabel(180)).toBe("南");
    expect(dirLabel(270)).toBe("西");
  });
  it("bowSideOf 区分凸(反弓)/凹(环抱)/直线", () => {
    // 弓向目标凸出（反弓）
    const convex: [number, number][] = [[30.001, 119.999], [30.0005, 120.0], [30.001, 120.001]];
    expect(bowSideOf(TARGET, convex)).toBe("convex");
    // 弓背离目标（环抱）
    const concave: [number, number][] = [[30.001, 119.999], [30.0015, 120.0], [30.001, 120.001]];
    expect(bowSideOf(TARGET, concave)).toBe("concave");
    // 近乎直线
    const straight: [number, number][] = [[30.001, 119.999], [30.001, 120.0], [30.001, 120.001]];
    expect(bowSideOf(TARGET, straight)).toBe("straight");
  });
});

describe("R2a 煞气检测 detectSha", () => {
  it("尖角煞：尖角朝向目标且在有效距离内", () => {
    const sharp: EnvFeature = { id: "s", type: "sharp_sha", enabled: true, points: [[30.0, 120.001]], direction: 270 };
    const sha = detectSha([tgt(), sharp]);
    expect(sha.length).toBe(1);
    expect(sha[0].type).toBe("sharp_corner");
    expect(sha[0].directionLabel).toBe("东");
    expect(sha[0].strength).toBeGreaterThan(0);
  });

  it("尖角背对目标不判煞", () => {
    const sharp: EnvFeature = { id: "s", type: "sharp_sha", enabled: true, points: [[30.0, 120.001]], direction: 90 };
    expect(detectSha([tgt(), sharp]).length).toBe(0);
  });

  it("高楼压迫：楼高/距离 超阈", () => {
    const b: EnvFeature = { id: "b", type: "building", enabled: true, points: [[30.0, 120.0005]], height: 40 };
    const sha = detectSha([tgt(), b]);
    expect(sha.length).toBe(1);
    expect(sha[0].type).toBe("building_pressure");
  });

  it("矮楼远距不压迫", () => {
    const b: EnvFeature = { id: "b", type: "building", enabled: true, points: [[30.0, 120.003]], height: 10 };
    expect(detectSha([tgt(), b]).length).toBe(0);
  });

  it("道路直冲：末段朝向目标", () => {
    const road: EnvFeature = {
      id: "r", type: "road", enabled: true,
      points: [[30.002, 120.0], [30.001, 120.0], [30.0005, 120.0]],
    };
    const sha = detectSha([tgt(), road]);
    expect(sha.some(s => s.type === "road_rush")).toBe(true);
  });

  it("水路反弓：目标在弓背凸侧", () => {
    const water: EnvFeature = {
      id: "w", type: "water", enabled: true,
      points: [[30.001, 119.999], [30.0005, 120.0], [30.001, 120.001]],
    };
    const sha = detectSha([tgt(), water]);
    expect(sha.some(s => s.type === "reverse_bow_water")).toBe(true);
  });

  it("enabled=false 的特征被忽略", () => {
    const sharp: EnvFeature = { id: "s", type: "sharp_sha", enabled: false, points: [[30.0, 120.001]], direction: 270 };
    expect(detectSha([tgt(), sharp]).length).toBe(0);
  });

  it("无目标点返回空", () => {
    const sharp: EnvFeature = { id: "s", type: "sharp_sha", enabled: true, points: [[30.0, 120.001]], direction: 270 };
    expect(detectSha([sharp]).length).toBe(0);
  });
});

describe("R2a 四象砂 fourSymbolsFromMountains", () => {
  it("四方山体+朝南 → 四象完备（东青龙/西白虎/南朱雀/北玄武）", () => {
    const ms = [
      mountainAt("n", [30.002, 120.0]),
      mountainAt("s", [29.998, 120.0]),
      mountainAt("e", [30.0, 120.002]),
      mountainAt("w", [30.0, 119.998]),
    ];
    const fs = fourSymbolsFromMountains(TARGET, ms, 180);
    expect(fs.complete).toBe(true);
    expect(fs.qinglong).toBe(true);
    expect(fs.baihu).toBe(true);
    expect(fs.zhuque).toBe(true);
    expect(fs.xuanwu).toBe(true);
  });

  it("仅后方山体 → 玄武靠山成立，非完备", () => {
    const fs = fourSymbolsFromMountains(TARGET, [mountainAt("n", [30.002, 120.0])], 180);
    expect(fs.xuanwu).toBe(true);
    expect(fs.complete).toBe(false);
  });
});

describe("R2a expandEnvFeatures 合并 token", () => {
  it("尖角煞产出 sharp_corner_sha token + sha 明细", () => {
    const sharp: EnvFeature = { id: "s", type: "sharp_sha", enabled: true, points: [[30.0, 120.001]], direction: 270 };
    const ctx = expandEnvFeatures([tgt(), sharp]);
    expect(ctx.tokens).toContain("sharp_corner_sha");
    expect(ctx.tokens).toContain("manual_target_set");
    expect(ctx.sha.length).toBe(1);
  });

  it("四方山体产出 four_symbols_complete + house_back_mountain", () => {
    const ms = [
      mountainAt("n", [30.002, 120.0]), mountainAt("s", [29.998, 120.0]),
      mountainAt("e", [30.0, 120.002]), mountainAt("w", [30.0, 119.998]),
    ];
    const ctx = expandEnvFeatures([tgt(), ...ms], { facing: 180 });
    expect(ctx.tokens).toContain("four_symbols_complete");
    expect(ctx.tokens).toContain("house_back_mountain");
    expect(ctx.fourSymbols?.complete).toBe(true);
  });

  it("空特征集返回空上下文", () => {
    const ctx = expandEnvFeatures([]);
    expect(ctx.tokens.length).toBe(0);
    expect(ctx.sha.length).toBe(0);
    expect(ctx.fourSymbols).toBeNull();
  });
});

describe("R2a envFeatureStore CRUD", () => {
  beforeEach(() => {
    useEnvFeatureStore.getState().clearAll();
  });

  it("addFeature 返回 id 并入库", () => {
    const id = useEnvFeatureStore.getState().addFeature({ type: "mountain", points: [[30, 120]] });
    expect(id).toBeTruthy();
    expect(useEnvFeatureStore.getState().features.length).toBe(1);
    expect(useEnvFeatureStore.getState().features[0].enabled).toBe(true);
  });

  it("target 唯一：二次新增替换旧 target", () => {
    const s = useEnvFeatureStore.getState();
    s.addFeature({ type: "target", points: [[30, 120]] });
    s.addFeature({ type: "target", points: [[31, 121]] });
    const targets = useEnvFeatureStore.getState().features.filter(f => f.type === "target");
    expect(targets.length).toBe(1);
    expect(targets[0].points[0]).toEqual([31, 121]);
  });

  it("updateFeature / removeFeature / undoLast", () => {
    const s = useEnvFeatureStore.getState();
    const id = s.addFeature({ type: "building", points: [[30, 120]], height: 20 });
    s.updateFeature(id, { height: 50 });
    expect(useEnvFeatureStore.getState().features[0].height).toBe(50);
    s.addFeature({ type: "road", points: [[30, 120], [30.001, 120]] });
    useEnvFeatureStore.getState().undoLast();
    expect(useEnvFeatureStore.getState().features.length).toBe(1);
    useEnvFeatureStore.getState().removeFeature(id);
    expect(useEnvFeatureStore.getState().features.length).toBe(0);
  });

  it("exportJSON / importJSON 往返合并", () => {
    const s = useEnvFeatureStore.getState();
    s.addFeature({ type: "water", points: [[30, 120], [30.001, 120]] });
    const json = useEnvFeatureStore.getState().exportJSON();
    useEnvFeatureStore.getState().clearAll();
    expect(useEnvFeatureStore.getState().features.length).toBe(0);
    const ok = useEnvFeatureStore.getState().importJSON(json);
    expect(ok).toBe(true);
    expect(useEnvFeatureStore.getState().features.length).toBe(1);
    expect(useEnvFeatureStore.getState().importJSON("not-json")).toBe(false);
  });
});

// 距离工具 sanity（防止投影公式回归）
describe("R2a haversineMeters sanity", () => {
  it("0.001° 纬度 ≈ 111m", () => {
    const d = haversineMeters([30, 120], [30.001, 120]);
    expect(d).toBeGreaterThan(100);
    expect(d).toBeLessThan(120);
  });
});
