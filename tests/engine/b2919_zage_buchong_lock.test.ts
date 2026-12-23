// B2919 锁：真诠杂格正文段补全——Z9 遥合格（L360）+ Z8 刑合格（L361 实际 L360/L361 1-indexed）+ Z0 总纲守卫（L352）
// 域链修订：Z6→Z7→Z9→Z8→Z3→Z4→Z5→Z2→Z1（Z9/Z8 前置于 Z3——章统制辛丑×3 会撞 Z3 倒冲抢判）
// 语证（1-indexed，0-based idx=行号-1）：
// L360: 有刑合成格者，癸日甲寅时，寅刑巳而得财官……如乙未、癸卯、癸卯、甲寅，十二节度使命是也。运忌填实，不利金乡
// L361: 有遥合成格者，巳与丑会，本同一局，丑多则会巳而辛丑处官……如辛丑、辛丑、辛丑、庚寅，章统制命是也。
//       至于甲子遥已，转辗求俣，似觉无情，此格可废
// L352: 大约要干头无官无煞，方成格，如有官煞，则自有官煞为用，列外格矣
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanZaGeQuyun } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.js';

type P = { gan: string; zhi: string };
const P = (gan: string, zhi: string): P => ({ gan, zhi });

const root = resolve(__dirname, '../..');
const corpus = readFileSync(resolve(root, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8').split('\n');

describe('B2919 杂格补全锁', () => {
  it('语证 L360-361：刑合/遥合原文逐字命中', () => {
    expect(corpus[359]).toContain('有刑合成格者，癸日甲寅时，寅刑巳而得财官，格与合禄相似');
    expect(corpus[359]).toContain('乙未、癸卯、癸卯、甲寅，十二节度使命是也');
    expect(corpus[360]).toContain('有遥合成格者，巳与丑会，本同一局，丑多则会巳而辛丑处官，亦合禄之意也');
    expect(corpus[360]).toContain('辛丑、辛丑、辛丑、庚寅，章统制命是也');
    expect(corpus[360]).toContain('甲子遥已，转辗求俣，似觉无情，此格可废');
  });

  it('Z9 遥合：辛日丑×3（章统制原例 辛丑辛丑辛丑庚寅——须先于 Z3 判防倒冲抢判）——B2923 后主注+徐注双返', () => {
    const r = assessZhenquanZaGeQuyun([P('辛', '丑'), P('辛', '丑'), P('辛', '丑'), P('庚', '寅')]);
    expect(r).toHaveLength(2);
    expect(r[0].verse).toBe('杂格遥合丑多会巳');
    expect(r[0].quote).toContain('丑多则会巳而辛丑处官');
    expect(r[1].verse).toBe('杂格徐注金水偏旺顺取');
  });

  it('Z9 破格：子字现（丑与子合而不遥）→ 遥合不判（破格后由后续域接管——本例丑×3干无财官落入 Z3 倒冲）', () => {
    const r = assessZhenquanZaGeQuyun([P('辛', '丑'), P('辛', '丑'), P('辛', '丑'), P('庚', '子')]);
    expect(r.every((n) => n.verse !== '杂格遥合丑多会巳')).toBe(true);
  });

  it('Z9 破格：丙丁透（辛日官煞已透无待于遥）→ 不判', () => {
    const r = assessZhenquanZaGeQuyun([P('辛', '丑'), P('丙', '子'), P('辛', '丑'), P('庚', '寅')]);
    // 丙透破 Z9；子现双破——验证至少遥合不判（本例可能落入 Z1 之外无判）
    expect(r.every((n) => n.verse !== '杂格遥合丑多会巳')).toBe(true);
  });

  it('Z8 刑合：癸日甲寅时（十二节度使原例 乙未癸卯癸卯甲寅）——B2923 后主注+徐注双返', () => {
    const r = assessZhenquanZaGeQuyun([P('乙', '未'), P('癸', '卯'), P('癸', '卯'), P('甲', '寅')]);
    expect(r).toHaveLength(2);
    expect(r[0].verse).toBe('杂格刑合忌填实金乡');
    expect(r[0].verdict).toContain('寅刑巳');
    expect(r[0].quote).toContain('刑合则硬以致之');
  });

  it('Z8 破格：庚干现（木被冲克不能刑）→ 不判', () => {
    const r = assessZhenquanZaGeQuyun([P('庚', '午'), P('癸', '卯'), P('癸', '卯'), P('甲', '寅')]);
    expect(r.every((n) => n.verse !== '杂格刑合忌填实金乡')).toBe(true);
  });

  it('Z8 破格：戊己透（现透官煞无待于刑）→ 不判', () => {
    const r = assessZhenquanZaGeQuyun([P('戊', '午'), P('癸', '卯'), P('癸', '卯'), P('甲', '寅')]);
    expect(r.every((n) => n.verse !== '杂格刑合忌填实金乡')).toBe(true);
  });

  it('域链：章统制丑×3 若无 Z9 前置会被 Z3 倒冲抢判（锁死顺序回归）', () => {
    // 丑×3 冲未、未不现、干头无财官（庚=伤官）→ Z3 条件全满足，但 Z9 必须先判
    const r = assessZhenquanZaGeQuyun([P('辛', '丑'), P('辛', '丑'), P('辛', '丑'), P('庚', '寅')]);
    expect(r[0].verse).not.toBe('杂格倒冲忌填实');
  });

  it('Z0 总纲守卫：一方秀气格干头透官煞不取（L352 如有官煞自有官煞为用列外格）', () => {
    // 乙日支全亥卯未（曲直格形）+ 干透庚（正官）→ 列外格不判 Z1
    const r = assessZhenquanZaGeQuyun([P('庚', '亥'), P('乙', '卯'), P('乙', '未'), P('壬', '午')]);
    expect(r.every((n) => n.verse !== '杂格一方秀气喜印比')).toBe(true);
  });

  it('Z0 对照：无官煞仍判（吴相公例回归）', () => {
    const r = assessZhenquanZaGeQuyun([P('癸', '亥'), P('乙', '卯'), P('乙', '未'), P('壬', '午')]);
    expect(r[0].verse).toBe('杂格一方秀气喜印比');
  });

  it('诚实登记：甲子遥巳「此格可废」不装（原书自判转辗无情）', () => {
    const c = readFileSync(resolve(root, 'src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts'), 'utf-8');
    expect(c).toContain('甲子遥巳转辗无情原书自判「此格可废」不装');
  });

  it('注释头更新：域链 Z6→Z7→Z9→Z8→Z3→Z4→Z5→Z2→Z1', () => {
    const c = readFileSync(resolve(root, 'src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts'), 'utf-8');
    expect(c).toContain('Z6→Z7→Z9→Z8→Z3→Z4→Z5→Z2→Z1');
    expect(c).toContain('B2919 补：Z9 遥合格');
  });
});
