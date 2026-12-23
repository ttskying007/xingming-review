/**
 * B2217 锁：星学大成令星从阳/侵阳
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessDeling } from '../../src/engine/qizheng/qizheng_deling';
import type { StarPosition } from '../../src/engine/types';

const mk = (name: string, palace: string, lon: number, retro = false) =>
  ({ name, palaceName: palace, longitude: lon, isRetrograde: retro } as unknown as StarPosition);
const base = { isDaytime: true, mingGongName: '卯', bazi: { month: { zhi: '卯' } } as any };
const ling = (ns: { rule: string }[]) => ns.filter((n) => n.rule.startsWith('令星')).map((n) => n.rule);

describe('B2217 令星从阳/侵阳', () => {
  it('r1 春木星顺行同太阳宫 → 令星从阳', () => {
    expect(ling(assessDeling({ ...base, stars: { 太阳: mk('太阳', '戌', 270), 木星: mk('木星', '戌', 272) } }))).toEqual(['令星从阳']);
  });
  it('r2 春木星逆行同宫 → 令星侵阳', () => {
    expect(ling(assessDeling({ ...base, stars: { 太阳: mk('太阳', '戌', 270), 木星: mk('木星', '戌', 272, true) } }))).toEqual(['令星侵阳']);
  });
  it('r3 距太阳 20 度异宫 → 无从阳注记', () => {
    expect(ling(assessDeling({ ...base, stars: { 太阳: mk('太阳', '戌', 270), 木星: mk('木星', '酉', 250) } }))).toHaveLength(0);
  });
  it('r4 夏火星十度内异宫顺行 → 从阳（十度口径）', () => {
    const ns = assessDeling({ isDaytime: true, mingGongName: '卯', bazi: { month: { zhi: '午' } } as any, stars: { 太阳: mk('太阳', '戌', 270), 火星: mk('火星', '酉', 278) } });
    expect(ling(ns)).toEqual(['令星从阳']);
  });
  it('r5 无太阳 → 无从阳注记', () => {
    expect(ling(assessDeling({ ...base, stars: { 木星: mk('木星', '戌', 272) } }))).toHaveLength(0);
  });
  it('r6 秋金星逆行十度内 → 侵阳', () => {
    const ns = assessDeling({ isDaytime: true, mingGongName: '卯', bazi: { month: { zhi: '酉' } } as any, stars: { 太阳: mk('太阳', '戌', 270), 金星: mk('金星', '戌', 275, true) } });
    expect(ling(ns)).toEqual(['令星侵阳']);
  });
  it('r7 引语逐字（尾段）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_deling.ts', 'utf-8');
    expect(d).toContain('令星从阳顺则吉为賛助恊翊之星逆则凶为防扈飞扬之宿');
    expect(d).toContain('远在十度不为尅夺'.replace('远', '逺'));
    expect(d).toContain('五星犯殿伤宿即尅夺之星也主为人行所不为之事亦受人所不受之祸万万必中');
  });
  it('r8 前批四季判据存续', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_deling.ts', 'utf-8');
    expect(d).toContain('金土参差逆乱');
    expect(d).toContain('冬水夜见孤寒');
  });
  it('r9 台账 B2217（七百七十二）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2217（七百七十二');
  });
});
