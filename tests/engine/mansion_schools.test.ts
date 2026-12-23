/**
 * 二十八宿宿度门派化测试（B57 收口）
 *
 * 古籍依据：《星学大成·卷二》万民英「约二十八宿度数歌」（c2.pub 电子本
 * 2026-09 核对），用于补全本地《张果星宗·度数所属》OCR 残缺 17 宿。
 * 万氏自注「以上度数特其槩耳」——近似体系，总和非 365.25 属预期。
 */
import { describe, it, expect } from "vitest";
import {
  MANSION_CONFIG, resolveMansionSystem,
} from "../../src/engine/mansion_config";

const NAMES_28 = [
  "角", "亢", "氐", "房", "心", "尾", "箕",
  "斗", "牛", "女", "虚", "危", "室", "壁",
  "奎", "娄", "胃", "昴", "毕", "觜", "参",
  "井", "鬼", "柳", "星", "张", "翼", "轸",
];

function assertWellFormed(name: string, table: MANSION_CONFIG["CLASSICAL_LIMIT"], zeroSpanMansions: string[] = []) {
  expect(table, `${name} 应 28 宿`).toHaveLength(28);
  table.forEach((m, i) => {
    expect(m.name, `${name}[${i}] 宿名`).toBe(NAMES_28[i]);
    // B397：MODERN_ECLIPTIC/CHINESE_EQUATORIAL 重造后觜宿宽 0（觜参失次，
    // J2000 距星赤经/黄经已退入参宿段；元代觜 0.05 古度之延续），其余宿仍须正宽。
    if (zeroSpanMansions.includes(m.name)) {
      expect(m.spanArc, `${name} ${m.name} 失次宽 0`).toBe(0);
    } else {
      expect(m.spanArc, `${name} ${m.name} 跨度正`).toBeGreaterThan(0);
    }
    if (i > 0) {
      expect(m.startArc, `${name} ${m.name} 连续无缝（4dp 舍入容差）`).toBeCloseTo(table[i - 1].startArc + table[i - 1].spanArc, 4);
    }
  });
  expect(table[0].startArc).toBe(0);
}

describe("存量体系完整性（回归）", () => {
  it("CLASSICAL_LIMIT / MODERN_ECLIPTIC / CHINESE_EQUATORIAL 三表 28 宿且连续", () => {
    assertWellFormed("CLASSICAL_LIMIT", MANSION_CONFIG.CLASSICAL_LIMIT);
    assertWellFormed("MODERN_ECLIPTIC", MANSION_CONFIG.MODERN_ECLIPTIC, ["觜"]);
    assertWellFormed("CHINESE_EQUATORIAL", MANSION_CONFIG.CHINESE_EQUATORIAL, ["觜"]);
  });

  it("CLASSICAL_LIMIT 保持黄道 360 体系化（总和 360）", () => {
    const sum = MANSION_CONFIG.CLASSICAL_LIMIT.reduce((s, m) => s + m.spanArc, 0);
    expect(sum).toBe(360);
  });
});

describe("GUOLAO_SONG（星学大成度数歌派）", () => {
  const song = MANSION_CONFIG.GUOLAO_SONG;

  it("28 宿完整且首尾连续", () => {
    assertWellFormed("GUOLAO_SONG", song);
  });

  it("歌诀原文锚点宿值", () => {
    const byName = Object.fromEntries(song.map(m => [m.name, m.spanArc]));
    // 歌诀无歧义宿
    expect(byName["室"]).toBe(18);   // 十八正相室
    expect(byName["壁"]).toBe(8);    // 三五居东壁
    expect(byName["奎"]).toBe(17.5); // 十七半奎阑
    expect(byName["娄"]).toBe(13);
    expect(byName["胃"]).toBe(14.5);
    expect(byName["觜"]).toBe(0.5);  // 半觜
    expect(byName["参"]).toBe(9);
    expect(byName["井"]).toBe(30);   // 三十遇井郎
    expect(byName["鬼"]).toBe(2);    // 一增双是鬼
    expect(byName["斗"]).toBe(24);   // 二十四斗郎
    expect(byName["女"]).toBe(11.5); // 十一半女娘
    expect(byName["轸"]).toBe(18.5); // 轸宿十八半
    expect(byName["亢"]).toBe(9);
    expect(byName["氐"]).toBe(16);
    expect(byName["尾"]).toBe(17);
  });

  it("歧异宿（二八/二七）取积读并带 developer_note 溯源标注", () => {
    const bi = song.find(m => m.name === "毕")!;
    const liu = song.find(m => m.name === "柳")!;
    expect(bi.spanArc).toBe(16);
    expect(liu.spanArc).toBe(14);
    expect(bi.sourceNote).toContain("developer_note");
    expect(liu.sourceNote).toContain("developer_note");
  });

  it("总和非 365.25 而为歌诀原生 359.5（诚实保留余差，不配平）", () => {
    const sum = song.reduce((s, m) => s + m.spanArc, 0);
    expect(sum).toBeCloseTo(359.5, 6);
  });
});

describe("门派选择器", () => {
  it("resolveMansionSystem 缺省返回 CLASSICAL_LIMIT（存量口径不变）", () => {
    expect(resolveMansionSystem()).toBe(MANSION_CONFIG.CLASSICAL_LIMIT);
  });

  it("可切换至 GUOLAO_SONG 而不影响默认消费方", () => {
    const song = resolveMansionSystem("GUOLAO_SONG");
    expect(song).toBe(MANSION_CONFIG.GUOLAO_SONG);
    expect(song.find(m => m.name === "斗")!.spanArc).toBe(24);
  });
});
