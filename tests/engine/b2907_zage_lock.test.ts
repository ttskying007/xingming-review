import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanZaGeQuyun } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.js';

type P = { gan: string; zhi: string };
const P = (gan: string, zhi: string): P => ({ gan, zhi });

const root = resolve(__dirname, '../..');
const corpus = readFileSync(resolve(root, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8').split('\n');

describe('B2907 杂格锁', () => {
  it('语证 L352-359：杂格总纲+七格原文逐字命中', () => {
    const blob = corpus.slice(351, 359).join('\n');
    expect(blob).toContain('杂格者，月令无用，以外格而用之，其格甚多，故谓之杂。大约要干头无官无煞，方成格');
    expect(blob).toContain('有取五行一方秀气者，取甲乙全亥卯未、寅卯辰，又生春月之类，本是一派劫财，以五行各得其全体，所以成格，喜印露而体纯');
    expect(blob).toContain('有从化取格者，要化出之物，得时乘令，四支局全');
    expect(blob).toContain('有倒冲成格者，以四柱列财官而对面以冲之，要支中字多，方冲得动');
    expect(blob).toContain('有朝阳成格者，戊去朝丙，辛日得官，以丙戊同禄于巳');
    expect(blob).toContain('有合禄成格者，命无官星，借干支以合之');
    expect(blob).toContain('有弃命保财者，四柱皆财而身无气，舍而从之，格成大贵');
    expect(blob).toContain('有弃命从煞者，四柱皆煞，而日主无根，舍而从之，格成大贵');
    expect(blob).toContain('有井栏成格者，庚金生三七月，方用此格。以申子辰冲寅午戌');
  });

  it('Z1 一方秀气：乙日支全亥卯未（吴相公原例）——B2923 后主注+徐注双返', () => {
    const r = assessZhenquanZaGeQuyun([P('癸', '亥'), P('乙', '卯'), P('乙', '未'), P('壬', '午')]);
    expect(r).toHaveLength(2);
    expect(r[0].verse).toBe('杂格一方秀气喜印比');
    expect(r[0].quote).toContain('喜印露而体纯');
    expect(r[1].verse).toBe('杂格徐注方局气势偏旺取运');
  });

  it('Z2 从化：丁壬化木 支全寅卯辰+月令藏木（原书一品贵格例 甲戌丁卯壬寅甲辰）', () => {
    const r = assessZhenquanZaGeQuyun([P('甲', '戌'), P('丁', '卯'), P('壬', '寅'), P('甲', '辰')]);
    expect(r[0].verse).toBe('杂格从化喜化神印绶');
    expect(r[0].quote).toContain('得时乘令');
  });

  it('Z3 倒冲：戊午×4（原书例）忌填实', () => {
    const r = assessZhenquanZaGeQuyun([P('戊', '午'), P('戊', '午'), P('戊', '午'), P('戊', '午')]);
    expect(r[0].verse).toBe('杂格倒冲忌填实');
    expect(r[0].quote).toContain('运忌填实');
  });

  it('Z4 朝阳：辛日戊辰/戊子时+干头无木火（徐注例 戊辰辛酉辛酉戊子）', () => {
    const r = assessZhenquanZaGeQuyun([P('戊', '辰'), P('辛', '酉'), P('辛', '酉'), P('戊', '子')]);
    expect(r[0].verse).toBe('杂格朝阳喜土金水');
    expect(r[0].quote).toContain('戊去朝丙');
  });

  it('Z5 合禄：戊日庚申时（蜀王例）与癸日庚申时（赵丞相例）', () => {
    const w = assessZhenquanZaGeQuyun([P('己', '未'), P('戊', '辰'), P('戊', '辰'), P('庚', '申')]);
    expect(w[0].verse).toBe('杂格合禄忌填实官煞');
    expect(w[0].verdict).toContain('庚合乙');
    const g = assessZhenquanZaGeQuyun([P('己', '酉'), P('癸', '未'), P('癸', '未'), P('庚', '申')]);
    expect(g[0].verse).toBe('杂格合禄忌填实官煞');
    expect(g[0].verdict).toContain('申合巳');
  });

  it('Z7 井栏：庚日申月支子无丙丁巳午（郭统制原例 戊子庚申庚申庚申——先于 Z3 判防申×3 撞倒冲）', () => {
    const r = assessZhenquanZaGeQuyun([P('戊', '子'), P('庚', '申'), P('庚', '申'), P('庚', '申')]);
    expect(r[0].verse).toBe('杂格井栏运喜财');
    expect(r[0].quote).toContain('运喜财，不利填实');
  });

  it('Z6 弃命保财：丙日三财印从财论（王十万原例 庚申乙酉丙申乙丑）', () => {
    const r = assessZhenquanZaGeQuyun([P('庚', '申'), P('乙', '酉'), P('丙', '申'), P('乙', '丑')]);
    expect(r[0].verse).toBe('杂格弃命保财喜伤食财');
    expect(r[0].quote).toContain('四柱皆财');
  });

  it('Z6b 弃命从煞：乙日支全煞（李侍郎原例 乙酉乙酉乙酉甲申——时干甲劫不破）', () => {
    const r = assessZhenquanZaGeQuyun([P('乙', '酉'), P('乙', '酉'), P('乙', '酉'), P('甲', '申')]);
    expect(r[0].verse).toBe('杂格弃命从煞喜财官');
    expect(r[0].quote).toContain('四柱皆煞');
  });

  it('域互斥：每盘至多一判（早退链 Z7→Z3→Z4→Z5→Z2→Z1→Z6 前置）', () => {
    // 郭统制例：申×3 撞 Z3 支重复——Z7 井栏须先判；B2923 后主注+徐注双返
    const r = assessZhenquanZaGeQuyun([P('戊', '子'), P('庚', '申'), P('庚', '申'), P('庚', '申')]);
    expect(r).toHaveLength(2);
    expect(r[0].verse).toBe('杂格井栏运喜财');
    expect(r[1].verse).toBe('杂格徐注金水偏旺顺取');
  });

  it('接线：bazi_comprehensive_report.ts import + huaqiNotes 循环', () => {
    const rep = readFileSync(resolve(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain('assessZhenquanZaGeQuyun');
    expect(rep).toContain('【子平真诠·杂格·');
    expect(rep).toContain('——《子平真诠》论杂格）');
  });

  it('诚实登记注释落盘（支全口径/倒冲双判据/张知县三柱依徐注/劫财不破从煞）', () => {
    const c = readFileSync(resolve(root, 'src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts'), 'utf-8');
    expect(c).toContain('B2907 子平真诠·杂格（L352-359）七格判定');
    expect(c).toContain('Z6 干透劫财不破从煞');
    expect(c).toContain('张知县原文三柱');
  });
});
