/**
 * B5083 —— **多余的抑制指令**（6 处）+ **死方法**（`createTileMapStyle`）
 *
 * 现场（2026-11-25 `eslint src/`）：
 * - **`Unused eslint-disable directive` 6 处** —— 这些 `// eslint-disable-next-line react-hooks/exhaustive-deps`
 *   一行也没抑制住（对应 `useEffect` 的依赖数组**本来就正确**，没有 warning 可抑制）。
 *   危害不是多一行注释，而是**下一个人看到它以为"这里已经豁免过了"**（B4269「注释里的规则 ≠ 实现里的规则」同族）。
 * - `cesium_integration.createTileMapStyle()` 是 **0 调用方**、恒返回 `undefined` 的私有方法，
 *   还带着一句过期的「TODO: 使用自定义地形瓦片服务」—— 而全球地形**早已实装**（`createWorldTerrainAsync()`）。
 *   留着一个永远返回 undefined 的方法，只会让人以为"地形没接"（B4372「删了按钮 ≠ 删了图层」同族）。
 *
 * **勘误（本批自查）**：首版锁写「指令放错位置（应放 `useEffect(` 上方）」—— **错的**。
 * 实测：删掉 6 处多余指令后，剩下 6 处同形态指令仍被 ESLint 认作"有用"，
 * 说明 `react-hooks/exhaustive-deps` **确实报在依赖数组那一行**，`eslint-disable-next-line` 放它上方是正确写法。
 * ⇒ 真正的判据只能是 **ESLint 自己的 `Unused eslint-disable directive` 计数 = 0**，不能靠形态猜。
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

const FILES = [
  'src/components/panels/yang/QiFieldSimView.tsx',
  'src/components/panels/yin/useCesiumScene.ts',
  'src/components/panels/yin/useYinDerived.ts',
  'src/components/visualizations/StoreShaDrawLayer.tsx',
];

/** 跑一次 eslint 拿 `{errors, unused, warnings}`（整仓 ~50s） */
function eslintCounts() {
  const raw = execFileSync(process.execPath, [path.join('node_modules', 'eslint', 'bin', 'eslint.js'), 'src/', '-f', 'json'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: 300_000,
  });
  let errors = 0;
  let warnings = 0;
  let unused = 0;
  for (const f of JSON.parse(raw)) {
    for (const m of f.messages ?? []) {
      if (m.severity === 2) errors += 1;
      else warnings += 1;
      if (!m.ruleId && /Unused eslint-disable/.test(m.message)) unused += 1;
    }
  }
  return { errors, warnings, unused };
}

/**
 * B5097 —— 本文件要**真跑一遍 eslint**（~50–95s）；默认 60s 必假红。
 * 超时与断言失败是**两种红**（B4961）：这几条的断言一直是对的，只是被默认 60s 卡住。
 */
vi.setConfig({ testTimeout: 300_000 });

describe('B5083 多余抑制指令 + 死方法', () => {
  it('锁1：**ESLint 自己的** `Unused eslint-disable directive` 计数 = 0（唯一可信判据）', () => {
    const c = eslintCounts();
    expect(c.errors).toBe(0);
    expect(c.unused).toBe(0);
    // 顺带：整仓 warnings 不该被这次清理推高（只降）
    expect(c.warnings).toBeLessThanOrEqual(3578);
  });

  it('锁2：**反证** —— 真有抑制作用的指令仍在（本批只删多余，不是清空）', () => {
    const all = FILES.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
    const n = (all.match(/eslint-disable[^\n]*react-hooks\/exhaustive-deps/g) ?? []).length;
    expect(n).toBeGreaterThanOrEqual(1);
  });

  it('锁3：`createTileMapStyle` 在**代码里** 0 引用（注释里说明可以留）', () => {
    const f = 'src/engine/fengshui/yang/cesium_integration.ts';
    const code = stripComments(fs.readFileSync(f, 'utf8'));
    expect(code).not.toContain('createTileMapStyle');
    // 注释里必须写清"为什么删"（否则下一个人会照 TODO 再加回来）
    expect(fs.readFileSync(f, 'utf8')).toContain('B5083');
  });

  it('锁4：地形仍然接得上（删的是死方法，不是功能）', () => {
    const f = 'src/engine/fengshui/yang/cesium_integration.ts';
    const code = fs.readFileSync(f, 'utf8');
    expect(code).toContain('createWorldTerrainAsync');
  });
});
