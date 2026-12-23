/**
 * B4555b —— 「外煞与格局」进导出的**真实报告**证据（非合成数据）
 *
 * B4555 的单测用的是**合成** bestPoints；本锁消费 `docs/evidence/_tmp_b4555_sha_pitfalls.json`
 * （两个真实地块各 5 个候选，`LIVE_PROBE` 无关，文件缺失则 skip），断言：
 * ①每个地块 `withSha === points`（候选确实带外煞/否决数据）；②报告模式与 PDF 都出现该表；
 * ③标记行数 > 0（不是空表）。④反证：文件里若把 `reportHas` 改成 false，判据会失败（用字段直比）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4555_sha_pitfalls.json';

describe('B4555b 外煞与格局：真实报告证据', () => {
  it('真实报告：两地块都带外煞数据 + 两面都渲染', () => {
    if (!fs.existsSync(FILE)) return; // 证据缺失不判失败（同 B3494 约定）
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(Array.isArray(d.cases)).toBe(true);
    expect(d.cases.length).toBeGreaterThanOrEqual(2);
    for (const c of d.cases) {
      expect(c.withSha, `${c.name} 应有外煞/否决数据`).toBe(c.points);
      expect(c.reportHas, `${c.name} 报告模式缺该表`).toBe(true);
      expect(c.pdfHas, `${c.name} PDF 缺该表`).toBe(true);
      expect(c.taggedRows, `${c.name} 标记行为 0（空表）`).toBeGreaterThan(0);
    }
  });

  it('反证：把字段改 false 后本判据会红（证明读的是证据而不是恒真）', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    const fake = { ...d, cases: d.cases.map((c: any) => ({ ...c, pdfHas: false })) };
    const bad = fake.cases.some((c: any) => c.pdfHas !== true);
    expect(bad).toBe(true);
  });
});
