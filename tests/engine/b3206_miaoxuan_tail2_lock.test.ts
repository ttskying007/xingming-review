import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  getMiaoxuanGeju,
  matchMiaoxuanGeju,
  MIAOXUAN_COUPLETS,
} from '../../src/engine/bazi/bazi_miaoxuan_geju';

/**
 * B3206 锁：兰台妙选补收第二批四格（龙居沧海/云凝薄露/墨池泉涌/绿绕红围）
 * 源起：B3205 望斗经尾段对拍 12 MISS 余量（判据可计算 4 格）；妙选正字语证 lantai_miaoxuan.txt。
 * 登记不装（判据模糊域）：三奇逢德二德星独立校验/拔茅连茹递生句/异香满路/棣萼芬芳/三台驿马/会同帝阙（B3205 已登记）。
 * 至此望斗经尾段对拍 12 MISS 全域三态闭环（8 装 4 登记不装）。
 */

describe('B3206 兰台妙选补收第二批四格锁', () => {
  it('四格条目在库+语证直录妙选原文', () => {
    const geju = ['龙居沧海', '云凝薄露', '墨池泉涌', '绿绕红围'].map((n) => getMiaoxuanGeju(n));
    for (const g of geju) expect(g).not.toBeNull();
    expect(geju[0]!.miaoxuanRaw).toContain('辰生人得壬戌癸亥，乃合此格');
    expect(geju[0]!.miaoxuanRaw).toContain('惟冬生妙');
    expect(geju[1]!.miaoxuanRaw).toContain('丙午丁未人居冬月，是为霜露');
    expect(geju[2]!.miaoxuanRaw).toContain('墨池，癸巳是也');
    expect(geju[3]!.miaoxuanRaw).toContain('柳乃壬午癸未杨柳也');
  });

  it('couplet 全表包含四格纲句（完整性）', () => {
    expect(MIAOXUAN_COUPLETS).toContain('龙居沧海，早得路于青云');
    expect(MIAOXUAN_COUPLETS).toContain('云凝薄露，逢寅卯而方荣');
    expect(MIAOXUAN_COUPLETS).toContain('墨池泉涌，而器识渊源');
    expect(MIAOXUAN_COUPLETS).toContain('最奇者，绿绕红围');
  });

  it('龙居沧海：辰年+壬戌+冬月触达；非冬月（伏藏无用）不触', () => {
    const hit = matchMiaoxuanGeju(['丙辰', '庚子', '壬戌', '甲寅'], '子');
    expect(hit.map((h) => h.name)).toContain('龙居沧海');
    const miss = matchMiaoxuanGeju(['丙辰', '甲午', '壬戌', '甲寅'], '午');
    expect(miss.map((h) => h.name)).not.toContain('龙居沧海');
  });

  it('云凝薄露：丙午年+冬月+日时见寅卯触达；无寅卯不触', () => {
    const hit = matchMiaoxuanGeju(['丙午', '庚子', '甲寅', '乙丑'], '子');
    expect(hit.map((h) => h.name)).toContain('云凝薄露');
    const miss = matchMiaoxuanGeju(['丙午', '庚子', '壬申', '乙丑'], '子');
    expect(miss.map((h) => h.name)).not.toContain('云凝薄露');
  });

  it('墨池泉涌：金命+癸巳触达；非金命不触', () => {
    const hit = matchMiaoxuanGeju(['甲子', '丁亥', '癸巳', '甲子'], '亥');
    expect(hit.map((h) => h.name)).toContain('墨池泉涌');
    const miss = matchMiaoxuanGeju(['甲戌', '丁亥', '癸巳', '甲子'], '亥');
    expect(miss.map((h) => h.name)).not.toContain('墨池泉涌');
  });

  it('绿绕红围：年时壬午/癸未+月日纳音木触达；月日非木不触', () => {
    const hit = matchMiaoxuanGeju(['壬午', '庚申', '辛酉', '癸未'], '申');
    expect(hit.map((h) => h.name)).toContain('绿绕红围');
    const miss = matchMiaoxuanGeju(['壬午', '丙子', '辛酉', '癸未'], '子');
    expect(miss.map((h) => h.name)).not.toContain('绿绕红围');
  });

  it('总数 131 且 B3205 四格不回退（源码负断言沿用）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_miaoxuan_geju.ts'), 'utf-8');
    for (const name of ['三奇逢德', '拔茅连茹', '月白风清', '寒谷回春', '龙居沧海', '云凝薄露', '墨池泉涌', '绿绕红围']) {
      expect(src).toContain(`name: '${name}'`);
    }
    expect(MIAOXUAN_COUPLETS.length).toBe(131);
  });

  it('妙选正字语料含四格语证（锁语料锚）', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/lantai_miaoxuan.txt'), 'utf-8');
    expect(corpus).toContain('龙居沧海，早得路于青云');
    expect(corpus).toContain('云凝薄露，逢寅卯而方荣');
    expect(corpus).toContain('墨池泉涌');
    expect(corpus).toContain('绿绕红围');
  });
});
