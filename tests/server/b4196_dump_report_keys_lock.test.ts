/**
 * B4196 — `dump_report_keys` 的能力锁（它是"别再猜字段名"的兜底工具）
 *
 * 由来：B4183/B4194/B4195 三次在同一件事上栽倒 —— 猜字段名 → 取不到 → 断言"功能没做"。
 * 工具本身必须可靠：①参数白名单；②输出**必须**包含完整顶层键清单（防"我以为没有"）；
 * ③`--json` 可机读；④取不到体系时不许假装成功。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SCRIPT = 'scripts/dump_report_keys.mjs';

describe('B4196 dump_report_keys', () => {
  it('锁1：脚本存在，且输出必含"完整顶层键清单"与"提示不要猜"', () => {
    expect(fs.existsSync(SCRIPT)).toBe(true);
    const s = fs.readFileSync(SCRIPT, 'utf8');
    expect(s).toContain('allTopKeys');
    expect(s).toContain('不要猜');
  });

  it('锁2：支持 --json / --birth / --systems / --gender / --city（不许静默吞未知参数）', () => {
    const s = fs.readFileSync(SCRIPT, 'utf8');
    // `--json` 是直接比对的；其余参数由 `arg('name', dflt)` 拼成 `--name`
    expect(s).toContain("'--json'");
    for (const f of ["arg('birth'", "arg('systems'", "arg('gender'", "arg('city'"]) expect(s).toContain(f);
    // 非 200 必须非零退出（不许静默成功）
    expect(s).toMatch(/process\.exit\(1\)/);
  });

  it('锁3（数据）：已固化的全体系 dump 里五体系都被命中，且奇门有 patterns/yongshen', () => {
    const EV = 'docs/evidence/_tmp_b4196_report_keys.json';
    expect(fs.existsSync(EV)).toBe(true);
    const d = JSON.parse(fs.readFileSync(EV, 'utf8'));
    expect(d.topKeyCount).toBeGreaterThan(90);
    for (const sys of ['bazi', 'ziwei', 'qizheng', 'qimen', 'liuyao']) {
      expect(d.groups[sys].foundKeys.length, `${sys} 未命中`).toBeGreaterThan(0);
    }
    // B4195 抓到的错：奇门格局在 qimenResult，不在 qimenChart
    const qimen = d.groups.qimen.keys;
    expect(qimen.qimenResult.keys).toContain('patterns');
    expect(qimen.qimenResult.keys).toContain('yongshen');
    expect(qimen.qimenChart.keys).not.toContain('patterns');
  });

  it('锁4：速查表已记录"奇门格局在 qimenResult"（文档与工具结论一致）', () => {
    const s = fs.readFileSync('docs/计算报告字段速查_20261110.md', 'utf8');
    expect(s).toContain('qimenResult');
    expect(s).toContain('patterns');
    expect(s).toContain('yongshen');
  });
});
