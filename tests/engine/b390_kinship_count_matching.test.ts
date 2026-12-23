/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B390 time_rectification 六亲数量匹配收窄对拍
 *
 * 背景（B388 定盘链审计顺延项）：checkKinship 的兄弟姐妹数/子女数此前仅判
 * 「有无条文」（matched=有条文 60/无条文 40），期望数值从不参与比对——宽松空转。
 *
 * 语料基础（developer 操作化，非新命理规则）：
 * - 铁板 tieban_clauses_full：id1069「一父一母，兄弟二人。」id216「兄弟三人」
 *   id1545「兄弟二人」；sibling 域 24 属相条（50121-50144，无数量语义）
 * - 邵子 shaozi_clauses_full：id17「兄弟三人身居二」id13「子三本」id65「煢獨無兄弟」
 *
 * 收窄口径：
 * - extractKinshipCount：显式「X人/X本」+「無兄弟/無子」零值，不猜隐含数
 * - matchKinshipCount：完全一致80 / ±1容差60（条文轮位选取非逐字锁定的
 *   匹配宽容参数，头注诚实化）/ 超容差20 / 无数量条文40
 */
import { describe, expect, it } from "vitest";
import { extractKinshipCount, matchKinshipCount } from "../../src/engine/ai_verification/time_rectification.ts";

describe("B390 六亲数量提取（语料实录条文案）", () => {
  it("兄弟数量：铁板语料样式", () => {
    expect(extractKinshipCount("一父一母，兄弟二人。", "sibling")).toBe(2);
    expect(extractKinshipCount("兄弟三人，同父不同母。", "sibling")).toBe(2 + 1);
    expect(extractKinshipCount("兄弟二人，秦楚干戈。", "sibling")).toBe(2);
    // 简体变体
    expect(extractKinshipCount("兄弟三人，数有一贵。", "sibling")).toBe(3);
    // 「手足」同义
    expect(extractKinshipCount("手足二人", "sibling")).toBe(2);
  });

  it("零值：煢獨無兄弟（邵子 id65）", () => {
    expect(extractKinshipCount("知君煢獨無兄弟 全賴躬親整戶庭", "sibling")).toBe(0);
    expect(extractKinshipCount("知君茕独无兄弟", "sibling")).toBe(0);
  });

  it("无数量语义返回 null（属相条文类）", () => {
    // 铁板 50121「兄弟屬鼠多機智」——属相条文无数值
    expect(extractKinshipCount("兄弟屬鼠多機智，各有所長互相扶。", "sibling")).toBeNull();
    expect(extractKinshipCount("兄弟和睦", "sibling")).toBeNull();
    // 未知关系词不猜
    expect(extractKinshipCount("妻贤子孝", "sibling")).toBeNull();
  });

  it("子女数量：邵子「子三本」样式", () => {
    expect(extractKinshipCount("夫主金水子三本 姐妹三人你居中", "children")).toBe(3);
    expect(extractKinshipCount("子二位", "children")).toBe(2);
    expect(extractKinshipCount("兒三个人", "children")).toBe(3);
    // 「无子」零值（不误匹配「子女」的「女」/「午」等）
    expect(extractKinshipCount("命中無子", "children")).toBe(0);
    expect(extractKinshipCount("命中无子息", "children")).toBe(0);
    // 「子女」作整体词不算数量
    expect(extractKinshipCount("子女宮吉", "children")).toBeNull();
  });

  it("数量匹配打分矩阵", () => {
    // 完全一致 → 80 matched
    const r0 = matchKinshipCount(3, [3, 5]);
    expect(r0.score).toBe(80);
    expect(r0.matched).toBe(true);
    // ±1 容差 → 60 matched
    const r1 = matchKinshipCount(3, [4]);
    expect(r1.score).toBe(60);
    expect(r1.matched).toBe(true);
    // 超容差 → 20 not matched
    const r2 = matchKinshipCount(3, [6]);
    expect(r2.score).toBe(20);
    expect(r2.matched).toBe(false);
    // 无数量条文 → 40 not matched（同旧口径底分）
    const r3 = matchKinshipCount(3, []);
    expect(r3.score).toBe(40);
    expect(r3.matched).toBe(false);
  });

  it("打分方向性：收窄后区分度优于旧宽松口径", () => {
    // 旧口径：任何有条文场景一律 60；新口径在数量不合时压到 20
    expect(matchKinshipCount(1, [5]).score).toBeLessThan(60);
    // 多条文取最接近者（best = min |c-e|）
    const r = matchKinshipCount(2, [5, 3, 4]);
    expect(r.score).toBe(60); // |3-2|=1 → 容差档
  });
});
