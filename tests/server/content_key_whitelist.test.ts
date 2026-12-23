/**
 * B423 — content 文案 key 白名单回归测试
 *
 * 背景：前台 ui_texts / moduleLabels 覆盖层（services/ui_texts.ts、services/module_labels.ts）
 * 使用驼峰/下划线 key，而服务端 PUT /api/admin/content（putContent）与
 * GET /api/content/:key 白名单原为 ^[a-z0-9-]{1,32}$ → 两 key 永远被拒：
 *   - GET 侧 404（生产日志 20260819-20260909 累计 279× moduleLabels + 85× ui_texts）
 *   - PUT 侧 400（ModulesTab G41 模块文案保存从未成功）
 * 修复：白名单放宽 ^[A-Za-z0-9_-]{1,64}$（server.ts GET + admin.ts putContent +
 * SettingsTab 前端输入清洗同步）。
 */
import { describe, expect, it } from "vitest";
import { putContent } from "../../server/routes/admin";
import type { AppConfig } from "../../src/engine/types";

const cfg = { content: { announcement: "旧公告" } } as unknown as AppConfig;

describe("B423 content key 白名单放宽", () => {
  it("ui_texts（下划线）与 moduleLabels（驼峰）现在可写入", () => {
    const a = putContent(cfg, "ui_texts", '{"ok":"v"}');
    expect(a.ok).toBe(true);
    expect((a.data?.content as Record<string, string>)["ui_texts"]).toBe('{"ok":"v"}');
    const b = putContent(cfg, "moduleLabels", "bazi=八字");
    expect(b.ok).toBe(true);
    expect((b.data?.content as Record<string, string>)["moduleLabels"]).toBe("bazi=八字");
  });

  it("原白名单合法 key（小写/数字/连字符）保持兼容", () => {
    const r = putContent(cfg, "announcement", "新公告");
    expect(r.ok).toBe(true);
    const r2 = putContent(cfg, "announcement-title", "标题");
    expect(r2.ok).toBe(true);
  });

  it("空串删除语义保持", () => {
    const r = putContent(cfg, "ui_texts", "");
    expect(r.ok).toBe(true);
    expect((r.data?.content as Record<string, string>)["ui_texts"]).toBeUndefined();
  });

  it("非法 key 仍拒绝（点号/斜杠/超长）", () => {
    expect(putContent(cfg, "a/b", "v").ok).toBe(false);
    expect(putContent(cfg, "a.b", "v").ok).toBe(false);
    expect(putContent(cfg, "x".repeat(65), "v").ok).toBe(false);
    expect(putContent(cfg, "", "v").ok).toBe(false);
  });

  it("超长 value 仍拒绝（≤50000）", () => {
    expect(putContent(cfg, "ui_texts", "x".repeat(50001)).ok).toBe(false);
  });
});
