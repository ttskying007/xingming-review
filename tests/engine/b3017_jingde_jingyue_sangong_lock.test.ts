/**
 * B3017 锁：旌德煞 j074+旌钺煞 j075+三公煞 x147+旌钺诛戮式 x148
 * （《三命通会》论天月德段 L595-598 季节系神煞，A 方向通会续扫第二片）
 *
 * 语料锚（docs/gj/sanming_tonghui.html 纯文本行号）：
 * - L595「有旌德煞如寅午戌丙日时亥卯未甲日时申子辰壬日时己酉丑庚日时」
 *   +经云「一神主旌德五世不贫穷」。
 * - L596「有旌钺煞如寅午戌寅时亥卯未亥时申子辰申时己酉丑巳时」（A 式）
 *   「又寅午戌见辛亥卯未见己申子辰见丁巳酉丑见乙亦谓之旌德」（B 式，断句从四组各见
 *   单干通解：辛/己/丁/乙）+「内有旌钺煞将相及三公德钺相会不贵即富」。
 * - L597「又有一种旌钺煞寅卯辰人见癸酉巳午未人见癸卯申酉戌人见戊子亥子丑人见戊午
 *   乃四时专主诛戮之神庶人主徒配克本命主恶死」（凶式，年支三会方）。
 * - L598「又有一个三公煞寅午戌人壬子巳酉丑人丙午申子辰人乙卯亥卯未人辛酉乃坐四方专气
 *   来克生年为五行毒气庶人犯之主非横恶死若旌钺更与三公煞会同一位主殊贵」。
 *
 * 判据：月支/年支三合（三会）组查固定干（支），日柱或时柱命中（「日时」「人见」通行解）。
 * 撞名处理：旌钺吉凶两式同名异义→j075 主名+x148 加（诛戮式）后缀分条（B3013 寡鹄先例）。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput } from '../../src/engine/bazi/shensha_calc';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const mk = (o: Partial<ShenshaCalcInput>): ShenshaCalcInput =>
  ({ yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅', dayGan: '庚', dayZhi: '子', hourGan: '壬', hourZhi: '子', gender: 'male', ...o } as ShenshaCalcInput);

const ids = (r: { id: string }[]) => r.map((x) => x.id);
const has = (r: { id: string }[], id: string) => ids(r).includes(id);
const sc = (r: { id: string; score: number }[], id: string) => r.find((x) => x.id === id)!.score;

describe('B3017 旌德煞 j074（L595）', () => {
  it('寅月丙日→命中 +3', () => {
    const r = calcShensha(mk({ monthZhi: '寅', dayGan: '丙' }));
    expect(has(r, 'j074')).toBe(true);
    expect(sc(r, 'j074')).toBe(3);
  });
  it('酉月（巳酉丑组）庚时→命中', () => {
    expect(has(calcShensha(mk({ monthZhi: '酉', hourGan: '庚' })), 'j074')).toBe(true);
  });
  it('寅月子柱见丙（非日时）→不命中（日时口径）', () => {
    // 月干丙本身——月柱命中不算：构造日时均非丙甲壬庚者
    const r = calcShensha(mk({ monthZhi: '寅', dayGan: '庚', hourGan: '壬' }));
    // 庚/壬 本身是巳酉丑/申子辰专干但月支寅组专干=丙——日时干非丙→不命中
    expect(has(r, 'j074')).toBe(false);
  });
});

describe('B3017 旌钺煞 j075（L596 A/B 双式）', () => {
  it('A 式：寅月寅时→命中 +4', () => {
    const r = calcShensha(mk({ monthZhi: '寅', hourZhi: '寅' }));
    expect(has(r, 'j075')).toBe(true);
    expect(sc(r, 'j075')).toBe(4);
  });
  it('B 式：寅月日干辛→命中（专干辅口径）', () => {
    expect(has(calcShensha(mk({ monthZhi: '寅', dayGan: '辛' })), 'j075')).toBe(true);
  });
  it('寅月时支午（非四生支）且日时干非辛→不命中', () => {
    expect(has(calcShensha(mk({ monthZhi: '寅', dayGan: '庚', hourGan: '壬' })), 'j075')).toBe(false);
  });
});

describe('B3017 三公煞 x147（L598）', () => {
  it('寅年（寅午戌组）日柱壬子→命中 -4', () => {
    const r = calcShensha(mk({ yearZhi: '寅', dayGan: '壬', dayZhi: '子' }));
    expect(has(r, 'x147')).toBe(true);
    expect(sc(r, 'x147')).toBe(-4);
  });
  it('未年（亥卯未组）时柱辛酉→命中', () => {
    expect(has(calcShensha(mk({ yearZhi: '未', hourGan: '辛', hourZhi: '酉' })), 'x147')).toBe(true);
  });
  it('寅年日柱丙午（巳酉丑组之对）且时柱非壬子→不命中（组不配）', () => {
    expect(has(calcShensha(mk({ yearZhi: '寅', dayGan: '丙', dayZhi: '午', hourGan: '庚', hourZhi: '午' })), 'x147')).toBe(false);
  });
});

describe('B3017 旌钺诛戮式 x148（L597，三会方口径）', () => {
  it('寅年（寅卯辰方）日柱癸酉→命中 -3', () => {
    const r = calcShensha(mk({ yearZhi: '寅', dayGan: '癸', dayZhi: '酉' }));
    expect(has(r, 'x148')).toBe(true);
    expect(sc(r, 'x148')).toBe(-3);
  });
  it('子年（亥子丑方）时柱戊午→命中', () => {
    expect(has(calcShensha(mk({ yearZhi: '子', hourGan: '戊', hourZhi: '午' })), 'x148')).toBe(true);
  });
  it('卯年日柱癸酉→命中（卯亦寅卯辰方）', () => {
    expect(has(calcShensha(mk({ yearZhi: '卯', dayGan: '癸', dayZhi: '酉' })), 'x148')).toBe(true);
  });
});

describe('B3017 库快照与撞名诚实登记', () => {
  it('库 375 条 / na 101 / alias 7 / 可算 268（B3023 真亡劫/旌旗/英雄 ×3）', () => {
    expect(SHENSHA_LIB.length).toBe(376);
    expect(SHENSHA_LIB.filter((e) => e.method === 'na').length).toBe(101);
    expect(SHENSHA_LIB.filter((e) => e.method.startsWith('alias:')).length).toBe(7);
    expect(SHENSHA_LIB.filter((e) => e.method !== 'na' && !e.method.startsWith('alias:')).length).toBe(268);
  });
  it('旌钺同名两式分条登记（j075 吉/x148 诛戮式）', () => {
    const j = SHENSHA_LIB.find((e) => e.id === 'j075')!;
    const x = SHENSHA_LIB.find((e) => e.id === 'x148')!;
    expect(j.name).toBe('旌钺煞');
    expect(x.name).toContain('旌钺煞');
    expect(x.name).toContain('诛戮');
    expect(j.score).toBeGreaterThan(0);
    expect(x.score).toBeLessThan(0);
    expect(x.meaning).toContain('同名异义');
  });
});
