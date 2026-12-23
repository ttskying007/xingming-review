/**
 * B1672 moduleLabels config 兜底数据落地锁（⑥数据完整性）
 *
 * 背景：G41 前端覆盖通道依赖 GET /api/content/moduleLabels，但 config.json content 区
 * 从未写入该键——9 日实录 404×155（B1574 路由实装后仍 404「content not set」），
 * 前端每次页面加载 404 回退。B1672 将 ModuleGate 内置 MODULE_LABELS 9 键落盘 config，
 * 接口 200；admin 后台仍可覆盖（content.moduleLabels 单一事实源）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("B1672 moduleLabels config 种子锁", () => {
  it("config.json content.moduleLabels 已配置且 9 键齐全", () => {
    const cfg = JSON.parse(readFileSync(resolve(__dirname, "../../server/data/config.json"), "utf-8"));
    const raw = cfg?.content?.moduleLabels;
    expect(typeof raw).toBe("string");
    const map = JSON.parse(raw);
    for (const k of ["fengshui","mingli","bazi","ziwei","qizheng","shenshu","fs_yang","fs_yin","fs_tools"]) {
      expect(map[k], `缺 ${k}`).toBeTruthy();
    }
  });
  it("服务端路由白名单含 moduleLabels（防漂移）", async () => {
    const mod = await import("../../server/routes/content.ts");
    expect(mod.PUBLIC_CONTENT_KEYS).toContain("moduleLabels");
  });
});
