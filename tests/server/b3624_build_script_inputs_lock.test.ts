/**
 * B3624 锁：**会进产物的脚本**也算构建输入
 *
 * 缺口：`scripts/inject_sw_version.ts` 直接决定 `public/sw.js` 的 `CACHE_NAME`（SW 缓存版本闸门），
 * `scripts/css_color_mix_fix.mjs` 直接改 `dist/assets/*.css`。它们改了却不重建时：
 *   · 新鲜度闸门的 mtime 判定看不见（`INPUT_ROOTS` 原本不含 scripts/）；
 *   · 部署自证的"源码 HEAD"也看不见（`CODE_COMMIT_PATHS` 原本不含 scripts/）。
 * 结果就是"改了却以为部署了"——正是 B3416/B3482 那类事故的同一张皮。
 *
 * 纯运维脚本（restart/verify/audit/logs…）**不算**，否则动一下运维命令就要求重建，噪音太大。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CODE_COMMIT_PATHS, BUILD_SCRIPTS } from '../../scripts/lib/prod_check_rules.mjs';
// 新鲜度闸门导出 INPUT_ROOTS（同源清单）
import { INPUT_ROOTS } from '../../scripts/check_build_freshness.mjs';

const read = (p: string) => readFileSync(path.resolve(process.cwd(), p), 'utf8');

describe('B3624 构建脚本输入', () => {
  it('锁1：两个"进产物"的脚本同时在源码口径与 mtime 输入里', () => {
    for (const f of ['scripts/inject_sw_version.ts', 'scripts/css_color_mix_fix.mjs']) {
      expect(BUILD_SCRIPTS).toContain(f);
      expect(CODE_COMMIT_PATHS).toContain(f);
      expect(INPUT_ROOTS).toContain(f);
    }
  });

  it('锁2：纯运维脚本不得进清单（否则动一下就要求重建）', () => {
    for (const f of ['scripts/restart_prod.mjs', 'scripts/verify_prod.mjs', 'scripts/audit_history_store.mjs', 'scripts/log_retention.mjs']) {
      expect(CODE_COMMIT_PATHS as string[]).not.toContain(f);
      expect(INPUT_ROOTS as string[]).not.toContain(f);
    }
    // 目录级：不得把整个 scripts/ 加进去
    expect(CODE_COMMIT_PATHS as string[]).not.toContain('scripts');
    expect(INPUT_ROOTS as string[]).not.toContain('scripts');
  });

  it('锁3：SW 注入器真的决定 CACHE_NAME（这条输入不是凭空加的）', () => {
    // 注入器本身只做"占位符 → 版本号"替换；CACHE_NAME 在模板里，占位符也定义在注入器
    const sw = read('scripts/inject_sw_version.ts');
    expect(sw).toMatch(/PLACEHOLDER/);
    expect(sw).toMatch(/public\/sw\.js/);
    const tpl = read('public/sw.template.js');
    expect(tpl).toContain('CACHE_NAME');
    expect(tpl).toContain(sw.match(/PLACEHOLDER\s*=\s*['"]([^'"]+)['"]/)?.[1] ?? '__SW_VERSION__');
    // CSS 兜底脚本真的会改 dist/assets
    const css = read('scripts/css_color_mix_fix.mjs');
    expect(css).toContain('assets');
  });

  it('锁4：新鲜度闸门仍能给出可读结论（源文件较新时要报出来）', () => {
    const s = read('scripts/check_build_freshness.mjs');
    expect(s).toContain('dist 早于构建输入');
    expect(s).toContain('请重新 npm run build');
  });
});
