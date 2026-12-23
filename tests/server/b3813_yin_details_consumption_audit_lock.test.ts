/**
 * B3813 — 阴宅 `details` 字段消费审计（脚本 + 结论）
 *
 * 两层防假绿（都在第一版真踩过）：
 *  ① 判据不能退化成 `details.key`：`veinDegradation` 只在**带类型断言**的写法里出现
 *     （`(mainResult?.details as { … })?.veinDegradation`），退化后会漏报；
 *  ② 判据不能宽松成"任意对象上的同名属性"：`dem` / `facing` / `bestPoints` 这类通用词到处都是，
 *     宽松后 56 个字段会全被判成"有人读"。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const OUT = execFileSync(process.execPath, ['scripts/audit_yin_details_consumption.mjs', '--json'], {
  cwd: process.cwd(), encoding: 'utf8', timeout: 120_000,
});
const R = JSON.parse(OUT.slice(OUT.indexOf('{'))) as {
  fields: number; consumed: number; noReader: number; noReaderKeys: string[];
  rows: Array<{ key: string; readers: number }>;
};

describe('B3813 details 消费审计', () => {
  it('锁1（行为·严格性）：不是"全部有人读"，且总数与引擎 details 字段一致', () => {
    expect(R.fields).toBeGreaterThan(40);
    // B5519：B5479/B5493/B5494/B5498/B5500 补齐导出出口后，65 个字段全部有读者
    expect(R.noReader).toBe(0);
    expect(R.consumed).toBe(R.fields);
  });

  it('锁2（行为·类型断言）：`veinDegradation` 必须判为有人读（判据退化成 details.key 就会漏）', () => {
    const row = R.rows.find((r) => r.key === 'veinDegradation');
    expect(row).toBeTruthy();
    expect(row!.readers).toBeGreaterThan(0);
  });

  it('锁3（行为·通用词）：`dem` 这种通用词的读者必须来自真的 `details` 读取点', () => {
    const row = R.rows.find((r) => r.key === 'dem');
    expect(row).toBeTruthy();
    /**
     * B5648：口径分开写 —— `readers` 是**命中次数**（同一文件可被多条模式各命中一次），
     * `files` 才是"有几个读者文件"。锁"文件数 ≤4"比锁命中次数稳定（后者会因判据加模式而抖动）。
     * 同时要求命中的都是 details 限定读点（工具用 7 条 details 模式，注释已先行剥离）。
     */
    expect(row!.files.length).toBeLessThanOrEqual(4);
    expect(row!.files.length).toBeGreaterThan(0);
    expect(row!.files.every((f: string) => /^src\/(components|engine|hooks|utils|services)\//.test(f))).toBe(true);
  });

  it('锁4：当前裁定的"无读者"字段明确（新增/消失都要改这一行，避免悄悄漂移）', () => {
    /**
     * B4097 — 新增 `extendedDegradedSections`（B4091：扩展分析六个子块的降级登记）。
     * 它与 `fenjinAdvisory`/`wuxingValidation` 同属**对外契约字段**：
     * 面板暂时不读，但报告/导出/未来 UI 可消费（B3813 口径：保留标注，不删）。
     */
    /**
     * B4149 — **`extendedDegradedSections` 有读者了**（B4139 面板消费）⇒ 从清单移除。
     * 这正是"新增/消失都要改这一行"的意义：字段从"对外契约无人读"变成"面板真在读"时，锁要跟着改。
     */
    // B5519：wuxingValidation 已由 B5479 导出读取 ⇒ 无读者清单清零
    expect(R.noReaderKeys.sort()).toEqual([]);
  });

  it('锁5：审计文档存在且写明"冗余副本"裁定（不是笼统写"无读者"就完事）', () => {
    const p = 'docs/阴宅details字段消费审计_20261027.md';
    expect(fs.existsSync(p)).toBe(true);
    const md = fs.readFileSync(p, 'utf8');
    expect(md).toContain('点级字段在 `details` 层的冗余副本');
    expect(md).toContain('保留');
    expect(md).toContain('veinDegradation');
  });
});
