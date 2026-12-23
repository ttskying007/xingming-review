import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4907 —— `VITE_STRIP_PASSAGES` 商用剥离路径**当前未启用**（负结论 + 启用前的前置条件）
 *
 * 由来：11-23 的真实用户里有一条 `401 GET /api/license/passages/generated`。
 * 该端点是**商用剥离构建**专用（`VITE_STRIP_PASSAGES=1` 时静态条文桶变空 stub，
 * 运行时经鉴权 API 拉取注入）。
 *
 * 实测（`dist/assets/fengshui-passages-data-*.js` **3.57MB**）⇒ **条文桶就在产物里**
 * ⇒ **默认构建没开剥离** ⇒ 那条 401 只是"未登录用户碰了该端点"，**不影响条文可用性**。
 *
 * 本锁把三件事钉住：
 * 1. 剥离开关**只由构建 env 决定**（不是运行时配置）；
 * 2. **404/401 时返回 `[]` 不抛错**（降级安全，引擎以基础条文集运行）；
 * 3. **启用前必须先补可观测**（否则用户"条文变少"无从解释 —— B4086 的静默降级）。
 */

const SRC = 'src/utils/customPassageInjection.ts';

describe('B4907 条文剥离路径', () => {
  it('① 开关只由 `import.meta.env.VITE_STRIP_PASSAGES === \'1\'` 决定', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/VITE_STRIP_PASSAGES/);
    expect(s).toMatch(/STRIPPED\s*=\s*\(import\.meta as any\)\.env\?\.VITE_STRIP_PASSAGES === '1'/);
  });

  it('② 拉取失败（含 401）**返回空数组、不抛错**（降级安全）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const fn = s.slice(s.indexOf('async function fetchStrippedGenerated'), s.indexOf('/** 用当前静态全集'));
    expect(fn).toContain('if (!res.ok) return [];');
    expect(fn).toMatch(/catch \{\s*return \[\];\s*\}/);
  });

  it('③ 授权状态变化会**重试**（不是"401 后永远不补"）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const tail = s.slice(s.indexOf('export function initCustomPassageInjection'));
    expect(tail).toMatch(/useLicenseStore\.subscribe/);
    expect(tail).toContain('if (!remoteGenerated) void reinject();');
  });

  it('④ **当前构建未启用剥离**：`dist` 里的条文桶存在且 >1MB', () => {
    const dir = 'dist/assets';
    if (!fs.existsSync(dir)) return;   // 未构建时 skip
    const f = fs.readdirSync(dir).find((n) => n.startsWith('fengshui-passages-data') && n.endsWith('.js'));
    expect(f, '未找到 fengshui-passages-data chunk').toBeTruthy();
    const size = fs.statSync(`${dir}/${f}`).size;
    expect(size).toBeGreaterThan(1024 * 1024);
  });

  it('⑤ **反证**：该路径当前**没有**可观测打点 ⇒ 启用前必须先补（登记，不在本批实施）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    // 若将来补了 reportActivity，这条会红 —— 提醒同步更新文档与"启用前检查清单"
    expect(s).not.toContain('reportActivity');
  });
});
