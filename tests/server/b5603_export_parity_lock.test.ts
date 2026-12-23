/**
 * B5603 —— **风水"两条链"内容一致性**（ExportPanel 导出 vs 打印/PDF）
 *
 * 现场（真跑两套真实报告对拍）：
 * ```
 * 阴宅打印（buildFengshuiPrintHTML）缺：五评 / 手动干预 / 罗盘立向示意图
 * 阳宅打印缺：罗盘 / 外煞 / 各派定向判定
 * ```
 * 原因：两条链各写一遍装配（导出走 `buildFengshuiSectionBlocks`，打印走手写 body），
 * 而此前只有导出侧有覆盖闸、打印侧只有"样式锁" ⇒ **按钮不同，报告不同**。
 *
 * 修法：打印链**追加式对齐**——按 id 白名单（`yin_fiveEval/yin_manual/yin_visuals`、
 * `yang_luopan/yang_sha/yang_schools`）把导出侧有、打印链没有的章节补进来。
 * 注意：**不能用"标题没出现"判断**（两条链标题措辞本来就不同）——首版那样做把 11 章全追加了，
 * 阴宅打印从 15KB 涨到 47KB、出现 20 个重复小节，本锁的 `补充章 ≤1` 就是防这个。
 *
 * 本锁：①闸门 JSON 两类都 ok、两侧关键词都不缺、补充章恰好 1 块；
 * ②打印链已 import 导出侧构建器且有 id 白名单；③npm 入口 + preflight 第 48 条。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

type Row = {
  type: string; probes: number; missingExport: string[]; missingPrint: string[];
  supplementCount: number; ratio: number; printLeaks: number; ok: boolean;
};
type Out = { rows: Row[]; ok: boolean };

describe('B5603 风水两链一致性', () => {
  it('① 两类报告：关键词两侧都不缺，补充章恰好 1 块，打印链无坏 token', () => {
    const env = { ...process.env, EXPORT_PARITY_OUT: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b5603-')), 'p.json') };
    const stdout = execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/audit_export_parity.mjs', '--gate', '--json'], { encoding: 'utf8', env });
    const j = JSON.parse(stdout.slice(stdout.indexOf('{'))) as Out;
    expect(j.ok).toBe(true);
    expect(j.rows.length).toBe(3);   // 阴宅 / 阳宅 / 命理（B5604 扩围）
    for (const r of j.rows) {
      // 风水 11 个关键词；命理 6 个（覆盖章标题）
      expect(r.probes).toBeGreaterThanOrEqual(r.type === 'mingli' ? 5 : 10);
      expect(r.missingExport, `${r.type} 导出侧缺关键词`).toEqual([]);
      expect(r.missingPrint, `${r.type} 打印侧缺关键词`).toEqual([]);
      // 风水打印链追加 1 块「完整报告补充章节」；命理旧 PDF 直接追加 4 个 report-section（无补充章标题）
      expect(r.supplementCount, `${r.type} 补充章块数`).toBe(r.type === 'mingli' ? 0 : 1);
      expect(r.printLeaks).toBe(0);
      expect(r.ok).toBe(true);
    }
  }, 180_000);

  it('② 两条打印链都复用导出构建器（风水 id 白名单 / 命理 4 覆盖章）', () => {
    const pdf = fs.readFileSync('src/utils/pdf_export.ts', 'utf8');
    expect(pdf).toContain("import { buildSectionBlocks } from \"./report_section_content.ts\"");
    expect(pdf).toContain("'ml_diagnosis', 'ml_ziwei_deep', 'ml_bazi_classics', 'ml_synthesis'");
    const src = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
    expect(src).toContain("import { buildFengshuiSectionBlocks } from './report_section_content'");
    expect(src).toContain('APPEND_IDS');
    expect(src).toContain("yin: ['yin_fiveEval', 'yin_manual', 'yin_visuals']");
    expect(src).toContain("yang: ['yang_luopan', 'yang_sha', 'yang_schools']");
    // 反证：不许用"标题没出现"做追加判据（首版就是那样导致整本重复）
    expect(src).not.toContain('existing.includes(title)');
  });

  it('③ npm 入口 + preflight 第 48 条', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:export-parity']).toBe('node_modules/tsx/dist/cli.mjs scripts/audit_export_parity.mjs');
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain('scripts/audit_export_parity.mjs');
  });
});
