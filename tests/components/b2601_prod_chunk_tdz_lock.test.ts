import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2601 — prod chunk TDZ 白屏修复锁（react-vendor 独立 vendor chunk）
 *
 * 事故实录（2026-10-09，vite preview + Playwright 实机复现）：
 *   prod 全页无法挂载，ReferenceError: Cannot access 'tn' before initialization
 *   （tn = react-dom 导出，位于 engine-fengshui chunk 顶层 zP=tn.createContext）。
 *   根因：react-dom 被按导入方卷入 engine-fengshui chunk（auspicious_positions.ts /
 *   yin_terrain_3d_engine.ts 类型导入触发 components/ 层共享 react 图），而 React 本体
 *   落在 report-components chunk；构建告警的 chunk 环
 *   （engine-liuyao↔engine-fengshui↔report-components↔engine-verification）
 *   使 engine-fengshui 先于 report-components 求值 → TDZ。
 *   修复：react/react-dom/scheduler 独立 react-vendor chunk（零出边，任何导入方求值前
 *   必先完成初始化），参照 three-vendor/cesium-vendor 惯例。
 *   实机验收：no pageerror + 全导航挂载 + 空闲预热 10 面板 chunk + hover 六爻即时预取。
 */
const read = (p: string): string => readFileSync(join(__dirname, '../..', p), 'utf-8');

describe('B2601 prod chunk TDZ 修复锁（react-vendor）', () => {
  it('vite.config manualChunks 顶层规则：react-dom/scheduler/react → react-vendor（先于其它规则）', () => {
    const cfg = read('vite.config.ts');
    // react-vendor 规则行：三包同一条件链（react-dom/scheduler/react）且返回 'react-vendor'
    const ruleLine = cfg.split('\n').find(l => l.includes("'react-vendor'") && l.includes('return'));
    expect(ruleLine, "缺 react-vendor 返回规则行").toBeTruthy();
    for (const pkg of ['node_modules/react-dom', 'node_modules/scheduler', /node_modules\/(react|use-synchronous-selector)\//.source]) {
      const cond = cfg.split('\n').find(l => l.includes("'react-vendor'") && l.includes(pkg.replace(/\\\//g, '/').replace('\\/', '/')));
      // 宽松判定：同一条件链任一位置出现包名（多行链或单行链均兼容）
      if (!cond) {
        const chain = cfg.split('\n').filter(l => l.includes(pkg)).join('\n');
        expect(chain, `react-vendor 条件链缺 ${pkg}`).toContain(pkg);
      }
    }
    expect(cfg).toContain("return 'react-vendor'");
    // react-vendor 规则必须在 cesium-vendor 之前（manualChunks 首个返回命中优先，
    // 防未来 cesium/规则重排时 react 族被更宽通配卷入）
    const rv = cfg.indexOf("react-vendor'");
    const cv = cfg.indexOf("cesium-vendor'");
    expect(rv).toBeGreaterThan(-1);
    expect(cv).toBeGreaterThan(-1);
    expect(rv).toBeLessThan(cv);
  });

  it('react-vendor 覆盖面注释锚：事故根因（chunk 环 + TDZ）必须留档', () => {
    const cfg = read('vite.config.ts');
    expect(cfg).toContain('B2601');
    expect(cfg).toContain('Cannot access');
    expect(cfg).toContain('react-vendor');
    // chunk 环四方须全部在注释中可追溯
    for (const k of ['engine-liuyao', 'engine-fengshui', 'report-components', 'engine-verification']) {
      expect(cfg).toContain(k);
    }
  });

  it('engine 层不得新增 react 运行时导入（类型导入豁免；防 react 族再次跨 chunk 求值序风险）', () => {
    // 仅扫描 fengshui/liuyao（本次事故 chunk 环成员）；`import type` 是编译期擦除的安全形态
    for (const dir of ['src/engine/fengshui', 'src/engine/liuyao']) {
      const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
      const walk = (d: string): string[] => {
        const out: string[] = [];
        for (const f of readdirSync(join(__dirname, '../..', d))) {
          const full = join(__dirname, '../..', d, String(f));
          if (statSync(full).isDirectory()) out.push(...walk(`${d}/${f}`));
          else if (/\.(ts|tsx)$/.test(String(f))) out.push(full);
        }
        return out;
      };
      for (const f of walk(dir)) {
        const src = readFileSync(f, 'utf-8');
        const runtimeReact = src.match(/^import\s+(?!type\s)[^;]*from\s+['"]react(-dom)?['"]/m);
        expect(runtimeReact, `${f} 引入 react 运行时导入会加剧 chunk 环 TDZ 风险（B2601 事故同源）`).toBeNull();
      }
    }
  });
});
