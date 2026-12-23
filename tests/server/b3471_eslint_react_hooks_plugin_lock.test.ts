/**
 * B3471：ESLint `react-hooks` 插件必须已安装并在配置中注册
 *
 * 事故：仓库多处写了 `eslint-disable-next-line react-hooks/exhaustive-deps`，但
 * `eslint-plugin-react-hooks` **从未在 devDependencies 声明**、`eslint.config.mjs` 也未注册插件
 * → `npx eslint src --quiet` 直接 **26 个 error**（"Definition for rule ... was not found"），
 * `npm run lint` 实质长期是红的（与 B3426 `@types/react`、B3455 `@testing-library/dom` 同类：
 * 依赖未显式声明 / 配置与依赖不一致）。
 *
 * 修复：安装 `eslint-plugin-react-hooks`（^5）+ 配置 `plugins['react-hooks']` + 规则 `'warn'`。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
const cfg = readFileSync(join(ROOT, 'eslint.config.mjs'), 'utf-8');

describe('B3471 eslint react-hooks 插件', () => {
  it('锁1：插件在 devDependencies 且版本 ≥5（B5382 已升 7.x）', () => {
    const v = (pkg.devDependencies ?? {})['eslint-plugin-react-hooks'];
    expect(v).toBeDefined();
    expect(Number(String(v).replace(/[\^~]/g, '').split('.')[0])).toBeGreaterThanOrEqual(5);
  });

  it('锁2：配置已 imports 插件、注册 plugins 并声明 exhaustive-deps 规则', () => {
    expect(cfg).toContain("import reactHooks from 'eslint-plugin-react-hooks'");
    expect(cfg).toContain("'react-hooks': reactHooks");
    expect(cfg).toContain("'react-hooks/exhaustive-deps'");
  });

  it('锁3：源码里使用该 disable 注释时，规则定义必然存在（防再次宽限空转）', () => {
    // 抽查一个已知使用处，确认注释仍存在（若未来全删，也应同时删插件或改断言）
    const sample = readFileSync(join(ROOT, 'src/hooks/useLuopanSize.ts'), 'utf-8');
    expect(sample).toContain('react-hooks/exhaustive-deps');
    expect(cfg).toContain("'react-hooks/exhaustive-deps': 'warn'");
  });
});
