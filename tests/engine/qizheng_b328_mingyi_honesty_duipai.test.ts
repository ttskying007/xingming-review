/**
 * 明译天文书来源诚实化对拍测试（B328 引用红线审计）
 *
 * ★B328 勘误实锤：qizheng_shi_master.ts（B119 分事取主星）与
 * qizheng_xingge.ts（B112 七曜性格）引《明译天文书》（d5168.com 转录），
 * 本地语料库（docs/gj/txt/）全域未收录该书全文，无法本地校勘。
 * 按红线（d5168.com 等网络转录不可作锚）两模块降级 developer_note
 * 通行口径，头注诚实化标注（引文保留为外部转录参考，非语料锚）。
 *
 * 语料侧「太阳为主」命中出自《星命总括》/《星学大成》七政论
 * （日生推太阳、夜生推太阴体系），与明译分事表非同一体系，不可换锚。
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const CORPUS_DIR = path.resolve(process.cwd(), "docs/gj/txt");
const corpusAll = readdirSync(CORPUS_DIR)
  .filter((f) => f.endsWith(".txt"))
  .map((f) => readFileSync(path.join(CORPUS_DIR, f), "utf-8"))
  .join("\n");

describe("B328 红线：明译天文书引文不可声称语料实锚", () => {
  it("关键引文在本地语料库零命中（书未收录）", () => {
    expect(corpusAll).not.toContain("看命宫主星，并太阴在何宫分");
    expect(corpusAll).not.toContain("说七曜性格");
    expect(corpusAll).not.toContain("性热且燥，能热所照之物");
    expect(corpusAll).not.toContain("明译天文书");
  });

  it("语料「太阳为主」命中属星命总括/星学大成体系（非明译分事表）", () => {
    const zongkuo = readFileSync(path.join(CORPUS_DIR, "xingming_zongkuo.txt"), "utf-8");
    expect(zongkuo).toContain("乃太阳为主也");
    // 但该体系无「求官则以太阳为主」的分事语境
    expect(zongkuo).not.toContain("如求官，则以太阳为主");
  });
});

describe("B328 源码诚实化标注锁定", () => {
  const read = (p: string) => readFileSync(path.resolve(process.cwd(), p), "utf-8");

  it("qizheng_shi_master.ts 头注含 B328 勘误与 developer_note 定性", () => {
    const src = read("src/engine/qizheng/qizheng_shi_master.ts");
    expect(src).toContain("★B328 勘误");
    expect(src).toContain("不可作本地校勘锚");
    expect(src).toContain("developer_note");
  });

  it("qizheng_xingge.ts 头注含 B328 勘误与 developer_note 定性", () => {
    const src = read("src/engine/qizheng/qizheng_xingge.ts");
    expect(src).toContain("★B328 勘误");
    expect(src).toContain("不可作本地校勘锚");
    expect(src).toContain("developer_note");
  });

  it("classic_link 消费注释已加 B328 定性标注", () => {
    const src = read("src/engine/qizheng/qizheng_classic_link.ts");
    expect(src).toContain("B328 定性外部转录口径非语料锚");
    expect(src).toContain("B328 定性 developer_note 通行口径非语料锚");
  });

  it("src/engine 全域 d5168 出现处均为勘误记录/旧源备注/校对登记（非活引用）", () => {
    const engineDir = path.resolve(process.cwd(), "src/engine");
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, f.name);
        if (f.isDirectory()) walk(full);
        else if (f.name.endsWith(".ts")) files.push(full);
      }
    };
    walk(engineDir);
    let hitCount = 0;
    for (const f of files) {
      const src = readFileSync(f, "utf-8");
      const lines = src.split("\n");
      for (let i = 0; i < lines.length; i++) {
        if (!lines[i].includes("d5168")) continue;
        hitCount++;
        // 允许上下文：勘误记录 / 旧源备注 / 校对登记 / B328 自身勘误叙述
        const ctx = lines.slice(Math.max(0, i - 3), i + 4).join("\n");
        expect(
          /勘误|旧源备注|校对登记|B328|旧标注|出处换锚|转录出处/.test(ctx),
          `${path.relative(process.cwd(), f)}:${i + 1} d5168 出现处应为勘误记录上下文`,
        ).toBe(true);
      }
    }
    expect(hitCount).toBeGreaterThan(0);
  });
});

describe("B328 机制行为保持（诚实化不改变运行时行为）", () => {
  it("以事取主星表与三合六合判定不变", async () => {
    const mod = await import("../../src/engine/qizheng/qizheng_shi_master.ts");
    expect(mod.SHI_MASTER_STAR["官"]).toBe("太阳");
    expect(mod.shiSuccessByAspect("官", 0, 4).success).toBe(true);
    expect(mod.shiSuccessByAspect("官", 0, 2).success).toBe(false);
  });

  it("七曜性格表结构不变", async () => {
    const mod = await import("../../src/engine/qizheng/qizheng_xingge.ts");
    expect(Object.keys(mod.QIYAO_XINGGE)).toHaveLength(7);
    expect(mod.mingduXingge("太阳")).toContain("性热且燥");
  });
});
