/**
 * B1105 扫描路径早拒黑名单（B1091/B1104 P2 落地）
 *
 * 背景：恶意扫描器高频探测 /api/.env、/api/v1/.env、/api/targets、
 * /api/postman 等路径（5 日 ~45 笔 401）。这些路径在鉴权层才被挡下，
 * 白白消耗 body 解析 + 活动日志 IO。
 *
 * 策略：在活动日志/限流/body 解析之前挂载，命中黑名单直接 404
 * （不 401——404 不暴露鉴权层存在性），零日志零限流成本。
 * 黑名单为「不可能属于业务路由」的静态前缀匹配，避免误伤。
 * B3144 新增指纹：phpunit（PHPUnit CVE eval-stdin.php 扫描器，B3097/B3144 日志窗实测复发）
 * B3197 新增指纹（10-18 日志窗实测 8.235.78.39 扫描器 + 本机 127.0.0.1 复发指纹）：
 *   proc/self/environ（路径穿越读环境变量）、fileView（任意文件读取探测）、
 *   console/api_server（主机面板探测）、fs/read（文件读取探测）、graphql（端点探测）、
 *   /api/mcp（MCP 端点探测）、jobs_u/get_log_file（Jenkins 类路径穿越读 /proc，10-18 窗实测）——全部不可能为业务路由。
 * B3257 新增指纹（10-18 窗实测复发）：/api/config.json 及 /api/v1|v2/config.json（nuclei 型配置嗅探，
 *   空 UA 探测 401 鉴权边界；业务配置中心在 server/data/config.json 不走 /api/config.json 路由）——不可能为业务路由。
 * B3257 续（同窗活跃枚举）：settings/secrets/version(v1|system)/json/v1 health/ci variables（GitLab 探测）/rsc（Next RSC CVE 探测）
 *   ——业务健康检查为精确 /api/health（无 v1 前缀），版本走 sw.js 注入不走 /api/version——全部不可能为业务路由。
 */
import type { Request, Response, NextFunction } from "express";

/** 扫描路径黑名单（B1104 日志实测 + 常见扫描器指纹，全部不可能为业务路由） */
// B1743 新增指纹：.git-credentials / .svn / appsettings.json / /api/package.json
const SCAN_PATH_RE =
  /\.env(\b|\/|$)|postman|\/targets(\b|\/|$)|\.git\/|wp-admin|wp-login|\.aws\/|phpinfo|\.git-credentials|\.svn(\b|\/|$)|appsettings\.json|\/api\/package\.json|phpunit|proc\/self\/environ|fileView|console\/api_server|fs\/read|graphql|\/api\/mcp|jobs_u|get_log_file|\/api\/(v\d+\/)?config\.json|\/api\/settings|\/(v\d+|system)\/version|secrets|\/api\/json|\/api\/v\d+\/health|ci\/variables|\/api\/rsc/i;

export function createScanBlocker(): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    if (SCAN_PATH_RE.test(req.path)) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    next();
  };
}
