import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { TEST_DIRS } from '../../scripts/lib/test_dirs.mjs';

/**
 * B4973 —— **`AGENTS §十` 的基线表必须含全部 `TEST_DIRS`**（B4962 又漏了 `batch_ming`）
 *
 * 现场：B4962 把 §十 基线从 20,340 刷成 22,558 —— **但那仍是"四片"的口径**，
 * 漏了 `tests/batch_ming`（47 文件 / 247 用例）⇒ 真实的"全仓"是 **22,805**。
 * 这是 **第 3 次**（B4883 记过、B4971 补跑过、B4962 写基线时又漏）。
 *
 * 处置：表里补 `batch_ming` 行、合计改成 3,814 / 22,805，并写明"由 `audit:test-dirs` 机器兜底"。
 * 本锁：**`TEST_DIRS` 里每个目录都必须在 §十 的基线表里出现**（新增目录不登记 ⇒ 本锁红）。
 */

describe('B4973 §十 基线表覆盖全部测试目录', () => {
  const A = 'AGENTS.md';

  /** 取 §十 里"B4961 四片实测"之后的那张表 */
  function baselineBlock(): string {
    const s = fs.readFileSync(A, 'utf8');
    const i = s.indexOf('B4961 四片实测');
    expect(i).toBeGreaterThan(0);
    const j = s.indexOf('**跑整片的时机**', i);
    expect(j).toBeGreaterThan(i);
    return s.slice(i, j);
  }

  it('① `TEST_DIRS` 里每个目录都出现在基线表里', () => {
    const block = baselineBlock();
    for (const d of TEST_DIRS) {
      expect(block, `基线表漏了 tests/${d}`).toContain(`tests/${d}`);
    }
  });

  /**
   * B4977 —— **② 原来是"合计含 22,805 / 3,814" —— 典型的"锁具体数字"**，
   * 而 B4976 一批之后这两个数字就变成 22,831 / 3,822 ⇒ **本锁当场红**。
   *
   * 正解：锁**关系**不锁**值** ——
   * ① 合计行存在且格式正确；② **合计 ≥ 各行之和**（`合计` 数磁盘文件、各行数 vitest 报告的文件，
   * 前者必然 ≥ 后者；**凡是"合计 < 行和"就说明合计漏了某个目录**）；③ 差额 ≤2%（只有 exclude 那 1 个的量级）。
   */
  it('② 合计**不小于**各行之和（合计漏目录必红），差额 ≤2%', () => {
    const block = baselineBlock();
    const total = block.match(/合计 ≈ ([\d,]+) 文件/);
    expect(total, '表里没有「合计 ≈ N 文件」').toBeTruthy();
    const totalN = Number(total![1].replace(/,/g, ''));
    /**
     * 各行形如 `| `tests/xxx` | **946**（943 + 3 skip） | **6,087 + 4 skipped** |`。
     * **按列解析**（第二列 = 文件数）—— 用正则直接在整块里抓 `**数字**` 会把"用例"列也抓进来
     * （`**1,496**` / `**247**` 同样是纯数字），首版就这么把 3 行解析成 3 个、漏了不带括号的 3 行。
     */
    const rows: number[] = [];
    for (const line of block.split(String.fromCharCode(10))) {
      if (!line.trim().startsWith('|')) continue;
      const cells = line.split('|').map((c) => c.trim());
      if (cells.length < 4) continue;
      const m = cells[2].match(/^\*\*(\d[\d,]*)\*\*/);
      if (m) rows.push(Number(m[1].replace(/,/g, '')));
    }
    expect(rows.length, '没解析到任何文件数行').toBeGreaterThanOrEqual(5);
    const sum = rows.reduce((a, b) => a + b, 0);
    expect(totalN, `合计 ${totalN} < 各行之和 ${sum} ⇒ 合计漏了某个目录`).toBeGreaterThanOrEqual(sum);
    expect((totalN - sum) / totalN, `合计与行和差 ${totalN - sum}，超过 2%`).toBeLessThanOrEqual(0.02);
  });

  it('③ 表里写明"由 `audit:test-dirs` 机器兜底"（把纪律指到命令）', () => {
    expect(baselineBlock()).toContain('audit:test-dirs');
  });

  it('④ **反证**：判据能抓坏样本（在表里删掉 batch_ming 行 ⇒ ① 会红）', () => {
    const block = baselineBlock();
    const broken = block.split(String.fromCharCode(10))
      .filter((l) => !l.includes('tests/batch_ming'))
      .join(String.fromCharCode(10));
    expect(broken).not.toContain('tests/batch_ming');
    // 真表里有 ⇒ 说明判据不是恒真
    expect(block).toContain('tests/batch_ming');
  });
});
