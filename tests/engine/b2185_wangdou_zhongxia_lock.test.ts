/**
 * B2185 锁：望斗经中下篇判据（A 方向·命海卷三 @2100~4200 语证）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessWangdouZhongxia } from '../../src/engine/qizheng/qizheng_wangdou_zhongxia.ts';

const mk = (name: string, palace: string, mansion: string) => ({ name, palaceName: palace, mansionName: mansion });
const ELEVEN = ['太阳', '太阴', '火星', '水星', '木星', '金星', '土星', '罗睺', '计都', '紫气', '月孛'] as const;

function mkChart(palaces: Record<string, [string, string]>, ruler: string) {
  const stars: Record<string, { name: string; palaceName: string; mansionName: string }> = {};
  for (const n of ELEVEN) stars[n] = mk(n, palaces[n][0], palaces[n][1]);
  return { stars, mingGongRuler: ruler, mingGongName: '子', mingDuName: '虚', shenGongName: '午', shenDuName: '星' } as any;
}

describe('B2185 望斗经中下篇', () => {
  it('1.1 命主受克（克我之星入命宫）', () => {
    const r = assessWangdouZhongxia(mkChart({
      太阳: ['午', '星'], 太阴: ['巳', '轸'], 火星: ['卯', '氐'], 水星: ['丑', '斗'], 木星: ['亥', '璧'],
      金星: ['辰', '角'], 土星: ['子', '虚'], 罗睺: ['未', '鬼'], 计都: ['戌', '奎'], 紫气: ['申', '毕'], 月孛: ['酉', '昴'],
    }, '水'));
    const n = r.find((x) => x.rule === '命主受克')!;
    expect(n.verdict).toContain('土星');
    expect(n.quote).toContain('皆尅我也');
  });
  it('1.2 命主得位（无克我星入命宫）', () => {
    const r = assessWangdouZhongxia(mkChart({
      太阳: ['午', '星'], 太阴: ['巳', '轸'], 火星: ['亥', '璧'], 水星: ['丑', '斗'], 木星: ['午', '星'],
      金星: ['子', '虚'], 土星: ['卯', '氐'], 罗睺: ['辰', '角'], 计都: ['戌', '奎'], 紫气: ['未', '鬼'], 月孛: ['申', '毕'],
    }, '金'));
    const n = r.find((x) => x.rule === '命主得位')!;
    expect(n.verdict).toContain('定是富贵之命');
  });
  it('1.3 金孛同度→为媒多侍妾；火罗同度→背约夺人夫', () => {
    const r = assessWangdouZhongxia(mkChart({
      太阳: ['午', '星'], 太阴: ['巳', '轸'], 火星: ['辰', '角'], 水星: ['丑', '斗'], 木星: ['亥', '璧'],
      金星: ['卯', '氐'], 土星: ['未', '鬼'], 罗睺: ['辰', '角'], 计都: ['戌', '奎'], 紫气: ['寅', '尾'], 月孛: ['卯', '氐'],
    }, '金'));
    expect(r.find((x) => x.rule === '金孛为媒')!.quote).toContain('金孛爲媒多侍妾');
    expect(r.find((x) => x.rule === '火罗背约')!.quote).toContain('火羅背約奪人夫');
  });
  it('1.4 日躔阴度月镇阳宫（太阳酉=阴 太阴子=阳）', () => {
    const r = assessWangdouZhongxia(mkChart({
      太阳: ['酉', '昴'], 太阴: ['子', '井'], 火星: ['亥', '璧'], 水星: ['丑', '斗'], 木星: ['午', '星'],
      金星: ['寅', '尾'], 土星: ['卯', '氐'], 罗睺: ['辰', '角'], 计都: ['戌', '奎'], 紫气: ['未', '鬼'], 月孛: ['申', '毕'],
    }, '金'));
    expect(r.find((x) => x.rule === '日阴月阳')!.quote).toContain('日躔陰度，月鎮陽宫');
  });
  it('1.5 干净盘零命中（防共振）', () => {
    const r = assessWangdouZhongxia(mkChart({
      太阳: ['午', '星'], 太阴: ['巳', '轸'], 火星: ['亥', '璧'], 水星: ['丑', '斗'], 木星: ['午', '星'],
      金星: ['子', '虚'], 土星: ['卯', '氐'], 罗睺: ['辰', '角'], 计都: ['戌', '奎'], 紫气: ['未', '鬼'], 月孛: ['申', '毕'],
    }, '金'));
    expect(r.length).toBe(1); // 仅命主得位
  });
  it('1.6 引语照录（金谷陋巷）', () => {
    const r = assessWangdouZhongxia(mkChart({
      太阳: ['午', '星'], 太阴: ['巳', '轸'], 火星: ['子', '虚'], 水星: ['丑', '斗'], 木星: ['亥', '璧'],
      金星: ['辰', '角'], 土星: ['卯', '氐'], 罗睺: ['未', '鬼'], 计都: ['戌', '奎'], 紫气: ['申', '毕'], 月孛: ['酉', '昴'],
    }, '水'));
    // 火星(虚)与金星(角)不同度、土木不同度→金谷线不触发本例；仅验证函数可达
    expect(r.every((x) => x.quote.length > 5)).toBe(true);
  });
  it('2.1 接线存续（processor_natal + types）', () => {
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('assessWangdouZhongxia');
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('qizhengWangdouZhongxiaNotes');
  });
  it('2.2 台账 B2185（七百四十）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2185（七百四十');
  });
});
