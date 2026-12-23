/**
 * B4258 —— 批命提示词里的**条文 ID 区间**与铁板/邵子引擎对拍
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   ① 「邵子数-ID映射：邵子大运数=N → ID=2000+N×100 至 2099+N×100」
 *   ② 「邵子…人生节点条文（3000-4000区间）」
 *   ③ 「铁板 Step 2…六亲条文（1000-2000区间）」「考时定刻：ID 区间 (1000-2000)」
 *   ④ 「铁板条文（1000-2000 ID）、邵子条文（2000-3000 ID）」
 *
 * 引擎实际区间：
 *   邵子（`KINSHIP_CONFIG`/`DESTINY_CONFIG`，每域 256 宽）
 *     父 4183–4438｜母 4439–4694｜配偶 4695–4950｜子女 4951–5206｜兄弟 5207–5462｜朋友 5463–5718
 *     事业 5719–5974｜财 5975–6230｜婚姻 6231–6486｜健康 6487–6742｜灾祸 6743–6998｜官讼 6999–7254
 *   铁板域（条文库实测 min/max）
 *     父 1001–｜母 1400–｜妻 1800–｜子 2200–｜兄 2600–｜destiny 3000–7998｜annual 8000–11998｜special 12001–20143
 *
 * ⇒ 提示词的"2000+N×100"整段落在引擎无条文的区段（2000–2099 属于"子"域尾段且会串域），
 * "邵子 3000–4000"其实是**铁板**命运域的下半段；"邵子 2000–3000"同样不存在。
 * AI 会按错区间取条文，取到的"匹配条文"根本不属于该六亲，且不报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { KINSHIP_CONFIG } from '../../src/engine/shaozi/shaozi_engine.ts';
import { getAllTiebanClauses } from '../../src/engine/tieban/tieban_clause_index.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');

describe('B4258 批命提示词条文 ID 区间 ↔ 引擎对拍', () => {
  it('① 邵子六亲区间与提示词一致（父4183/母4439/配偶4695/子女4951/兄弟5207/朋友5463）', () => {
    const want: Record<string, [number, number]> = {
      father: [4183, 4438], mother: [4439, 4694], spouse: [4695, 4950],
      children: [4951, 5206], sibling: [5207, 5462], friend: [5463, 5718],
    };
    for (const [k, r] of Object.entries(want)) {
      expect(KINSHIP_CONFIG[k].idRange, `${k} 区间`).toEqual(r);
      expect(SRC, `提示词缺少 ${r[0]}–${r[1]}`).toContain(`${r[0]}–${r[1]}`);
    }
  });

  it('② 铁板域边界：父1001/母1400/妻1800/子2200/兄2600 起，命运 3000–7998，流年 8000–11998', () => {
    const all = getAllTiebanClauses();
    const range = (d: string) => {
      const ids = all.filter((c) => c.domain === d).map((c) => c.id);
      return [Math.min(...ids), Math.max(...ids)];
    };
    expect(range('father')[0]).toBe(1001);
    expect(range('mother')[0]).toBe(1400);
    expect(range('spouse')[0]).toBe(1800);
    expect(range('children')[0]).toBe(2200);
    expect(range('sibling')[0]).toBe(2600);
    expect(range('destiny')).toEqual([3000, 7998]);
    expect(range('annual')).toEqual([8000, 11998]);
  });

  it('③ 文本侧：旧的错区间写法不许复活', () => {
    expect(SRC).not.toContain('ID=2000+N×100至2099+N×100');
    expect(SRC).not.toContain('人生节点条文（3000-4000区间）');
    expect(SRC).not.toContain('邵子条文（2000-3000 ID）');
    expect(SRC).not.toContain('利用 ID 区间 (1000-2000)');
  });

  it('④ 文本侧：正确区间必须在场（邵子六亲/命运 + 铁板六亲起点）', () => {
    expect(SRC).toContain('父 4183–4438');
    expect(SRC).toContain('命运：事业 5719–5974');
    expect(SRC).toContain('父1001');
    expect(SRC).toContain('3000–7998');
  });

  it('⑤ 反证：旧"2000+N×100"必然串域 —— 2000–2099 落在铁板"子"域(2200 前)，且与邵子最小区间 4183 完全不重叠', () => {
    // 铁板：子域从 2200 起 ⇒ 2000–2099 属于"妻"域(1800–2199)尾部，不是"邵子"
    expect(2000).toBeGreaterThanOrEqual(1800);
    expect(2000).toBeLessThan(2200);
    // 邵子：最小区间从 4183 起 ⇒ 2000–2099 / 3000–4000 都取不到任何邵子六亲/命运条文
    const minShaozi = Math.min(...Object.values(KINSHIP_CONFIG).map((c) => c.idRange[0]));
    expect(minShaozi).toBe(4183);
    expect(2099).toBeLessThan(minShaozi);
    expect(4000).toBeLessThan(minShaozi + 183); // 4000 仍在邵子命运域(5719)之前
  });
});
