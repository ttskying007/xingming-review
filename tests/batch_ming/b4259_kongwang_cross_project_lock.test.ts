/**
 * B4259 —— 批命提示词的「空亡」是自造表（按年支加两位），引擎是**旬空**
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   「月令空亡判定：年支空亡表（年支子丑→寅卯空，寅卯→辰巳空…戌亥→子丑空），
 *     月令地支落入年支空亡区间则为空亡」
 *
 * 引擎（`bazi_kongwang.ts` 的 `kongwangOfIdx60`）：空亡由**旬**决定——旬首地支 **+10、+11**：
 *   甲子旬(0)→戌亥｜甲戌旬(10)→申酉｜甲申旬(20)→午未｜甲午旬(30)→辰巳｜甲辰旬(40)→寅卯｜甲寅旬(50)→子丑
 *
 * ⇒ 提示词那套"子丑→寅卯 / 寅卯→辰巳 …"只是"+2 地支"，与旬空毫无关系
 * （例：甲子年，引擎空亡是戌亥，提示词说是寅卯 —— 两支全错）。
 * 而空亡在本系统里会**减半分**（PillarSum 空亡分支减半、月令×0.5），所以错判会直接改分数与断语。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { kongwangOfIdx60 } from '../../src/engine/bazi/bazi_kongwang.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');

describe('B4259 批命提示词空亡 ↔ 八字引擎旬空对拍', () => {
  it('① 行为侧：六旬旬空锚点（甲子→戌亥、甲戌→申酉、甲申→午未、甲午→辰巳、甲辰→寅卯、甲寅→子丑）', () => {
    const anchors: Array<[number, string[]]> = [
      [0, ['戌', '亥']], [10, ['申', '酉']], [20, ['午', '未']],
      [30, ['辰', '巳']], [40, ['寅', '卯']], [50, ['子', '丑']],
    ];
    for (const [idx, want] of anchors) expect(kongwangOfIdx60(idx), `旬首 idx=${idx}`).toEqual(want);
  });

  it('② 行为侧：同一旬内 10 个干支的空亡必须相同（旬空按旬，不按单支）', () => {
    const first = kongwangOfIdx60(0);  // 甲子
    for (let i = 1; i < 10; i++) expect(kongwangOfIdx60(i)).toEqual(first);
    expect(kongwangOfIdx60(10)).not.toEqual(first); // 下一旬必须变
  });

  it('③ 文本侧：旧"年支空亡表"写法不许复活', () => {
    expect(SRC).not.toContain('年支空亡表（年支子丑→寅卯空');
  });

  it('④ 文本侧：旬空口径必须在场（六旬锚点 + "+10、+11" + 明确否认按年支加两位）', () => {
    expect(SRC).toContain('甲子旬→戌亥空');
    expect(SRC).toContain('甲寅旬→子丑空');
    expect(SRC).toContain('+10、+11');
    expect(SRC).toContain('不存在「按年支加两位」的空亡表');
  });

  it('⑤ 反证：旧表给"子→寅卯"，而甲子年引擎给"戌亥" —— 两支全不同', () => {
    const fake: Record<string, string[]> = { 子: ['寅', '卯'], 丑: ['寅', '卯'] };
    expect(fake['子']).toEqual(['寅', '卯']);
    expect(kongwangOfIdx60(0)).toEqual(['戌', '亥']);
    expect(fake['子'].filter((z) => kongwangOfIdx60(0).includes(z))).toEqual([]); // 无交集
  });
});
