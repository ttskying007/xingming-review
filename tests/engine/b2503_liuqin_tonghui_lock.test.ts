/** B2503 锁：三命通会《论六亲》章语证实装
 *
 * 判据直录：女命取用（我生为子/克我为夫/生我夫为姑/克我姑为公）；男取克干为嗣（官杀子女星）；
 * 宫位四柱（年祖/月父母/日妻/时子）；父母星居地（长生旺库禄马贵人=福寿 vs 空刑克煞=贫薄刑夭）；
 * 夫妇和鸣（阴见阳/阳见阴=和鸣，同阳同阴=无情）。
 * 异说登记：「食神为子/伤官为女」（或曰）与官杀取用并存不混判。
 * 诚实不装：十干六亲变化全表（依赖合化全链）；命例推演。
 */
import { describe, it, expect } from 'vitest';
import { assessLiuqinTonghui } from '../../src/engine/bazi/bazi_liuqin_tonghui';
import { readFileSync } from 'node:fs';

const P = (gz: string) => ({ gan: gz[0], zhi: gz[1] });

describe('B2503 论六亲章锁', () => {
  it('锁1 女命：夫星取用+姑公取用+夫妇和鸣（甲日女例：夫星金行、姑土行/公金行）', () => {
    const r = assessLiuqinTonghui([P('甲戌'), P('癸酉'), P('甲寅'), P('庚午')], 'female');
    expect(r.find((x) => x.item === '夫星取用')).toBeTruthy();
    const gu = r.find((x) => x.item === '姑/公取用');
    expect(gu).toBeTruthy();
    expect(gu!.detail).toContain('夫星属金');
    const he = r.find((x) => x.item === '夫妇和鸣');
    expect(he, JSON.stringify(r)).toBeTruthy();
    expect(['和鸣', '无情'].some((k) => he!.verdict.includes(k))).toBe(true); // 判据在案即可（具体阴阳组合见锁2）
  });

  it('锁2 阳见阳=无情（甲日女+庚夫星透）', () => {
    const r = assessLiuqinTonghui([P('甲戌'), P('癸酉'), P('甲寅'), P('庚午')], 'female');
    const he = r.find((x) => x.item === '夫妇和鸣');
    expect(he!.verdict).toContain('无情');
  });

  it('锁3 男命子女星取用+异说登记恒在', () => {
    const r = assessLiuqinTonghui([P('甲戌'), P('癸酉'), P('甲寅'), P('庚午')], 'male');
    const zi = r.find((x) => x.item === '子女星取用');
    expect(zi!.verdict).toContain('克干为嗣');
    expect(r.find((x) => x.item === '子女星异说登记')).toBeTruthy();
  });

  it('锁4 宫位四柱配属+父母星居地在案；runner 接线', () => {
    const r = assessLiuqinTonghui([P('甲戌'), P('癸酉'), P('甲寅'), P('庚午')], 'male');
    expect(r.find((x) => x.item === '宫位四柱配属')).toBeTruthy();
    const fu = r.find((x) => x.item === '父母星居地');
    expect(fu).toBeTruthy();
    const g = readFileSync('src/engine/bazi/bazi_liuqin_tonghui.ts', 'utf-8');
    expect(g).toContain('克我姑者为公');
    const run = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
    expect(run).toContain('assessLiuqinTonghui');
    expect(run).toContain('liuqinTonghuiNotes');
  });
});

describe('B2504 论六亲章前端接线锁', () => {
  it('锁5 FullXMSYReport 顶层字段+processor 透传+BaziPanel 组在案', () => {
    const types = readFileSync('src/engine/types.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(types).toContain('liuqinTonghuiNotes?');
    const proc = readFileSync('src/engine/processor.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(proc).toContain('liuqinTonghuiNotes');
    const panel = readFileSync('src/components/panels/BaziPanel.tsx', 'utf-8').replace(/\r\n/g, '\n');
    expect(panel).toContain('论六亲（三命通会）');
    expect(panel).toContain('liuqinTonghuiNotes?.map');
  });
});
