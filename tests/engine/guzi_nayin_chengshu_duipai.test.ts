/**
 * 古籍算法对拍：鬼谷子纳音成数法（《三车一览·卷一·论甲子纳音成数》）× 引擎 NAYIN_MAP
 *
 * 古籍原文（docs/gj/txt/sanche_yilan_mingshu.txt，suanzhun.net 46章全文采集）：
 *   「甲巳子午数九，乙庚丑未数八，丙辛寅申七数，丁壬卯酉数六，
 *     戊癸辰戌数五，己亥二为数四。
 *     将其支干，总成其数，却以五数除之，内不满五者，以作纳音属也。
 *     零一纳音属火、零二纳音土、零三纳音木、零四纳音金、零五纳音水。」
 *   例：甲子乙丑「二个九、二个八共成三十四，除五六三十数，零有四数，故纳音属金」。
 *
 * 注：原文口诀「己亥二为数四」义为「己、亥为数四」（与干支同数序例一致）；
 *     「零五纳音水」即 mod 5 余 0 → 水。本测试以四柱干支四字合数 mod 5 重推
 *     六十纳音，与引擎 NAYIN_MAP（源自《三命通会》权威表）全量对拍。
 */
import { describe, it, expect } from 'vitest';
import { NAYIN_MAP } from '../../src/engine/bazi/ganzhi';

const STEM_NUM: Record<string, number> = { 甲: 9, 乙: 8, 丙: 7, 丁: 6, 戊: 5, 己: 4, 庚: 8, 辛: 7, 壬: 6, 癸: 5 };
const BRANCH_NUM: Record<string, number> = { 子: 9, 丑: 8, 寅: 7, 卯: 6, 辰: 5, 巳: 4, 午: 9, 未: 8, 申: 7, 酉: 6, 戌: 5, 亥: 4 };
/** 零一火、零二土、零三木、零四金、零五（余0）水 */
const REMAINDER_ELEMENT: Record<number, string> = { 1: '火', 2: '土', 3: '木', 4: '金', 0: '水' };
const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';

/** 鬼谷成数法重推六十甲子纳音（两柱一组，四字合数 mod 5） */
function deriveNayin(): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < 60; i += 2) {
    const pair = [STEMS[i % 10] + BRANCHES[i % 12], STEMS[(i + 1) % 10] + BRANCHES[(i + 1) % 12]];
    const sum = [...pair.join('')].reduce((a, c) => a + (STEM_NUM[c] ?? BRANCH_NUM[c]), 0);
    const elem = REMAINDER_ELEMENT[sum % 5];
    for (const gz of pair) out[gz] = elem;
  }
  return out;
}

describe('古籍对拍：三车一览鬼谷纳音成数法 × NAYIN_MAP（B153）', () => {
  const derived = deriveNayin();

  it('覆盖六十甲子无遗漏', () => {
    expect(Object.keys(derived).length).toBe(60);
  });

  it('古籍例证：甲子乙丑三十四除五零四 → 金', () => {
    expect(derived['甲子']).toBe('金');
    expect(derived['乙丑']).toBe('金');
  });

  it('古籍例证：戊辰己巳二十三除五零三 → 木', () => {
    expect(derived['戊辰']).toBe('木');
    expect(derived['己巳']).toBe('木');
  });

  it('六十甲子逐一与引擎 NAYIN_MAP 五行一致（含原书三例：甲子乙丑海中金/丙寅丁卯炉中火/戊辰己巳大林木）', () => {
    for (const [gz, elem] of Object.entries(derived)) {
      const nayin = NAYIN_MAP[gz];
      expect(nayin, `${gz} 应有纳音`).toBeTruthy();
      expect(nayin!.endsWith(elem), `${gz}: NAYIN_MAP=${nayin} 数诀推得=${elem}`).toBe(true);
    }
  });

  it('对拍一致性碰底：derived 与 NAYIN_MAP 完全同构（防 deriveNayin 退化成恒真）', () => {
    expect(derived['丙寅']).toBe('火');
    expect(derived['壬午']).toBe('木');
    expect(derived['癸亥']).toBe('水');
  });
});
