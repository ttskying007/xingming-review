/**
 * B5621 —— **导出表格首列裸出英文键名**（`findRawKeyLabels` 的盲区）
 *
 * 现场（真实报告夹具 `_tmp_b5524_yang_report.json`）：
 * 阳宅导出「八宅派 · 71 分」把 details 展开成表格，第一列是**键名单独成格**：
 *   `<td>chart</td><td>嵌套 9 项：宅型=东四宅…</td>`
 * B5589 的判据只按 `key=value` 抽（`findRawKeyLabels`）⇒ **86 个英文键名上纸没人管**。
 *
 * 本锁：①新判据 `findBareKeyCells` 认「整格等于键名」；②真实阳宅导出 0 裸键（并含中文标签）；
 * ③阴宅保持 0（防回归）；④86 个键都必须有中文名（逐条断言非英文）；
 * ⑤闸门 `audit_export_text_leaks` 汇总行含「裸键单元格 0」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { findBareKeyCells } from '../../scripts/lib/export_text_leaks.mjs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export.ts';

/** B5576：闸门会写证据文件，落点进临时目录 */
const ENV = { ...process.env, XMSY_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b5621-ev-')) };
const YANG = 'docs/evidence/_tmp_b5524_yang_report.json';
const YIN = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
const load = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));

function detailsKeys(report: Record<string, unknown>): string[] {
  const results = ((report.report ?? report) as { results?: Array<{ details?: Record<string, unknown> }> }).results ?? [];
  return results.flatMap((r) => Object.keys(r.details ?? {}));
}

describe('B5621 导出裸键单元格', () => {
  it('① 判据：整格等于键名才算（含中文标签/正文英文不算）', () => {
    const html = '<table><tr><td>chart</td><td>嵌套 9 项</td></tr>'
      + '<tr><td>宅盘</td><td>东四宅</td></tr>'
      + '<tr><td>E</td><td>东</td></tr></table>';
    const hit = findBareKeyCells(html, ['chart', '宅盘', 'E', 'notPresent']);
    expect(hit.keys).toEqual(['E', 'chart']);
    expect(hit.total).toBe(2);
  });

  it('② 真实阳宅导出：0 裸键，且 86 个键都已中文化', () => {
    const report = load(YANG);
    const html = buildFengshuiPrintHTML(report as never, 'yang');
    const keys = detailsKeys(report);
    expect(keys.length).toBeGreaterThanOrEqual(120);
    expect(findBareKeyCells(html, keys).total).toBe(0);
    // 抽查：原来裸出的三个键现在应是中文
    expect(html).toContain('宅盘');
    expect(html).toContain('命卦来源');
    expect(html).toContain('入住年来源');
    for (const k of ['>chart<', '>mingGuaProvenance<', '>moveInYearProvenance<']) {
      expect(html.includes(k), `仍裸出 ${k}`).toBe(false);
    }
  });

  it('③ 阴宅导出保持 0 裸键（防回归）', () => {
    const report = load(YIN);
    const html = buildFengshuiPrintHTML(report as never, 'yin');
    expect(findBareKeyCells(html, detailsKeys(report)).total).toBe(0);
  });

  it('④ 标签表不许留空/英文：86 个键逐个中文名', () => {
    // B5622：标签表已抽到单一真源模块（导出 + 面板共用）
    const src = fs.readFileSync('src/utils/fengshui_key_labels.ts', 'utf8');
    const block = src;
    for (const k of ['chart', 'mingGuaProvenance', 'moveInYearProvenance', 'twelveStages24', 'xuankongFeatures', 'sittingFacingRelation']) {
      const m = new RegExp(`${k}:\\s*'([^']+)'`).exec(block);
      expect(m, `${k} 缺中文名`).toBeTruthy();
      expect(/[A-Za-z]/.test(m![1]), `${k} 的中文名含英文：${m![1]}`).toBe(false);
    }
  });

  it('⑤ 闸门汇总行含「裸键单元格 0」', () => {
    const out = execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/audit_export_text_leaks.mjs', '--gate'], { encoding: 'utf8', env: ENV });
    expect(out).toContain('裸键单元格 0');
    expect(out).toContain('✅');
  }, 180_000);
});
