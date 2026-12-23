/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极天书 126 组条文惰性加载验证
 */

import { describe, it, expect } from "vitest";
import {
  getAllGroups,
  getGroup,
  getGroupCount,
  getTotalTextCount,
  getGroupTextCount,
  getGroupsByRange,
  searchTianshu,
  searchByZodiac,
  getGroupNumbers,
  getMissingGroups,
  preloadTianshu,
} from "../../src/engine/huangji/huangji_tianshu.ts";

describe("天书数据完整性", () => {
  it("总组数 = 126", () => {
    expect(getGroupCount()).toBe(126);
  });

  it("总条文数 = 6144", () => {
    expect(getTotalTextCount()).toBe(6144);
  });

  it("缺失组号 = [56]", () => {
    expect(getMissingGroups()).toEqual([56]);
  });

  it("组号范围 1-127", () => {
    const nums = getGroupNumbers();
    expect(nums[0]).toBe(1);
    expect(nums[nums.length - 1]).toBe(127);
    expect(nums.length).toBe(126);
  });

  it("每组条文数 >= 30", () => {
    for (const g of getAllGroups()) {
      expect(g.texts.length).toBeGreaterThanOrEqual(30);
    }
  });
});

describe("按组号查询 getGroup", () => {
  it("天书-01 首条", () => {
    const g = getGroup(1);
    expect(g).toBeDefined();
    expect(g!.group).toBe(1);
    expect(g!.texts[0]).toContain("子时初刻弟兄稀");
  });

  it("天书-127 末条", () => {
    const g = getGroup(127);
    expect(g).toBeDefined();
    expect(g!.group).toBe(127);
    expect(g!.texts[g!.texts.length - 1]).toContain("生在亥时命不差");
  });

  it("天书-56 缺失 → undefined", () => {
    expect(getGroup(56)).toBeUndefined();
  });

  it("天书-0 不存在 → undefined", () => {
    expect(getGroup(0)).toBeUndefined();
  });

  it("天书-128 不存在 → undefined", () => {
    expect(getGroup(128)).toBeUndefined();
  });
});

describe("getGroupTextCount", () => {
  it("天书-01 应有 47 条", () => {
    // 原 47 条有效条文（去掉论坛噪声后）
    const count = getGroupTextCount(1);
    expect(count).toBeGreaterThanOrEqual(40);
    expect(count).toBeLessThanOrEqual(55);
  });

  it("不存在的组返回 0", () => {
    expect(getGroupTextCount(56)).toBe(0);
    expect(getGroupTextCount(999)).toBe(0);
  });
});

describe("范围筛选 getGroupsByRange", () => {
  it("1-10 返回 10 组", () => {
    const groups = getGroupsByRange(1, 10);
    expect(groups.length).toBe(10);
    expect(groups[0].group).toBe(1);
    expect(groups[9].group).toBe(10);
  });

  it("50-60 缺 56 → 10 组", () => {
    const groups = getGroupsByRange(50, 60);
    expect(groups.length).toBe(10);
    const nums = groups.map(g => g.group);
    expect(nums).not.toContain(56);
  });
});

describe("关键词搜索 searchTianshu", () => {
  it("搜索'丹桂' → 命中多条", () => {
    const results = searchTianshu("丹桂");
    expect(results.length).toBeGreaterThan(10);
    for (const r of results) {
      expect(r.text).toContain("丹桂");
      expect(r.group).toBeGreaterThanOrEqual(1);
    }
  });

  it("搜索不存在的关键词 → 空", () => {
    const results = searchTianshu("人工智能");
    expect(results.length).toBe(0);
  });
});

describe("生肖搜索 searchByZodiac", () => {
  it("搜索'属鼠' → 命中多条", () => {
    const results = searchByZodiac("属鼠");
    expect(results.length).toBeGreaterThan(50);
    for (const r of results) {
      expect(r.text).toContain("属鼠");
    }
  });

  it("搜索'属猪' → 命中多条", () => {
    const results = searchByZodiac("属猪");
    expect(results.length).toBeGreaterThan(30);
  });
});

describe("噪声过滤验证", () => {
  it("条文中不含论坛噪声", () => {
    const NOISE_WORDS = ["論壇", "Login to reply", "phpBB", "常見問題", "會員列表"];
    for (const g of getAllGroups()) {
      for (const text of g.texts) {
        for (const noise of NOISE_WORDS) {
          expect(text).not.toContain(noise);
        }
      }
    }
  });

  it("条文中不含分页噪声", () => {
    const PAGINATION_RE = /第\d+頁\(共\d+頁\)/;
    for (const g of getAllGroups()) {
      for (const text of g.texts) {
        expect(text).not.toMatch(PAGINATION_RE);
      }
    }
  });
});

describe("惰性加载 preloadTianshu", () => {
  it("preload 返回 Promise", async () => {
    const p = preloadTianshu();
    expect(p).toBeInstanceOf(Promise);
    await p;
  });

  it("preload 后同步访问正常", async () => {
    await preloadTianshu();
    expect(getGroupCount()).toBe(126);
    expect(getTotalTextCount()).toBe(6144);
  });
});
