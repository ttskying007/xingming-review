import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B5023 —— **"还差几项产品决定"这个数字必须全仓一致**
 *
 * 现场：决策页写 **6 项**（B5001 立了 ①–⑥，B5019 之后 ② 的口径也补全了），
 * 而交接文档 §411 仍写 **"产品决定（5 项）"** —— 少的那一项是 ⑥ 有界预取
 * （B4988 实测 `prefetchMs p50 9,919ms`、`slowest` 恒为 `merged`，它是最贵的一条）。
 *
 * 「差 5 项」和「差 6 项」对用户不是同一个问题：**漏记的那条恰好是影响每次分析等待时长的**。
 */

const DOC = 'docs/待裁定_六项产品决定_20261124.md';
const HANDOFF = 'docs/交接_20261123_B4930-B4939.md';

describe('B5023 待决定项数一致', () => {
  it('① 决策页标题写"六项"且正文有 ①–⑥ 六节', () => {
    const s = fs.readFileSync(DOC, 'utf8');
    expect(s).toContain('六项产品决定');
    for (const n of ['①', '②', '③', '④', '⑤', '⑥']) {
      expect(s.includes(`## ${n} `), `缺 ${n} 节`).toBe(true);
    }
  });

  it('② 交接文档不再写"5 项"，且指向决策页', () => {
    const s = fs.readFileSync(HANDOFF, 'utf8');
    expect(s.includes('产品决定（5 项）')).toBe(false);
    expect(s).toContain('产品决定（6 项');
    expect(s).toContain('docs/待裁定_六项产品决定_20261124.md');
  });

  it('③ 反证：六项里必须包含"有界预取"（容易被漏的那条）', () => {
    const s = fs.readFileSync(DOC, 'utf8');
    expect(s).toContain('有界预取');
  });

  it('④ 反证：AGENTS 与交接文档不许再出现"产品决定（5 项）"这种旧计数', () => {
    /**
     * B5023b —— **台账要排除**：它是缺陷档案，天然要引用"当时的错误写法"
     * （B4979 已确立；本锁首版把 `docs/**` 全扫 ⇒ 我写完台账条目它就红了）。
     * 判据落在"给人照做的文档"（AGENTS + 交接）上；台账只做信息记录。
     */
    const files = [
      'AGENTS.md',
      ...fs.readdirSync('docs')
        .filter((f) => f.endsWith('.md') && f.startsWith('交接_'))
        .map((f) => `docs/${f}`),
    ];
    const bad = files.filter((f) => fs.readFileSync(f, 'utf8').includes('产品决定（5 项）'));
    expect(bad).toEqual([]);
  });

  it('⑤ 台账里允许引用旧计数（那是缺陷档案的内容，不是规范）', () => {
    const s = fs.readFileSync('docs/问题发现台账.md', 'utf8');
    // 只要有"引用旧写法"的记录就算合格；没有也允许（将来清理台账时删掉即可）
    if (s.includes('产品决定（5 项）')) {
      expect(s).toContain('仍是');
    }
  });
});
