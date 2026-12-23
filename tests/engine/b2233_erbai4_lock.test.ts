/**
 * B2233 锁：二百字真经续装第四批（L1805-L1812）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessErbaiZhenjing } from '../../src/engine/qizheng/qizheng_erbai_zhenjing';
import type { StarPosition } from '../../src/engine/types';

const sp = (name: string, palace: string): StarPosition => ({
  name, longitude: 0, speed: 0.5, isRetrograde: false,
  palaceIndex: 0, palaceName: palace, mansionName: '危', mansionDegree: 1,
  mansionDegreeIn宿: 1, brightness: '明',
});

describe('B2233 二百字真经续装第四批', () => {
  it('r1 四正日月西沉：太阳在酉', () => {
    const s = { 太阳: sp('太阳', '酉'), 太阴: sp('太阴', '子') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '太阳', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '四正日月最怕西沉')).toBe(true);
  });
  it('r2 负例：日在子不注记', () => {
    const s = { 太阳: sp('太阳', '子') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '太阳', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '四正日月最怕西沉')).toHaveLength(0);
  });
  it('r3 安身傍母：土命火星与太阴同宫', () => {
    const s = { 土星: sp('土星', '子'), 火星: sp('火星', '丑'), 太阴: sp('太阴', '丑') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '安身傍母福禄尤佳')).toBe(true);
  });
  it('r4 负例：母星与太阴异宫', () => {
    const s = { 土星: sp('土星', '子'), 火星: sp('火星', '卯'), 太阴: sp('太阴', '丑') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '土星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '安身傍母福禄尤佳')).toHaveLength(0);
  });
  it('r5 奴贼临身：木命紫气与太阴同宫', () => {
    const s = { 木星: sp('木星', '子'), 紫气: sp('紫气', '丑'), 太阴: sp('太阴', '丑') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '奴贼临身妻儿必尅')).toBe(true);
  });
  it('r6 负例：紫气与太阴异宫', () => {
    const s = { 木星: sp('木星', '子'), 紫气: sp('紫气', '卯'), 太阴: sp('太阴', '丑') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.filter((n) => n.rule === '奴贼临身妻儿必尅')).toHaveLength(0);
  });
  it('r7 余奴犯主与奴贼临身互不混淆', () => {
    const s = { 木星: sp('木星', '子'), 紫气: sp('紫气', '子') };
    const ns = assessErbaiZhenjing({ stars: s, mingDuRuler: '木星', isDaytime: true, mingGongName: '子', yearGan: '甲' });
    expect(ns.some((n) => n.rule === '余奴犯主纵吉为凶')).toBe(true);
    expect(ns.filter((n) => n.rule === '奴贼临身妻儿必尅')).toHaveLength(0);
  });
  it('r8 引语逐字', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('如子午卯酉四正之地为日月之垣独酉为西沉之地若日月居其上终无显达');
    expect(d).toContain('如土为命主火为土母月火同宫不以伤身论又如命在辰金为主土为母身与土同行不以蚀月论乃富贵格局');
    expect(d).toContain('如寅亥木为主炁为奴星若炁与月同行或傍其人必孤又如子丑土为主计为奴若计与月同行或傍其人必受刑伤不然必夭余仿此');
  });
  it('r9 12 条规则名齐备', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    for (const r of ['主居退留余曜难救', '母居退留为福不力', '日月争权到底无光', '禄嫌冲破衣食艰难', '母尅于用福力潜消', '煞尅于奴本主自旺', '二母争权姑息太过', '余奴犯主纵吉为凶', '水火相战其势俱败', '四正日月最怕西沉', '安身傍母福禄尤佳', '奴贼临身妻儿必尅']) {
      expect(d).toContain(r);
    }
  });
  it('r10 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2231_erbai3_lock.test.ts', 'utf-8')).toContain('B2231');
    expect(readFileSync('tests/engine/b2232_yin3d_live_recheck168_lock.test.ts', 'utf-8')).toContain('B2232');
  });
  it('r11 接线存续', () => {
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('qizhengErbaiNotes');
  });
  it('r12 台账 B2233（七百八十八）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2233（七百八十八');
  });
  it('r13 诚实不装登记（独阳/行限域）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('「独阳不生孤阴不成」');
    expect(led).toContain('「母主无权」');
  });
  it('r14 累计 12 条声明', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('二百字真经累计 12 条');
  });
  it('r15 前批引擎存续', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('QUOTE_YUNU');
    expect(d).toContain('QUOTE_SHUIHUO');
  });
});
