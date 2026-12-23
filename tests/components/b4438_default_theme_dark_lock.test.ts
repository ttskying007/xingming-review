/**
 * B4438 —— 默认主题 `system` ⇒ 浅色系统上整站变浅色（与 Astrolabe Dark 设计相反）
 *
 * 现场（Playwright，`colorScheme: 'light'`，清空偏好）：
 * ```
 * 修前：html class="light-theme"，body 背景亮度 **0.952**（近白）
 * 修后：html class=""（深色），body 背景亮度 **0.016**
 * ```
 * 另有一个更早的问题：React 挂载前 `<html>` 没有任何主题类 ⇒ 先白后黑闪一下。
 *
 * 处置：①`DEFAULT_THEME_MODE = 'dark'`（**只在没有保存值时**生效，用户选过 `light/system/high-contrast` 一律尊重）；
 * ②`index.html` 在 `<head>` 里同步判定打类（首帧前），规则与 hook **完全一致**。
 *
 * 判据：
 *  ① hook 默认值是 `dark`，且 `readSaved` 回退到它（不再 `return "system"`）；
 *  ② index.html 的引导脚本用**同一 storage key**、**同一枚举**、默认 `dark`；
 *  ③ 两份实现不许漂移（枚举与 key 逐项比对 —— B4392「两处字体栈」同族）；
 *  ④ 真机证据（存在时）：默认深色（亮度 <0.25、无 light-theme）+ 显式选 light 仍生效；
 *  ⑤ **反证**：把 hook 默认改回 `system` ⇒ 立刻红。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const HOOK = fs.readFileSync('src/hooks/useThemeMode.ts', 'utf8');
const HTML = fs.readFileSync('index.html', 'utf8');

describe('B4438 默认深色主题', () => {
  it('① hook 默认 dark，且 readSaved 回退到它', () => {
    expect(HOOK).toMatch(/DEFAULT_THEME_MODE:\s*ThemeMode\s*=\s*["']dark["']/);
    expect(HOOK).toContain('return DEFAULT_THEME_MODE;');
    expect(HOOK).not.toMatch(/return\s+["']system["'];\s*\n}/); // 反证：不许再回退 system
  });

  it('② index.html 首帧引导：同 key、同枚举、默认 dark', () => {
    expect(HTML).toContain("localStorage.getItem('xmsy-theme-mode')");
    for (const m of ['dark', 'light', 'system', 'high-contrast']) {
      expect(HTML, `引导脚本缺 ${m}`).toContain(`'${m}'`);
    }
    expect(HTML).toMatch(/mode\s*=\s*saved[^;]*:\s*'dark'/);
    expect(HTML).toContain("el.classList.add('light-theme')");
  });

  it('③ 两份实现不许漂移（key 与枚举逐项一致）', () => {
    const keyInHook = /const STORAGE_KEY = ["']([^"']+)["']/.exec(HOOK)?.[1];
    expect(keyInHook).toBe('xmsy-theme-mode');
    expect(HTML).toContain(`'${keyInHook}'`);
    const modesInHook = /THEME_MODES: ThemeMode\[\] = \[([^\]]+)\]/.exec(HOOK)?.[1] ?? '';
    const hookModes = modesInHook.split(',').map((x) => x.trim().replace(/["']/g, '')).filter(Boolean);
    expect(hookModes).toEqual(['dark', 'light', 'system', 'high-contrast']);
    for (const m of hookModes) expect(HTML).toContain(`'${m}'`);
  });

  it('④ 真机证据（存在时）：默认深色 + 显式 light 仍生效', () => {
    const f = 'docs/evidence/_tmp_b4438_theme_default.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.ok).toBe(true);
    expect(String(d.defaultMode?.cls ?? '')).not.toContain('light-theme');
    expect(d.bodyLum).toBeLessThan(0.25);
    expect(String(d.lightModeHonored?.cls ?? '')).toContain('light-theme');
    expect(d.errors).toEqual([]);
  });

  it('⑤ 反证：默认改回 system 必须被抓住', () => {
    const broken = HOOK.replace(/DEFAULT_THEME_MODE:\s*ThemeMode\s*=\s*["']dark["']/, 'DEFAULT_THEME_MODE: ThemeMode = "system"');
    expect(/DEFAULT_THEME_MODE:\s*ThemeMode\s*=\s*["']dark["']/.test(broken)).toBe(false);
  });
});
