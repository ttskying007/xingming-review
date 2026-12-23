/**
 * B3197 锁：scan_block 新增扫描指纹（10-18 日志窗实测）——8.235.78.39 扫描器
 *   （proc/self/environ 路径穿越 / fileView / console/api_server / fs/read / graphql）
 *   + 本机 127.0.0.1 /api/mcp 探测。全部不可能为业务路由，早拒 404。
 */
import { describe, expect, it } from "vitest";

const SCAN_PATH_RE =
  /\.env(\b|\/|$)|postman|\/targets(\b|\/|$)|\.git\/|wp-admin|wp-login|\.aws\/|phpinfo|\.git-credentials|\.svn(\b|\/|$)|appsettings\.json|\/api\/package\.json|phpunit|proc\/self\/environ|fileView|console\/api_server|fs\/read|graphql|\/api\/mcp|jobs_u|get_log_file|\/api\/(v\d+\/)?config\.json|\/api\/settings|\/(v\d+|system)\/version|secrets|\/api\/json|\/api\/v\d+\/health|ci\/variables|\/api\/rsc/i;

describe("B3197 scan_block 新指纹", () => {
  it("新指纹全部命中", () => {
    const blocked = [
      "/api/w/admins/jobs_u/get_log_file/../../../../proc/self/environ",
      "/api/w/default/jobs_u/get_log_file/../../../../proc/self/environ",
      "/api/system/fileView",
      "/api/console/api_server",
      "/api/fs/read",
      "/api/graphql",
      "/api/mcp",
      // B3257 新增（10-18 窗实测复发）：nuclei 型 /api/config.json 配置嗅探（含 v1/v2 变体）
      "/api/config.json",
      "/api/v1/config.json",
      "/api/v2/config.json",
      // B3257 续（同窗活跃枚举）：settings/secrets/version/json/v1 health/ci/rsc
      "/api/settings",
      "/api/v1/secrets",
      "/api/v1/version",
      "/api/system/version",
      "/api/json",
      "/api/v1/health",
      "/api/v4/ci/variables",
      "/api/rsc",
    ];
    for (const p of blocked) expect(SCAN_PATH_RE.test(p)).toBe(true);
  });

  it("业务路由零误伤", () => {
    const allowed = [
      "/api/fengshui/yin",
      "/api/dem/elevation",
      "/api/tiles/12/345/678.png",
      "/api/analyze",
      "/api/license/redeem",
      "/api/auth/login",
      "/api/telemetry",
      "/api/geo/search",
    ];
    for (const p of allowed) expect(SCAN_PATH_RE.test(p)).toBe(false);
  });
});
