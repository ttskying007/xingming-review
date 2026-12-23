/**
 * B2239 锁：步天经余论（L1850-L1858）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessButianYulun } from '../../src/engine/qizheng/qizheng_butian_jingju';
import type { StarPosition } from '../../src/engine/types';

const sp = (name: string, palace: string): StarPosition => ({
  name, longitude: 0, speed: 0.5, isRetrograde: false,
  palaceIndex: 0, palaceName: palace, mansionName: '危', mansionDegree: 1,
  mansionDegreeIn宿: 1, brightness: '明',
});

describe('B2239 步天经余论', () => {
  it('r1 寅宫喉舌', () => {
    const ns = assessButianYulun({ stars: { 木星: sp('木星', '亥') }, mingGongName: '寅' });
    expect(ns.some((n) => n.rule === '步天经寅宫喉舌')).toBe(true);
  });
  it('r2 申命土居酉泄气减凶', () => {
    const ns = assessButianYulun({ stars: { 土星: sp('土星', '酉') }, mingGongName: '申' });
    expect(ns[0].rule).toBe('步天经贪生忘克');
  });
  it('r3 午未宫无五行不判', () => {
    expect(assessButianYulun({ stars: { 土星: sp('土星', '午') }, mingGongName: '申' })).toHaveLength(0);
  });
  it('r4 亥命金炁同宫抗敌', () => {
    const ns = assessButianYulun({ stars: { 金星: sp('金星', '亥'), 紫气: sp('紫气', '亥') }, mingGongName: '亥' });
    expect(ns.some((n) => n.rule === '步天经炁抗金敌')).toBe(true);
  });
  it('r5 土命木炁同宫仇星同行', () => {
    const ns = assessButianYulun({ stars: { 木星: sp('木星', '子'), 紫气: sp('紫气', '子') }, mingGongName: '子' });
    expect(ns).toHaveLength(1);
    expect(ns[0].rule).toBe('步天经仇星同行');
  });
  it('r6 木炁不同宫不判', () => {
    expect(assessButianYulun({ stars: { 木星: sp('木星', '子'), 紫气: sp('紫气', '丑') }, mingGongName: '子' })).toHaveLength(0);
  });
  it('r7 申命土居戌得生党凶', () => {
    const ns = assessButianYulun({ stars: { 土星: sp('土星', '戌') }, mingGongName: '申' });
    expect(ns[0].rule).toBe('步天经忌星得生');
  });
  it('r8 引语常量齐备', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('命入寅宫多口舌骂人骂鬼无分别为人清秀更文章身命因躔壁奎列');
    expect(d).toContain('生尅星辰固易言若言制化诚难取申命不怕土居酉酉命何怕子上火酉宫有土土生金子宫有火火生土纵不为福亦无凶十二宫中皆仿此');
    expect(d).toContain('假如命在亥中居却有金来窘室庐三合加临无救解分明最喜炁之余奴星反与敌相抗本主依然得自如');
    expect(d).toContain('火忌罗防木忌炁水怕孛兮土怕计假如立命子丑宫木炁同行何足畏');
  });
});
describe('B2239 存续与落账', () => {
  it('r9 接线存续', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('assessButianYulun');
    expect(p).toContain('qizhengButianYulunNotes, // B2239');
    const t = readFileSync('src/engine/types.ts', 'utf-8');
    expect(t).toContain('qizhengButianYulunNotes');
  });
  it('r10 台账 B2239（七百九十四）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2239（七百九十四');
  });
  it('r11 诚实不装登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('奎壁文章（命度宿级，chart 无命度宿字段）');
    expect(led).toContain('L1858 首句口径');
  });
  it('r12 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2237_butian_lock.test.ts', 'utf-8')).toContain('B2237');
    expect(readFileSync('tests/engine/b2238_yin3d_live_recheck171_lock.test.ts', 'utf-8')).toContain('B2238');
  });
  it('r13 前批引擎存续（B2237 十二宫喜忌）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('BUTIAN_XIJI');
    expect(d).toContain('assessButianJingju');
  });
  it('r14 余气星不作仇星判（修复锁）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('余气星自身不作仇星判');
  });
});
