/**
 * B4353 —— **前端调用 × 服务端路由** 契约闸门
 *
 * 由来：B3749 记录过 `/api/geo/reverse`、`/api/geo/geocode` **客户端一直在调、服务端却没注册**，
 * 结果是地名永远为空、地址永远解析失败，而且**不报错**（404 被 catch 吃掉）—— 面板照常渲染，只是数据是兜底值。
 * 这类问题肉眼看不出，必须机器对表。
 *
 * 实测（2026-11-12，本仓）：前端 **75** 条路径 vs 服务端 **118** 条路由 ⇒ **缺口 0**（口径正确后）。
 * 首版报 5 条"缺口"，全是假阳性：
 *   · 4 条来自 `{z}/{x}/{y}` 模板占位（归一化成 `*` 后应匹配）
 *   · 1 条来自**注释**里的路径（`// 默认经服务端代理（/api/dem/elevation…）`）
 *   · 1 条来自**用于拼 URL 的前缀常量**（`TERRARIUM_TILE_PREFIX_PROXY = '/api/tiles/terrarium'`）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  normalizeClientPath,
  routeMatches,
  stripComments,
  collectClientPaths,
  collectServerRoutes,
} from '../../scripts/audit_client_api_contract.mjs';

const SCRIPT = 'scripts/audit_client_api_contract.mjs';

const runGate = (env: Record<string, string> = {}) => {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, '--gate'], {
      encoding: 'utf8', env: { ...process.env, ...env },
    });
    return { code: 0, out };
  } catch (e: any) {
    return { code: e.status ?? 1, out: String(e.stdout ?? '') + String(e.stderr ?? '') };
  }
};

describe('B4353 前端调用 × 服务端路由契约', () => {
  it('① 现状：本仓缺口为 0（若变红，说明有前端在调不存在的端点）', () => {
    const r = runGate();
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/缺口 0/);
    expect(r.out).toMatch(/前端调用 \d+ 条路径/);
    expect(r.out).toMatch(/服务端 \d+ 条路由/);
  });

  it('② 归一化：`${…}` 与 `{z}` 都折成 `*`；query 去掉；前缀可匹配', () => {
    expect(normalizeClientPath('/api/tiles/terrarium/{z}/{x}/{y}.png')).toBe('/api/tiles/terrarium/*/*/*.png');
    expect(normalizeClientPath('/api/history?userId=x')).toBe('/api/history');
    expect(normalizeClientPath('/api/cases/${encodeURIComponent(id)}/sync')).toBe('/api/cases/*/sync');
    // 前缀（拼 URL 用）不许被判成缺口
    expect(routeMatches('/api/tiles/terrarium', '/api/tiles/terrarium/:z/:x/:y.png')).toBe(true);
    // 段数更多 ⇒ 不是同一条
    expect(routeMatches('/api/a/b/c', '/api/a/b')).toBe(false);
  });

  it('③ 剥注释：注释里的路径不算调用（B3905/B3898 同款坑）', () => {
    const src = [
      "const a = '/api/real';",
      "// 举例：fetch('/api/in-comment')",
      "/* 块注释 '/api/also-comment' */",
      "const b = `tpl://x`; // 行尾注释 '/api/tail'",
    ].join('\n');
    const stripped = stripComments(src);
    expect(stripped).toContain("'/api/real'");
    expect(stripped).not.toContain('/api/in-comment');
    expect(stripped).not.toContain('/api/also-comment');
    expect(stripped).not.toContain('/api/tail');
  });

  it('④ 反证：塞一个调不存在端点的文件 ⇒ exit 1 并点名（闸门不许恒绿）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4353-'));
    try {
      fs.writeFileSync(path.join(dir, 'bad.ts'),
        "export const f = () => fetch('/api/definitely/not/registered', { method: 'POST' });\n", 'utf8');
      const r = runGate({ AUDIT_CLIENT_EXTRA_DIR: dir });
      expect(r.code).toBe(1);
      expect(r.out).toContain('/api/definitely/not/registered');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('⑤ 采集函数自证：客户端路径与路由表都非空（判据没空转）', () => {
    expect(collectClientPaths().size).toBeGreaterThan(30);
    expect(collectServerRoutes().size).toBeGreaterThan(50);
  });
});
