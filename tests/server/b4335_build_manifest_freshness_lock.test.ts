/**
 * B4335 —— 新鲜度检查改用**内容指纹**（`dist/build-inputs.json`），不再被 mtime 骗
 *
 * 现场（2026-11-11）：`restart:prod` 报 `dist 早于构建输入：server/health_extra.ts（源文件较新 1216s）`，
 * 而那一行代码**一字未改** —— `git checkout`/提交/CRLF 归一化都会刷新 mtime。
 * 旧的兜底是"工作区干净 + buildId 对应 HEAD"，但**工作区一时有别的改动**（docs/测试/临时注释）它就不成立 ⇒ 假红。
 *
 * 现行三态（真机验证过）：
 * ```
 * 基线          ✅ 内容指纹一致（1550 个输入）→ 新鲜（忽略 mtime）
 * 只 touch 源文件 ✅ 仍新鲜（mtime 不再参与）
 * 真改内容       ❌ 输入指纹不一致（变化 1；例：src/utils/logger.ts）
 * 还原          ✅ 新鲜
 * ```
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { computeInputHashes, diffInputHashes } from '../../scripts/lib/build_manifest.mjs';

const BUILD = fs.readFileSync('scripts/build_all.mjs', 'utf8');
const CHECK = fs.readFileSync('scripts/check_build_freshness.mjs', 'utf8');

describe('B4335 构建输入指纹', () => {
  it('① 构建写清单、检查读清单，且**两侧用同一套输入**', () => {
    expect(BUILD).toContain('writeBuildManifest(stageAbs');
    expect(BUILD).toContain("const { INPUT_ROOTS, INPUT_EXCLUDE_PREFIXES } = await import('./check_build_freshness.mjs')");
    expect(BUILD).not.toContain('computeInputHashes(process.cwd(), CODE_COMMIT_PATHS');
    expect(CHECK).toContain('readBuildManifest');
    expect(CHECK).toContain('diffInputHashes');
  });

  it('② 有清单时完全忽略 mtime（否则会出现双重噪声）', () => {
    expect(CHECK).toContain('if (!manifestUsed) for (const inputRoot of INPUT_ROOTS)');
    expect(CHECK).toContain('内容指纹一致');
    expect(CHECK).toContain('忽略 mtime');
  });

  it('③ 纯函数：内容变 / 增删文件都能识别', () => {
    const a = { 'src/a.ts': 'h1', 'src/b.ts': 'h2' };
    expect(diffInputHashes(a, { ...a }).ok).toBe(true);
    expect(diffInputHashes(a, { ...a, 'src/a.ts': 'H1' }).changed).toEqual(['src/a.ts']);
    expect(diffInputHashes(a, { 'src/a.ts': 'h1' }).removed).toEqual(['src/b.ts']);
    expect(diffInputHashes(a, { ...a, 'src/c.ts': 'h3' }).added).toEqual(['src/c.ts']);
  });

  it('④ 行为：真跑 computeInputHashes 覆盖 src/server（不空转）', () => {
    const h = computeInputHashes(process.cwd(), ['src', 'server', 'server.ts'], ['server/data']);
    const keys = Object.keys(h);
    expect(keys.length).toBeGreaterThan(500);
    expect(keys.some((k) => k.startsWith('src/'))).toBe(true);
    expect(keys.some((k) => k === 'server.ts')).toBe(true);
    expect(keys.some((k) => k.startsWith('server/data/'))).toBe(false);   // 排除项生效
    expect(h['server.ts']).toMatch(/^[0-9a-f]{40}$/);
  });
});
