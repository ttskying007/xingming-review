/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { describe, it, expect } from "vitest";
import { buildCacheKey, stableStringify } from "../../server/calculate_cache";

const baseParams = {
  birthDateTime: "1990-05-20T08:30:00+08:00",
  gender: "男",
  longitude: 120.1,
  latitude: 30.2,  timeZone: "Asia/Shanghai",
  maritalStatus: "未婚",
  config: {
    sourceEdition: "XMSY_V1_GUJI",
    siyuAlgorithm: "GEOCENTRIC_CORRECTED",
    mansionSystem: "CLASSICAL_LIMIT",
    dayNightPrecision: true,
  },
};

describe("calculate_cache.buildCacheKey 指纹完备性", () => {
  it("不同 longitude → 不同 key", () => {
    const a = buildCacheKey("full", { ...baseParams, longitude: 120.1 });
    const b = buildCacheKey("full", { ...baseParams, longitude: 121.4 });    expect(a).not.toBe(b);
  });

  it("不同 latitude → 不同 key", () => {
    const a = buildCacheKey("full", { ...baseParams, latitude: 30.2 });
    const b = buildCacheKey("full", { ...baseParams, latitude: 31.8 });
    expect(a).not.toBe(b);
  });

  it("不同 timeZone → 不同 key", () => {
    const a = buildCacheKey("full", { ...baseParams, timeZone: "Asia/Shanghai" });
    const b = buildCacheKey("full", { ...baseParams, timeZone: "Asia/Tokyo" });
    expect(a).not.toBe(b);
  });  it("不同 gender → 不同 key", () => {
    const a = buildCacheKey("full", { ...baseParams, gender: "男" });
    const b = buildCacheKey("full", { ...baseParams, gender: "女" });
    expect(a).not.toBe(b);
  });

  it("不同 maritalStatus → 不同 key", () => {
    const a = buildCacheKey("full", { ...baseParams, maritalStatus: "未婚" });
    const b = buildCacheKey("full", { ...baseParams, maritalStatus: "已婚" });
    expect(a).not.toBe(b);
  });

  it("不同 config（dayNightPrecision 相反）→ 不同 key", () => {
    const a = buildCacheKey("full", baseParams);
    const b = buildCacheKey("full", { ...baseParams, config: { ...baseParams.config, dayNightPrecision: false } });
    expect(a).not.toBe(b);
  });  it("不同 knownEvents → 不同 key", () => {
    const a = buildCacheKey("full", { ...baseParams, knownEvents: undefined });
    const b = buildCacheKey("full", { ...baseParams, knownEvents: [{ year: 2000, event: "大学毕业" }] });
    expect(a).not.toBe(b);
  });
  it("不同 reality → 不同 key", () => {
    const a = buildCacheKey("full", { ...baseParams, reality: { kidsCount: 1 } });
    const b = buildCacheKey("full", { ...baseParams, reality: { kidsCount: 2 } });
    expect(a).not.toBe(b);
  });

  it("不同 extraBirthData（fatherAge 不同）→ 不同 key", () => {
    const a = buildCacheKey("full", { ...baseParams, extraBirthData: { fatherAge: 30 } });
    const b = buildCacheKey("full", { ...baseParams, extraBirthData: { fatherAge: 35 } });
    expect(a).not.toBe(b);
  });  it("相同参数（config 键序打乱）→ 相同 key", () => {
    const shuffled = buildCacheKey("full", {
      ...baseParams,
      config: {
        dayNightPrecision: true,
        mansionSystem: "CLASSICAL_LIMIT",
        sourceEdition: "XMSY_V1_GUJI",
        siyuAlgorithm: "GEOCENTRIC_CORRECTED",
      },
    });
    expect(buildCacheKey("full", baseParams)).toBe(shuffled);
  });

  it("prefix 区分：full 与 bazi 相同参数不共享 key", () => {
    expect(buildCacheKey("full", baseParams)).not.toBe(buildCacheKey("bazi", baseParams));
  });  it("确定性：相同参数两次调用 → 相同 key", () => {
    expect(buildCacheKey("full", baseParams)).toBe(buildCacheKey("full", baseParams));
  });

  it("undefined extras 与缺省不传 → 相同 key", () => {
    const withUndefined = buildCacheKey("full", {
      ...baseParams, reality: undefined, knownEvents: undefined, extraBirthData: undefined,
    });
    expect(withUndefined).toBe(buildCacheKey("full", baseParams));
  });

  it("config 含额外字段 vs 不含 → 不同 key", () => {
    const a = buildCacheKey("full", baseParams);
    const b = buildCacheKey("full", { ...baseParams, config: { ...baseParams.config, useTrueSolarTime: true } });
    expect(a).not.toBe(b);
  });});

describe("calculate_cache.stableStringify", () => {
  it("undefined → 空串", () => {
    expect(stableStringify(undefined)).toBe("");
  });

  it("对象按键排序序列化", () => {
    expect(stableStringify({ b: 1, a: 2 })).toBe(stableStringify({ a: 2, b: 1 }));
    expect(stableStringify({ a: 2, b: 1 })).toBe('{"a":2,"b":1}');
  });

  it("数组保持顺序", () => {
    expect(stableStringify([1, "a", null])).toBe('[1,"a",null]');
  });

  it("嵌套对象递归稳定", () => {
    const x = { z: { n: 2, m: 1 }, a: [{ c: 3, b: 2 }] };
    const y = { a: [{ b: 2, c: 3 }], z: { m: 1, n: 2 } };
    expect(stableStringify(x)).toBe(stableStringify(y));
  });
  it("[undefined] 与 [] 指纹相同（已知限制，非语义正确）", () => {
    // 当前实现下 stableStringify([undefined]) === "[]"，与 stableStringify([]) 同指纹；
    // 与 JSON.stringify 语义不同（JSON.stringify([undefined]) === "[null]"）。
    // HTTP JSON 路径（req.body 经 JSON.parse）不会产生嵌套 undefined，无现实碰撞，锁住当前行为即可。
    expect(stableStringify([undefined])).toBe(stableStringify([]));
  });
});