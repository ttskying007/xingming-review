#!/usr/bin/env node
/**
 * B4438 —— **默认主题必须是深色**（此前默认 `system`，系统浅色时整站变浅色）
 *
 * 判据（系统偏好设为 **light**，模拟 Windows/macOS 默认外观）：
 *  ① 清空 `xmsy-theme-mode` 后首屏 `<html>` **不得**有 `light-theme`；
 *  ② 计算样式里 body 背景亮度 < 0.25（真的黑，不只是没类名）；
 *  ③ 首帧一致性：`document.documentElement.className` 在 `DOMContentLoaded` 时就已经定好（无闪烁）——
 *     用 `addInitScript` 在 HTML 解析后立刻采样；
 *  ④ 用户显式选 `light` 时仍应尊重（反向验证：不许把用户选择也吃掉）。
 *
 * 用法：node scripts/probe_b4438_theme_default.mjs [--json] ｜ 退出码 0/1/3
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

const lum = (rgb) => {
  const m = /rgba?\(([^)]+)\)/.exec(rgb || '');
  if (!m) return null;
  const [r, g, b] = m[1].split(',').map((x) => Number(x.trim()));
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

const run = async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const out = { ok: false, defaultMode: null, lightModeHonored: null, frameClass: null, bodyLum: null, errors: [] };

  // ① 默认（无保存值）+ 系统浅色
  {
    const ctx = await browser.newContext({
      colorScheme: 'light',
      viewport: { width: 1280, height: 800 },
      extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4438' },
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => out.errors.push(String(e).slice(0, 120)));
    // 首帧采样：HTML 解析完立刻读 class（早于 React 首渲染）
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        (window).__b4438FrameClass = document.documentElement.className;
      });
    });
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
    out.frameClass = await page.evaluate(() => (window).__b4438FrameClass ?? '');
    await page.waitForTimeout(2500);
    const info = await page.evaluate(() => ({
      cls: document.documentElement.className,
      bg: getComputedStyle(document.body).backgroundColor,
      saved: localStorage.getItem('xmsy-theme-mode'),
    }));
    out.defaultMode = { cls: info.cls, bg: info.bg, saved: info.saved };
    out.bodyLum = lum(info.bg);
    await ctx.close();
  }

  // ② 用户显式选 light ⇒ 必须尊重
  {
    const ctx = await browser.newContext({
      colorScheme: 'dark',
      viewport: { width: 1280, height: 800 },
      extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4438' },
    });
    const page = await ctx.newPage();
    await page.addInitScript(() => localStorage.setItem('xmsy-theme-mode', 'light'));
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    const info = await page.evaluate(() => ({
      cls: document.documentElement.className,
      bg: getComputedStyle(document.body).backgroundColor,
    }));
    out.lightModeHonored = { cls: info.cls, bg: info.bg, lum: lum(info.bg) };
    await ctx.close();
  }

  const defaultDark = !/light-theme/.test(out.defaultMode?.cls ?? 'x')
    && (out.bodyLum ?? 1) < 0.25
    && !/light-theme/.test(out.frameClass ?? 'x');
  const lightRespected = /light-theme/.test(out.lightModeHonored?.cls ?? '');
  out.ok = defaultDark && lightRespected && out.errors.length === 0;

  writeFileSync(`${EVID}/_tmp_b4438_theme_default.json`, JSON.stringify(out, null, 2), 'utf8');
  if (asJson) console.log(JSON.stringify(out));
  else console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: out.ok, defaultClass: out.defaultMode?.cls ?? '', bodyLum: out.bodyLum, frameClass: out.frameClass, lightHonored: lightRespected }));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
