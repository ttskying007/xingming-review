/**
 * B4478 —— **六亲星条款被单字关键词误判进事业/婚姻**（"论证看起来贴题、实际是另一类条款"）
 *
 * 现场（1990-05-12，62 条铁板条文）：
 * ```
 * 前缀分布：子 10 / 子命 10 / 女 10 / 兄弟 10 / 手足 10   ← 20 条是子女/女性/兄弟星描述
 * 事业域命中 5 条：其中 #50103「子屬马志在千里，奔馳不息建功勳」、#50091「子屬虎…功名成」
 *                 #50113「子命屬鸡…功名遂」、#50125「兄弟屬虎…各建功」—— **4/5 是六亲星条款**
 * 婚姻域命中 2 条：#50090「女屬牛…相夫教子」也是六亲星
 * ```
 * 根因：`DOMAIN_TIEBAN_KEYWORD` 是**单字**（事业=`官/职/业/功`、婚姻=`婚/妻/夫/缘/配`），
 * 六亲星句子里刚好含「功/夫」⇒ 被算进该域，**还参与 `score = 均置信度×80 + 条数×2` 与域级引文锚（B4477）**。
 *
 * 处置：**结构特征优先于文本关键词** —— `^(父母|兄弟|姐妹|夫妻|手足|子|女)(命)?屬` 开头的条款只归**六亲**
 * （铁板与邵子同一口径）；并给两系补 `scoreBasis`：**没有域内条文时用的是"整体分×0.5"近似，必须自曝**。
 *
 * 判据：①`isRelativeStarClause` 正/负例（含"正常事业判词不误伤"）；②端到端：除六亲外，
 * 各域 tieban/shaozi 条文与 `evidenceRefs.text` 都不以六亲星前缀开头，而六亲仍保留 ≥3 条；
 * ③事业域仍能命中真实事业条文（#4618「功名成就時」）；④`scoreBasis` 两态文案（有条文/无条文）；
 * ⑤**反证**：源码里关键词表不许被删（结构过滤是"叠加"，不是"取代"关键词）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { isRelativeStarClause } from '../../src/engine/cross_system_integration';
import { compileFullReport } from '../../src/engine/processor';

const SRC = fs.readFileSync('src/engine/cross_system_integration.ts', 'utf8');
const REL_RE = /^(?:父母|兄弟|姐妹|夫妻|手足|子|女)(?:命)?屬/;

describe('B4478 六亲星条款不许被单字关键词吸进事业/婚姻', () => {
  it('① 结构判据：六亲星前缀为正例，正常判词为负例', () => {
    for (const t of ['子屬马志在千里，奔馳不息建功勳', '女屬牛溫良賢淑', '子命屬鸡精明幹練', '兄弟屬虎各威猛', '手足屬兔', '父母屬龍', '夫妻屬馬']) {
      expect(isRelativeStarClause(t), t).toBe(true);
    }
    for (const t of ['運行南方地，功名成就時。', '姐妹三人，婚姻奇配。', '荻蘆佛子江能渡，蓮花佩人海可航。', '', '   ']) {
      expect(isRelativeStarClause(t), t).toBe(false);
    }
  });

  it('②③ 端到端：非六亲域不含六亲星条款；六亲仍保留；事业仍能命中真事业条文', () => {
    const rep = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      crossSystemReport?: { domains?: Array<{
        domain: string;
        tieban?: { jiazeClauses?: Array<{ text: string; id: number }>; scoreBasis?: string };
        shaozi?: { sanMingClauses?: Array<{ text: string }>; scoreBasis?: string };
        evidenceRefs?: Array<{ text: string }>;
      }> };
    };
    const ds = rep.crossSystemReport!.domains!;
    for (const d of ds.filter((x) => x.domain !== '六亲')) {
      for (const c of d.tieban?.jiazeClauses ?? []) expect(REL_RE.test(c.text), `${d.domain} 铁板: ${c.text}`).toBe(false);
      for (const c of d.shaozi?.sanMingClauses ?? []) expect(REL_RE.test(c.text), `${d.domain} 邵子: ${c.text}`).toBe(false);
      for (const r of d.evidenceRefs ?? []) expect(REL_RE.test(r.text), `${d.domain} 锚: ${r.text}`).toBe(false);
    }
    const liuqin = ds.find((d) => d.domain === '六亲')!;
    expect((liuqin.tieban?.jiazeClauses ?? []).length).toBeGreaterThanOrEqual(3);
    const shiye = ds.find((d) => d.domain === '事业')!;
    const texts = (shiye.tieban?.jiazeClauses ?? []).map((c) => c.text);
    expect(texts.some((t) => t.includes('功名'))).toBe(true);           // 真事业条文不误伤
  }, 120000);

  it('④ scoreBasis 自曝（有条文 / 无条文两种文案）', () => {
    const rep = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      crossSystemReport?: { domains?: Array<{
        domain: string;
        tieban?: { jiazeClauses?: unknown[]; scoreBasis?: string };
        shaozi?: { sanMingClauses?: unknown[]; scoreBasis?: string };
      }> };
    };
    for (const d of rep.crossSystemReport!.domains!) {
      expect(typeof d.tieban?.scoreBasis).toBe('string');
      expect(typeof d.shaozi?.scoreBasis).toBe('string');
      const tbEmpty = (d.tieban?.jiazeClauses ?? []).length === 0;
      if (tbEmpty) expect(d.tieban!.scoreBasis).toContain('无域内条文');
      else expect(d.tieban!.scoreBasis).toContain('域内条文');
      const szEmpty = (d.shaozi?.sanMingClauses ?? []).length === 0;
      if (szEmpty) expect(d.shaozi!.scoreBasis).toContain('无域内条文');
      else expect(d.shaozi!.scoreBasis).toContain('域内条文');
    }
  }, 120000);

  it('⑤ 反证：结构过滤是叠加，不许删掉关键词表', () => {
    expect(SRC).toContain('DOMAIN_TIEBAN_KEYWORD');
    expect(SRC).toContain('DOMAIN_SHAOZI_KEYWORD');
    expect(SRC).toContain('isRelativeStarClause(c.clause)');
    // 两处（铁板/邵子）都要有
    expect((SRC.match(/isRelativeStarClause\(c\.clause\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});
