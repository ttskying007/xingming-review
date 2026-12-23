/**
 * B3028 锁：隔角煞 x152 落表（A 方向，通会 L786+ 区段首片）
 *
 * 语料锚：
 * - 神峰通考·卷五·凶星类（docs/gj/txt/shenfeng_tongkao.txt）「隔角 解曰：以日时上起，
 *   日与时隔一字，即为隔角。如丑日卯时，辰日午时，未日酉时，戌日子时之类。
 *   《心镜赋》云：隔角相逢犯岁君，徒流定分明。」——主判据（四库日支→时支+2）。
 * - 星平会海·卷五·凶星篇（docs/gj/txt/xingping_huihai_j5_xiongxing.txt L182）
 *   「隔角煞 取辰巳未申戌亥丑寅是也。主克父母，夫妻不睦。」——双源。
 * - 三命通会 L693 珞琭子「骨肉中道分离孤寡犹嫌于隔角」+玉门集「寅申巳亥为角辰戌丑未为隔」
 *   +L767「劫孤二煞怕同辰隔角双来便见迍丑合见寅辰见己戌人逢亥未逢申」——三源。
 * - B1791 治理锁当时登记「隔角库内无明文表」——本批三源判据成式，治理锁同步改判。
 *
 * 异文注记（不扩判）：星平八支集含巳亥申寅与四库义不同构；通会退隔式（寅日丑时）名惆怅煞、
 * 互换式（戌日子时）名血光煞（L694）——语义变体，注记登记不另立。
 */
import { describe, it, expect } from 'vitest';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';
import { calcShensha } from '../../src/engine/bazi/shensha_calc';
import { readFileSync } from 'fs';

const entry = SHENSHA_LIB.find((x) => x.id === 'x152');
const names = SHENSHA_LIB.map((x) => x.name);
type CalcInput = Parameters<typeof calcShensha>[0];
const mk = (dayGz: string, hourGz: string, yearGz = '甲子'): CalcInput => ({
  yearGan: yearGz[0], yearZhi: yearGz[1], monthGan: '丙', monthZhi: '寅',
  dayGan: dayGz[0], dayZhi: dayGz[1], hourGan: hourGz[0], hourZhi: hourGz[1],
  gender: 'male',
});
const hitIds = (input: CalcInput) => calcShensha(input).filter((r) => r.id === 'x152');

describe('B3028 隔角煞 x152 锁', () => {
  it('落表：id/名目/可算/负分', () => {
    expect(entry).toBeTruthy();
    expect(entry!.name).toBe('隔角煞');
    expect(entry!.method).toBe('custom:gejiao');
    expect(entry!.score).toBeLessThan(0);
    expect(SHENSHA_LIB.length).toBe(376);
  });

  it('判据主式：四库日支→时支+2（神峰通考四例逐位命中）', () => {
    // 神峰通考明文四例：丑日卯时/辰日午时/未日酉时/戌日子时
    const cases: Array<[string, string]> = [
      ['丁丑', '己卯'], ['庚辰', '壬午'], ['辛未', '丁酉'], ['甲戌', '丙子'],
    ];
    for (const [d, h] of cases) {
      const hits = hitIds(mk(d, h));
      expect(hits.length, `${d}日${h}时应命中`).toBeGreaterThan(0);
    }
  });

  it('负例：非四库日支不命中；四库日支时支非+2 不命中；他柱不命中', () => {
    // 子日卯时（子∈四仲）不命中
    expect(hitIds(mk('甲子', '丁卯')).length).toBe(0);
    // 丑日寅时（+1 非 +2）不命中
    expect(hitIds(mk('丁丑', '丙寅')).length).toBe(0);
    // 丑日辰时（+1？丑→辰为 +3）不命中
    expect(hitIds(mk('丁丑', '戊辰')).length).toBe(0);
    // 丑日卯时命中但只在时柱——日柱不命中（隔角定义日时关系，仅判时柱）
    expect(hitIds(mk('丁丑', '己卯')).length).toBe(1);
  });

  it('治理锁改判：B1791 锁2 由「不擅入」改为「已实装」（三源判据成式）', () => {
    const b1791 = readFileSync('tests/engine/b1791_geju_zhandou_audit_lock.test.ts', 'utf-8');
    expect(b1791).toContain("name: '隔角煞'");
    // shensha_lib 内实装存在
    const lib = readFileSync('src/engine/bazi/shensha_lib.ts', 'utf-8');
    expect(lib).toContain("name: '隔角煞'");
    expect(lib).toContain('custom:gejiao');
  });

  it('语料锚（神峰通考解曰+星平会海凶星篇）在库', () => {
    const tk = readFileSync('docs/gj/txt/shenfeng_tongkao.txt', 'utf-8');
    expect(tk).toContain('日与时隔一字，即为隔角');
    expect(tk).toContain('丑日卯时，辰日午时，未日酉时，戌日子时');
    const xp = readFileSync('docs/gj/txt/xingping_huihai_j5_xiongxing.txt', 'utf-8');
    expect(xp).toContain('隔角煞');
    expect(xp).toContain('主克父母，夫妻不睦');
  });

  it('异文注记诚实：惆怅煞/血光煞变体不另立条', () => {
    expect(names.filter((n) => n === '惆怅煞')).toEqual([]);
    expect(entry!.meaning).toContain('惆怅煞');
    expect(entry!.meaning).toContain('血光煞');
    expect(entry!.meaning).toContain('星平会海');
  });
});
