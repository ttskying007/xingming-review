/**
 * B2235 锁：星学大成十一断例段续装（L1817-L1826）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessErbaiZhenjing } from '../../src/engine/qizheng/qizheng_erbai_zhenjing';
import type { StarPosition } from '../../src/engine/types';

const sp = (name: string, palace: string, mansion = '危', deg = 1): StarPosition => ({
  name, longitude: 0, speed: 0.5, isRetrograde: false,
  palaceIndex: 0, palaceName: palace, mansionName: mansion, mansionDegree: deg,
  mansionDegreeIn宿: deg, brightness: '明',
});

describe('B2235 十一断例段续装', () => {
  it('r1 同室操戈：水火同在命宫', () => {
    const s = { 水星: sp('水星', '子'), 火星: sp('火星', '子'), 太阴: sp('太阴', '丑') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '子', yearGan: '甲', yearZhi: '辰' });
    expect(ns.some((n) => n.rule === '同室操戈必遭祸变')).toBe(true);
  });
  it('r2 负例：水火异宫', () => {
    const s = { 水星: sp('水星', '子'), 火星: sp('火星', '卯') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '子', yearGan: '甲', yearZhi: '辰' });
    expect(ns.filter((n) => n.rule === '同室操戈必遭祸变')).toHaveLength(0);
  });
  it('r3 飞星破驾：火在年支驾宫', () => {
    const s = { 火星: sp('火星', '辰') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '子', yearGan: '甲', yearZhi: '辰' });
    expect(ns.some((n) => n.rule === '飞星破驾终是废人')).toBe(true);
  });
  it('r4 负例：火不在驾宫', () => {
    const s = { 火星: sp('火星', '卯') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '子', yearGan: '甲', yearZhi: '辰' });
    expect(ns.filter((n) => n.rule === '飞星破驾终是废人')).toHaveLength(0);
  });
  it('r5 向：母度在后发福必大', () => {
    const s = { 土星: sp('土星', '丑', '斗', 3), 火星: sp('火星', '丑', '斗', 9) };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '丑', yearGan: '甲', yearZhi: '辰' });
    const n = ns.find((x) => x.rule === '相顺相生当观向背');
    expect(n && n.verdict).toContain('发福必大');
  });
  it('r6 背：母度在前虽发亦轻', () => {
    const s = { 土星: sp('土星', '丑', '斗', 9), 火星: sp('火星', '丑', '斗', 3) };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '丑', yearGan: '甲', yearZhi: '辰' });
    const n = ns.find((x) => x.rule === '相顺相生当观向背');
    expect(n && n.verdict).toContain('虽发亦轻');
  });
  it('r7 负例：异宿不注记', () => {
    const s = { 土星: sp('土星', '丑', '斗', 9), 火星: sp('火星', '丑', '角', 3) };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '丑', yearGan: '甲', yearZhi: '辰' });
    expect(ns.filter((n) => n.rule === '相顺相生当观向背')).toHaveLength(0);
  });
  it('r8 前批回归：奴贼临身仍成立', () => {
    const s = { 木星: sp('木星', '子'), 紫气: sp('紫气', '丑'), 太阴: sp('太阴', '丑') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲', yearZhi: '辰' });
    expect(ns.some((n) => n.rule === '奴贼临身妻儿必尅')).toBe(true);
  });
  it('r9 引语逐字', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('如立命在子不问主星客星但有水火同垣金木同位虽彼自相战尅与命宫不相干终是窘我室庐祸起萧墙之内也');
    expect(d).toContain('凡论命必殿驾为先假如甲辰生嵗驾在辰金为驾主辰酉立命金为命主若有火罗飞入辰宫乃为害曜破驾必贱人也余仿此');
    expect(d).toContain('如立命戌火主入丑宫躔斗九度又有木躔斗十此谓之向发福必大若火斗十木躔斗九谓之背虽发亦轻');
  });
  it('r10 verdict 诚实声明（破驾泛化）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('全泛化=火罗入年支驾宫');
    expect(d).toContain('异宿照临未装');
  });
  it('r11 yearZhi 接线存续', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('yearZhi: bazi.year.zhi');
  });
  it('r12 15 条规则名齐备', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    for (const r of ['主居退留余曜难救', '母居退留为福不力', '日月争权到底无光', '禄嫌冲破衣食艰难', '母尅于用福力潜消', '煞尅于奴本主自旺', '二母争权姑息太过', '余奴犯主纵吉为凶', '水火相战其势俱败', '四正日月最怕西沉', '安身傍母福禄尤佳', '奴贼临身妻儿必尅', '同室操戈必遭祸变', '飞星破驾终是废人', '相顺相生当观向背']) {
      expect(d).toContain(r);
    }
  });
  it('r13 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2233_erbai4_lock.test.ts', 'utf-8')).toContain('B2233');
    expect(readFileSync('tests/engine/b2234_yin3d_live_recheck169_lock.test.ts', 'utf-8')).toContain('B2234');
  });
  it('r14 台账 B2235（七百九十）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2235（七百九十');
  });
  it('r15 诚实不装登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('「主数遇陷有救不凶」');
    expect(led).toContain('「母若当权」');
    expect(led).toContain('「三元并驾」');
  });
  it('r16 累计 15 条声明', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('累计 15 条');
  });
});
