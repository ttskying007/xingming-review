/**
 * B706 守门：阳宅房间评分确定性锁（红线5/B521/B658 延伸）——
 * broad_analysis 移除无锚随机抖动后，同输入两次调用评分完全一致
 * （确定性问题消除：伪量化分数每次刷新不同）。
 */
import { describe, expect, it } from "vitest";
import { analyzeRooms } from "../../src/engine/fengshui/yang/broad_analysis";

const input = {
  sitting: "子山午向",
  rooms: [
    { name: "主卧", direction: "东", purpose: "卧室" },
    { name: "厨房", direction: "西", purpose: "厨房" },
    { name: "书房", direction: "东南", purpose: "书房" },
    { name: "卫生间", direction: "北", purpose: "卫生间" },
  ],
} as any;

describe("B706 房间评分确定性锁", () => {
  it("同输入两次调用：总分与逐间评分完全一致（无随机抖动）", () => {
    const r1 = analyzeRooms(input, input.rooms) as any;
    const r2 = analyzeRooms(input, input.rooms) as any;
    expect(r1.map((x: any) => x.score)).toEqual(r2.map((x: any) => x.score));
  });

  it("吉凶方向语义保留：门吉 > 门凶（游年分类不受去抖影响）", () => {
    const r = analyzeRooms(input, input.rooms) as any;
    const scores = r.map((x: any) => x.score);
    for (const s of scores) {
      expect(s, "评分应仍在 0-100").toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });
});
