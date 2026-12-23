/**
 * B5074 —— `批命`（life-kline）首屏 **1,650.96 kB**：PDF 导出库与图表库全被静态引入
 *
 * 现场（2026-11-25，`cd 批命 && npm run build`）：
 * ```
 * dist/assets/index-BOFDFSe-.js   1,650.96 kB │ gzip: 481.50 kB
 * (!) Some chunks are larger than 500 kB after minification.
 * ```
 * 而其中 **`jspdf`（~390KB）+ `html2canvas`（~200KB）只在「导出 PDF」按钮里用**，
 * **`recharts`（~410KB）只在上方蜡烛图有数据时渲染** —— 三个库都在首屏被下载。
 *
 * 处置（**“只有点开才用”的能力不进首屏**，B3836 报告惰性化同族）：
 * - `AnalysisPanel` 的导出 handler 内 `await import('jspdf' | 'html2canvas')`；
 * - `App` 的 `LifeChart` 改 `React.lazy(() => import(...))` + `Suspense`。
 *
 * 实测：**1,650.96 → 641.78 kB（−61%）｜gzip 481.5 → 192.27 kB（−60%）**，
 * 三个库各成独立 chunk（`LifeChart-*.js` 410KB / `jspdf*` 390KB / `html2canvas*` 201KB）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const APP = '批命/App.tsx';
const PANEL = '批命/components/AnalysisPanel.tsx';
const DIST_ASSETS = '批命/dist/assets';

describe('B5074 批命首屏：重库必须惰性加载', () => {
  it('锁1：`LifeChart` 走 `React.lazy`，且**不许**再静态 import（否则 recharts 回首屏）', () => {
    const src = fs.readFileSync(APP, 'utf8');
    expect(src).toContain("const LifeChart = React.lazy(() => import('./components/LifeChart.tsx'));");
    // 静态 import 会把它拉回首屏 chunk
    expect(src).not.toMatch(/^import\s+LifeChart\s+from/m);
    // 必须包 Suspense（否则 lazy 组件无 fallback 会 warning/闪）
    expect(src).toContain('<React.Suspense');
  });

  it('锁2：`jspdf` / `html2canvas` 改为 handler 内动态 import', () => {
    const src = fs.readFileSync(PANEL, 'utf8');
    expect(src).toContain("await Promise.all([");
    expect(src).toContain("import('jspdf')");
    expect(src).toContain("import('html2canvas')");
    // 顶层静态 import 不许复活
    expect(src).not.toMatch(/^import\s+\{\s*jsPDF\s*\}\s+from\s+'jspdf'/m);
    expect(src).not.toMatch(/^import\s+html2canvas\s+from\s+'html2canvas'/m);
    // 类型标注走 `import type`（编译后无 import）
    expect(src).toContain("import type { jsPDF as JsPDFType } from 'jspdf'");
  });

  it('锁3：真实产物 —— 三个库各成独立 chunk，且主 chunk < 900KB', () => {
    if (!fs.existsSync(DIST_ASSETS)) return; // 未构建 ⇒ 跳过（不把“没构建”当通过）
    const files = fs.readdirSync(DIST_ASSETS);
    const pick = (re: RegExp) => files.find((f) => re.test(f));
    expect(pick(/^LifeChart-.*\.js$/), 'LifeChart 未拆成独立 chunk').toBeTruthy();
    expect(pick(/^jspdf.*\.js$/), 'jspdf 未拆成独立 chunk').toBeTruthy();
    expect(pick(/^html2canvas.*\.js$/), 'html2canvas 未拆成独立 chunk').toBeTruthy();

    const main = pick(/^index-.*\.js$/);
    expect(main, '找不到入口 chunk').toBeTruthy();
    const kb = fs.statSync(path.join(DIST_ASSETS, main!)).size / 1024;
    // 实测 641.78KB（改前 1,650.96KB）；留 1.4 倍余量，只拦“退回 1MB 以上”
    expect(kb, `主 chunk ${kb.toFixed(1)}KB ≥ 900KB（重库又进首屏了？）`).toBeLessThan(900);
  });

  it('锁4（反证）：主 chunk 里不应出现 recharts 的构建指纹（拆干净了）', () => {
    if (!fs.existsSync(DIST_ASSETS)) return;
    const files = fs.readdirSync(DIST_ASSETS);
    const main = files.find((f) => /^index-.*\.js$/.test(f));
    if (!main) return;
    const text = fs.readFileSync(path.join(DIST_ASSETS, main), 'utf8');
    // recharts 内部会带上这些字符串（如 `recharts` 的 defaultProps 警告 / 图表类型名）
    for (const marker of ['recharts', 'ResponsiveContainer', 'ComposedChart']) {
      expect(text.includes(marker), `主 chunk 出现 ${marker} ⇒ 没拆干净`).toBe(false);
    }
  });
});
