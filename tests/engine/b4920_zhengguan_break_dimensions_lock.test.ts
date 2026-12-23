import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4920 —— **负结论**：台账「正官格破格维度未实现」**早已收口（B492）**
 *
 * 我按 `grep "未实现"` 找到台账 L795，以为"正官格的刑冲破害/官杀混杂还没做"。
 * 实际 **L795 就是 B492 那条"实装记录"本身** —— 「待办」二字是**它要解决的旧问题**，
 * 而同一条目里写着「B492 实装」「breakConditions 三条」。
 *
 * 实测源码（`src/engine/bazi/bazi_patterns.ts` 正官格 `breakConditions`）：
 * | 维度 | 状态 |
 * |---|---|
 * | 伤官透干而无印制 | ✅ `isShishenTougan('伤官') && !正印 && !偏印` |
 * | 杀来混杂而无合杀取清 | ✅ `isHunzaWithoutHe`（《子平真诠》合煞留官则不破） |
 * | 月令提纲被**刑冲** | ✅ `isTigangXingchong` |
 * | **破 / 害** | ❌ **无权威语料，未实装**（源码里诚实写明） |
 *
 * ⇒ 台账不是缺陷；**"部分实装 + 坦白未实装的那两项"** 才是当前真实状态。
 * 教训：**`grep 关键词` 必须看它在哪一条目里、同条目还写了什么**（B4878/B4937 同族）。
 */

const SRC = 'src/engine/bazi/bazi_patterns.ts';

describe('B4920 正官格破格维度（负结论 + 防回归）', () => {
  it('① 三条 breakConditions 都在（伤官/混杂/刑冲）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf("name: '正官格'");
    expect(i).toBeGreaterThan(0);
    const block = s.slice(i, i + 2600);
    expect(block).toContain('见伤官而无印');
    expect(block).toContain('isHunzaWithoutHe');
    expect(block).toContain('isTigangXingchong');
  });

  it('② 伤官的判据**看印护**（旧实现不看印，这是 B492 的关键修正）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf("name: '正官格'");
    const block = s.slice(i, i + 2600);
    expect(block).toMatch(/!isShishenTougan\(chart, chart\.day\.gan, '正印'\)/);
    expect(block).toMatch(/!isShishenTougan\(chart, chart\.day\.gan, '偏印'\)/);
  });

  it('③ 混杂判据**看合杀取清**（《子平真诠》合煞留官则不破）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('合煞留官则不破');
  });

  it('④ **未实装的两项诚实写明**（破/害无权威语料）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('六破表无权威语料未实装');
  });

  it('⑤ **反证**：台账 L795 条目本身含"实装/收口"（不是"未修"）', () => {
    const s = fs.readFileSync('docs/问题发现台账.md', 'utf8');
    const i = s.indexOf('### B492（2026-09-11）');
    expect(i).toBeGreaterThan(0);
    const block = s.slice(i, i + 1200);
    expect(block).toMatch(/实装|收口/);
    // 反证：这条目**不是**"新发现（缺口）"那类
    expect(block).not.toContain('登记' + '未修');
  });
});
