import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3539 — 线上「前端修复是否已生效」的实证（区分 前端已上线 / 后端待重启）
 *
 * 背景：`dist/` 是静态托管、**每次请求从磁盘读**，所以前端修复**不需要重启就已在线上生效**；
 * 只有后端（`server.cjs`）要重启。这个区别对「现在到底修好了什么」很关键，必须实测而不是推理。
 *
 * 实测（2026-10-23，`liveBuildId=8309dabf`，入口 chunk `/assets/index-CsEDmpO6.js` 318,676 字符）：
 *   B3526 服务端文案/状态码兜底 → 命中「需要命理模块授权」
 *   B3509 chunk 自愈（vite:preloadError）→ 命中
 *   B3531 循环引用安全克隆（safeJson）→ 命中
 * → **前端修复全部已线上生效**；后端修复（错误留痕/health 自证/AI 413/report 40MB…）仍需重启。
 */
const root = resolve(__dirname, '../..');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3539_live_frontend_fixes.json');

describe('B3539 线上前端修复生效实证', () => {
  it('锁1：证据在案且三项前端修复在线上 bundle 中均命中', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const j = JSON.parse(readFileSync(EVIDENCE, 'utf8'));
    expect(j.allFrontendFixesLive).toBe(true);
    for (const [k, v] of Object.entries(j.bundleChecks)) {
      expect(v, `${k} 未命中`).toBe(true);
    }
    expect(j.entryChars).toBeGreaterThan(200000);   // 确实取到了真实入口 chunk
  });

  it('锁2：这些字符串在当前源码里仍在（防止「线上有、仓库丢了」的反向漂移）', () => {
    expect(readFileSync(resolve(root, 'src/hooks/useAiInterpretation.ts'), 'utf8')).toContain('需要命理模块授权');
    expect(readFileSync(resolve(root, 'src/main.tsx'), 'utf8')).toContain('vite:preloadError');
    expect(readFileSync(resolve(root, 'src/utils/safe_json.ts'), 'utf8')).toContain('safeJsonClone');
  });
});
