import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2704 — SW dev-index 缓存防御锁（台账 569）
 * 背景：2026-10-08 xm365.top 生产用户报「cesium_integration.ts 动态导入失败」——
 * URL 为 dev 源码路径 /src/engine/...，生产 dist 无此文件。根因链：SW navigate
 * network-first 的 catch 回退 caches.match 会把旧缓存的 dev index.html 返回，
 * dev index 引用 /src/main.tsx → 拉不到 → 动态 import 全 404。
 * 修复：navigate 分支缓存前校验 body 含 /src/main.tsx（dev 版）则不写缓存。
 * 断言 sw.js（源模板）含：①isDevIndexHtml 校验函数 ②/src/main.tsx 探针 ③navigate 分支不缓存的防御注释。
 */
describe('B2704 SW dev-index 缓存防御（b2770 锚演进：源=sw.template.js）', () => {
  // b2770：B2704 当年把防御写进 public/sw.js（生成物），每次 build 被 inject_sw_version 从
  // sw.template.js 重新生成时覆盖丢失——生产防御已回多次构建冲销。修复：防御写回模板源。
  // 锁目标：template（真源）必须含防御；build 后 sw.js（产物）经注入仍含防御（注入不丢行）。
  const tpl = readFileSync(join(__dirname, '../../public/sw.template.js'), 'utf-8');
  const src = readFileSync(join(__dirname, '../../public/sw.js'), 'utf-8');

  it('锁1：sw.template.js（源）含 isDevIndexHtml 校验函数', () => {
    expect(tpl).toContain('isDevIndexHtml');
  });

  it('锁2：探针=dev index 特征 /src/main.tsx', () => {
    expect(tpl).toContain("html.includes('/src/main.tsx')");
  });

  it('锁3：navigate 分支注释登记 B2704 事故背景', () => {
    expect(tpl).toContain('B2704');
    expect(tpl).toContain('cesium_integration.ts 加载失败事故');
  });

  it('锁4：缓存写入用重建 Response（隔离 dev body 判定与原始响应）', () => {
    expect(tpl).toContain('new Response(html');
  });

  it('锁6：build 注入后 sw.js（产物）仍含防御（inject 覆盖不丢失——b2770 回归根因回归锚）', () => {
    expect(src).toContain('isDevIndexHtml');
    expect(src).toContain("html.includes('/src/main.tsx')");
  });

  it('锁5：dev index.html 本身含 /src/main.tsx（探针有效性自证）', () => {
    const devIndex = readFileSync(join(__dirname, '../../index.html'), 'utf-8');
    expect(devIndex).toContain('/src/main.tsx');
  });
});
