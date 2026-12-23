/**
 * B3949 — 铁板六亲：五行查不到就按「土」算生克、给健康断语、给寿元判词
 *
 * `tieban_kinship_engine` 里 `?? "土"` / `?? "阳"` 共 **20 处**，最危险的三处是：
 *  ①`inferHealth`：未知干支按土 ⇒「脾胃不和 / 消化系统 / 皮肤问题」——**健康断语**（最不该编的一类）
 *  ②`inferLongevity`：未知干支按土/阳 ⇒ 65+3 分 ⇒「寿逾耳顺，安泰有余」——**寿元判词**
 *  ③`inferCareer`：⇒「建筑工程 / 房地产 / 农业畜牧」
 * 另有缘分推断（配偶/子女/兄弟）里按土判生克 **±20/15**、父缘「月干克年干，父缘有损或早别」这类断语。
 *
 * 处置：查不到 ⇒ 空串；能"不判"的一律不判（健康/寿元/职业直接返回"未判定"），
 * 生克类改为 `xResolved` 守卫；地支六合/六冲规则**保留**（它们不依赖五行表）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/tieban/tieban_kinship_engine.ts', 'utf8');
const CODE = SRC.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3949 六亲五行兜底', () => {
  it('锁1：代码里不再有 `?? "土"` / `?? "阳"`（注释不算）', () => {
    expect(CODE.includes('?? "土"')).toBe(false);
    expect(CODE.includes('?? "阳"')).toBe(false);
  });

  it('锁2：健康/寿元/职业三处"不判"分支都在', () => {
    expect(SRC).toContain('健康状况未判定（五行未解析），本条不作疾病推断');
    expect(SRC).toContain('寿元未判定（五行或阴阳未解析），本条不作寿元判词');
    expect(SRC).toContain('职业倾向未判定（五行未解析）');
  });

  it('锁3：缘分与特殊标记改为 xResolved 守卫（且六合六冲等不依赖五行表的规则仍保留）', () => {
    expect(SRC).toContain('spouseWxResolved');
    expect(SRC).toContain('wxResolved');
    expect(SRC).toContain('if (childWuxing && selfWuxing) {');
    expect(SRC).toContain('if (yearWuxing && monthWuxing && WUXING_KE[monthWuxing] === yearWuxing)');
    // 地支规则未受影响
    expect(SRC).toContain('LIUCHONG[pillars.dayZhi] === pillars.hourZhi');
    expect(SRC).toContain('LIUHE[pillars.dayZhi] === pillars.yearZhi');
  });
});
