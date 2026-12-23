/** B2514 锁：dev 页面缓慢优化（用户反馈「页面非常缓慢」B2513 诊断延伸）
 *
 * 根因链：①B2513 后台全量 vitest 争抢 CPU（已终止+登记红线）；
 * ②dev 冷启动 optimizeDeps 按需发现→esbuild 重复优化（9-10s 白屏）。
 * 修复：vite.config.ts optimizeDeps.include 显式预打包 13 项高频大依赖
 * （react/react-dom/react-router-dom/zustand/lucide-react/recharts/leaflet/
 * react-leaflest/three/@turf/turf/jspdf/html2canvas）。
 * 实测（Playwright 本机）：warm domContentLoaded 9.8s→5.4s（约 -45%），
 * jsErrors=0；剩余为 dev 模式源模块转换固有成本（831 请求/900+ 模块懒加载），
 * 生产 build 无此问题（静态资源+分包）。B2513 红线：工作时段禁全量重任务。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2514 dev 性能优化锁', () => {
  it('锁1 optimizeDeps.include 高频大依赖在案（防回退为按需发现）', () => {
    const cfg = readFileSync('vite.config.ts', 'utf-8');
    expect(cfg).toContain('include:');
    // B3487 修订：`recharts` / `react-router-dom` / `@turf/turf` 已在 B3482 移除——
    // 它们**未安装且 src 零引用**，留在 include 只会每次启动 `Failed to resolve` 并触发依赖重优化
    // （用户实测首页 524 的直接诱因之一）。热依赖口径按「实际安装且实际引用」收敛如下：
    for (const dep of ["'react'", "'react-dom'", "'three'", "'leaflet'", "'zustand'", "'jspdf'", "'konva'", "'react-konva'"]) {
      expect(cfg.includes(dep + ','), `optimizeDeps.include 缺 ${dep}`).toBe(true);
    }
    // 反证：已卸载的幽灵包不得回归（B3482/B3487）
    for (const gone of ["'recharts'", "'react-router-dom'", "'@turf/turf'"]) {
      expect(cfg.includes(gone), `${gone} 已卸载，不得回到 optimizeDeps.include`).toBe(false);
    }
  });
});
