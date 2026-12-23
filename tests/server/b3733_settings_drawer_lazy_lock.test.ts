/**
 * B3733 锁：`SettingsDrawer` 也必须"按需渲染"（与 B3732b 同款坑）
 *
 * `lazyWithRetry` 只是延迟"解析模块"；组件若一直以 `open={false}` 挂载，
 * 首次渲染就会 import 整链：`SettingsDrawer → clear_cache → dem-cache-admin / fengshui dem`。
 * 实测（saveData 模式，预取禁用）：修复后 load 之后只剩 **1 个请求**（AnnouncementModal），
 * 引擎 chunk 0 个（修复前 7 个请求里含 2 个引擎 chunk、以及 dem-cache-admin）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const APP = () => fs.readFileSync(path.join(process.cwd(), 'src', 'App.tsx'), 'utf8');

describe('B3733 SettingsDrawer 按需挂载', () => {
  it('锁1：两处 SettingsDrawer 都在 `showSettings` 条件下渲染', () => {
    const s = APP();
    const usages = s.match(/<SettingsDrawer/g) ?? [];
    expect(usages.length).toBe(2);
    const guards = s.match(/\{showSettings && \(/g) ?? [];
    expect(guards.length).toBeGreaterThanOrEqual(2);
  });

  it('锁2：仍是 lazy（别回退成静态 import）', () => {
    const s = APP();
    expect(s).toContain('lazyWithRetry(() => import("./components/forms/SettingsDrawer.tsx"))');
    expect(s).not.toMatch(/^import SettingsDrawer from/m);
  });

  it('锁3：注释写明原因（防后人改回常驻渲染）', () => {
    expect(APP()).toContain('B3733');
  });
});
