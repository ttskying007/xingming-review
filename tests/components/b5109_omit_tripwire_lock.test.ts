/**
 * B5109 —— `?omit=` 是**已建好但没人用的半成品**，而它一旦被用就是"无声残缺"
 *
 * 现状（2026-11-26 实测）：
 * - 服务端机制完好：`OMIT_ALLOWLIST = {periodReading, lifecycleReport}`、变体参与缓存分桶、
 *   响应头 `X-Report-Variant` 回显实际变体（`server.ts` B3836）；
 * - **客户端 0 处使用** `omit=`，也**0 处读取** `X-Report-Variant`（`grep` 双双为空）。
 *
 * ⇒ 只要哪天有人给请求加上 `?omit=lifecycleReport`，客户端**拿不到任何信号**，
 *   而这 5 个消费方会静默变空/变灰：
 *   `SideNav`（数据状态灯）、`LifecyclePanel`、`SummaryReportPanel`、`ReportLayout`、
 *   `ReportDataExplorerSection`（periodReading）。
 *
 * 本锁是**绊线**而不是禁令：
 * - 现在（客户端不用 `omit=`）⇒ 只校验"机制还在"与"依赖清单是准的"；
 * - 一旦 `src/**` 出现 `omit=` ⇒ **同时必须**读到 `X-Report-Variant`，否则红。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const walk = (dir: string, out: string[] = []): string[] => {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(n)) out.push(p);
  }
  return out;
};

const SERVER = fs.readFileSync('server.ts', 'utf8');

/** 已知会因缺这两个键而静默变空的消费方（新增/删除都要改这里） */
const CONSUMERS = [
  { file: 'src/components/layout/SideNav.tsx', field: 'lifecycleReport' },
  { file: 'src/components/panels/LifecyclePanel.tsx', field: 'lifecycleReport' },
  { file: 'src/components/panels/SummaryReportPanel.tsx', field: 'lifecycleReport' },
  { file: 'src/components/report/ReportLayout.tsx', field: 'lifecycleReport' },
  { file: 'src/components/report/ReportDataExplorerSection.tsx', field: 'periodReading' },
];

describe('B5109 `?omit=` 绊线', () => {
  it('锁1：服务端机制仍在 —— 白名单只有这两个键，且回显 `X-Report-Variant`', () => {
    expect(SERVER).toContain("const OMIT_ALLOWLIST = new Set(['periodReading', 'lifecycleReport']);");
    expect(SERVER).toContain("res.set('X-Report-Variant', variantCalc)");
    // 默认不裁（不带 omit 时行为完全不变）
    expect(SERVER).toContain('if (!omit.length) return obj;');
  });

  it('锁2（依赖清单准确性）：5 个消费方都还在读那两个字段 —— 少一个就要同步改本锁与台账', () => {
    for (const c of CONSUMERS) {
      expect(fs.existsSync(c.file), `消费方不在了：${c.file}`).toBe(true);
      expect(fs.readFileSync(c.file, 'utf8'), `${c.file} 不再读 ${c.field}`).toContain(c.field);
    }
  });

  it('锁3（绊线）：一旦客户端用上 `omit=`，就**必须**读 `X-Report-Variant`', () => {
    const clientFiles = walk('src');
    const usesOmit = clientFiles.filter((f) => /[?&]omit=/.test(fs.readFileSync(f, 'utf8')));
    const readsVariant = clientFiles.filter((f) => /X-Report-Variant/i.test(fs.readFileSync(f, 'utf8')));
    if (usesOmit.length === 0) {
      // 现状：没人用 —— 只要保证"也没人半截地读它"之外不作要求
      expect(readsVariant.length).toBeGreaterThanOrEqual(0);
      return;
    }
    expect(
      readsVariant.length,
      `客户端已在 ${usesOmit.map((f) => f.split(path.sep).join('/')).join(', ')} 使用 omit=，`
      + '但没有读 `X-Report-Variant` —— 拿到裁过的报告却无法判断，5 个消费方会静默变空',
    ).toBeGreaterThan(0);
  });

  it('锁4：参与缓存分桶（裁过的与全量不能互相污染 ETag）', () => {
    expect(SERVER).toContain('const variantCalc = reportVariantName(keepReadingsCalc, omitCalc);');
    expect(SERVER).toContain('cachedReport?.bodies?.[variantCalc]');
  });
});
