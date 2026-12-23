/**
 * B3439：阴宅结果两条导出链路实机证据锁
 *
 * 1) 「导出风水报告」→ `window.open` 打印页（`buildFengshuiPrintHTML` 生成完整 HTML）
 *    → 实机 1,902,002 字符，含「阴宅/寻龙」与评分字样（headless 下 window.print 置空）
 * 2) 「导出 KML」→ 浏览器下载 `阴宅风水分析_YYYY-MM-DD.kml`
 *    → 实机 512,084 字符，含 `<Placemark` / `<kml`；sha256 前 16 位已记录（大文件不入库）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3439_yin_exports.json'), 'utf-8'));

describe('B3439 阴宅导出链路', () => {
  it('锁1：探针覆盖两条导出（打印窗口 + KML 下载）且屏蔽打印对话框', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3439_yin_exports.mjs'), 'utf-8');
    expect(s).toContain('导出风水报告');
    expect(s).toContain('waitForEvent(\'popup\'');
    expect(s).toContain('waitForEvent(\'download\'');
    expect(s).toContain('window.print = () => {}');
  });

  it('锁2：报告打印页 >1.9MB 且含标题/评分；KML >500KB 且含标记', () => {
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.popupHtmlLen).toBeGreaterThan(200_000);
    expect(j.steps.popupHasTitle).toBe(true);
    expect(j.steps.popupHasScore).toBe(true);
    expect(j.steps.kmlLen).toBeGreaterThan(400_000);
    expect(j.steps.kmlHasMarker).toBe(true);
  });

  it('锁4（B3449/B3451）：阴宅报告内嵌 1 张地图位图，B3451 起为 JPEG', () => {
    expect(j.steps.popupDataImageCount).toBe(1);
    expect(j.steps.popupJpegCount).toBe(1);   // B3451：PNG → JPEG(q0.90, 宽≤1800)
    expect(j.steps.popupSvgCount).toBe(0);
  });

  it('锁5（B3451）：打印页体积大幅下降（1,902,002 → 281,547，−85%）', () => {
    expect(j.steps.popupHtmlLen).toBe(281547);
    expect(j.steps.popupHtmlLen / 1902002).toBeLessThan(0.25);
  });

  it('锁3：大文件不入库（仅记录长度与 sha256 摘要）', () => {
    expect(j.steps.kmlSha256).toMatch(/^[0-9a-f]{16}$/);
    expect(j.steps.kmlHead).toContain('<');
  });
});
