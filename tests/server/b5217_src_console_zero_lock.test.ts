/**
 * B5217 —— **src 侧 `console.*` 棘轮归零**（B5212→B5213→B5215→B5216 四步收口）
 *
 * 过程：74 处 → 剔除 4 个 console **sink**（benchmark 57 / logger 2 / perf_trace / perf_logger）
 * → 剩 **13 处业务输出** → 全部改为 `logger.debug('<module>', …)` → 基线 **0**。
 *
 * 为什么 sink 要排除：那些文件的 console **就是用途**（跑分脚本 / 日志汇聚点 / perf 打印器），
 * 把它们算进"调试噪声"，等于要求"日志模块不许写日志"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const AUDIT = fs.readFileSync('scripts/audit_lint_errors.mjs', 'utf8');
const CONVERTED = [
  'src/engine/cross_system/joint_analysis.ts',
  'src/engine/runners/huangji_runner.ts',
  'src/engine/huangji/huangji_engine.ts',
  'src/engine/case_library.ts',
  'src/engine/fengshui/yin/index.ts',
  'src/engine/fengshui/yang/cesium_integration.ts',
  'src/engine/runners/_template_runner.ts',
  'src/components/panels/FengshuiStoreLayoutPanel.tsx',
  'src/components/visualizations/ContourLines.tsx',
  'src/components/visualizations/HillshadeOverlay.tsx',
  'src/main.tsx',
];

describe('B5217 src console 归零', () => {
  it('① 棘轮基线 0', () => {
    expect(AUDIT).toMatch(/LINT_CONSOLE_BASELINE \?\? 0/);
    expect(AUDIT).toContain('sink');
  });

  it('② 13 处已改为 logger.debug（每个文件都能找到至少一处）', () => {
    for (const f of CONVERTED) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s, f + ' 没有 logger.debug').toContain("logger.debug(");
    }
  });

  it('③ 反证·sink 文件仍保留 console（它们**不该**被改成 logger，否则日志模块自己没输出）', () => {
    expect(fs.readFileSync('src/utils/logger.ts', 'utf8')).toContain('console.');
    expect(fs.readFileSync('src/utils/perf_trace.ts', 'utf8')).toContain('console.');
  });
});
