import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * B4885 —— 三份交接文档的"四片 ≈N 用例"**都少算 247**（B4883 的连带）
 *
 * B4883 修正了 `AGENTS.md §十` 的口径，但**三份交接文档**里的"四片 ≈22,071 / ≈23,180 / ≈23,240"
 * 仍是**分域口径**（不含 `tests/batch_ming/` 47 文件 / 247 用例）。
 *
 * 处置：**不改历史数字**（那是当时的快照），而是**每份加一条口径补注**：
 * "四片为分域口径，不含 tests/batch_ming（247）；全仓口径见 AGENTS §十"。
 *
 * 判据：**每份 `docs/交接_*.md` 里若出现"四片"或"≈N 用例"，必须有 `B4885 补注` 那段说明**。
 */

const DOCS = ['docs/交接_20261122_B4816-B4839.md', 'docs/交接_20261122_B4846-B4870.md', 'docs/交接_20261122_B4871-B4880.md'];

describe('B4885 交接文档的基线口径补注', () => {
  it('① 三份都存在且都带 `B4885 补注`', () => {
    for (const f of DOCS) {
      expect(fs.existsSync(f), `${f} 不存在`).toBe(true);
      expect(fs.readFileSync(f, 'utf8'), `${f} 缺口径补注`).toContain('B4885 补注');
    }
  });

  it('② 补注必须点到**具体缺失量**（247 用例 / batch_ming）与**全仓口径**', () => {
    for (const f of DOCS) {
      const s = fs.readFileSync(f, 'utf8');
      const i = s.indexOf('B4885 补注');
      const block = s.slice(i, i + 500);
      expect(block, `${f} 没写 247`).toContain('247');
      expect(block, `${f} 没提 batch_ming`).toContain('batch_ming');
      expect(block, `${f} 没指向 AGENTS §十`).toContain('AGENTS.md §十');
    }
  });

  it('③ **不改历史数字**（`≈22,071` / `≈23,240` 这些快照应原样保留）', () => {
    expect(fs.readFileSync(DOCS[0], 'utf8')).toContain('≈22,071');
    expect(fs.readFileSync(DOCS[1], 'utf8')).toContain('≈23,240');
  });

  it('④ **反证**：删掉补注的 token ⇒ ① 必红（判据不是恒真）', () => {
    /**
     * ① 的判据是 `toContain('B4885 补注')` ⇒ **删掉这个 token** 就能让它红。
     * （不需要"精确切块"：块级切要处理 CRLF/emoji 变体，本会话已踩 3 次。）
     */
    const s = fs.readFileSync(DOCS[0], 'utf8');
    const patched = s.split('B4885 补注').join('');
    expect(patched).not.toBe(s);
    expect(patched.includes('B4885 补注')).toBe(false);
  });

  it('⑤ 与 `AGENTS.md §十` 的口径一致（都写"分域四片不含 batch_ming"）', () => {
    const md = fs.readFileSync('AGENTS.md', 'utf8');
    expect(md).toContain('分域四片');
    expect(md).toContain('tests/batch_ming');
    expect(md).toContain('≈23,487');
  });
});
