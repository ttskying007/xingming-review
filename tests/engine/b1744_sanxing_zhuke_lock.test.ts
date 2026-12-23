/**
 * B1744 三刑主客刑入锁测试（《三命通会》卷二 论三刑 L477）
 * 「以年为主月日时为客：主刑客刑得入为贵；客来刑主刑得入即贱」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  SANXING_DIRECTION,
  ZIXING_BRANCHES,
  assessSanxingZhuke,
  assessSanxingZhukePillars,
} from '../../src/engine/bazi/bazi_sanxing_zhuke.ts';

describe('B1744 三刑主客刑入', () => {
  it('方向表完备：8 个有序刑对 + 自刑四位（原例锚）', () => {
    // 原文锚：丑刑戌（L477 假令）、子刑卯（无礼）、寅刑巳（L481 寅刑巳巳为刑下）
    expect(SANXING_DIRECTION['丑']).toBe('戌');
    expect(SANXING_DIRECTION['戌']).toBe('未');
    expect(SANXING_DIRECTION['未']).toBe('丑');
    expect(SANXING_DIRECTION['子']).toBe('卯');
    expect(SANXING_DIRECTION['寅']).toBe('巳');
    expect(SANXING_DIRECTION['巳']).toBe('申');
    expect(SANXING_DIRECTION['申']).toBe('寅');
    expect(Object.keys(SANXING_DIRECTION).length).toBe(7);
    expect(ZIXING_BRANCHES).toEqual(['辰', '午', '酉', '亥']);
  });

  it('主刑客：年支丑，月支戌 → 刑得入为贵注记', () => {
    const r = assessSanxingZhuke('丑', ['戌', '子', '午']);
    expect(r.hit).toBe(true);
    expect(r.masterXingKe).toEqual(['戌']);
    expect(r.keXingMaster).toEqual([]);
    expect(r.detail).toContain('主刑客');
    expect(r.detail).toContain('刑得入为贵');
  });

  it('客刑主：年支未，月支戌 → 戌刑未即贱注记（可双向并存）', () => {
    const r = assessSanxingZhuke('未', ['戌', '寅', '巳']);
    expect(r.keXingMaster).toEqual(['戌']);
    expect(r.detail).toContain('客来刑主');
    expect(r.detail).toContain('刑得入者即贱');
    // 未刑丑不在此例（无丑）→ 主刑客空
    expect(r.masterXingKe).toEqual([]);
  });

  it('双向并存：年支丑，月支戌（主刑客）+ 时支未（丑刑未? 否；未刑丑=客刑主）', () => {
    // 丑刑戌=主刑客；未刑丑=客刑主 → 双注记
    const r = assessSanxingZhuke('丑', ['戌', '午', '未']);
    expect(r.masterXingKe).toEqual(['戌']);
    expect(r.keXingMaster).toEqual(['未']);
  });

  it('自刑：年支辰，日支辰 → 自刑注记', () => {
    const r = assessSanxingZhuke('辰', ['子', '辰', '午']);
    expect(r.masterZixing).toBe(true);
    expect(r.detail).toContain('自刑');
  });

  it('无刑负例 → hit=false detail 空', () => {
    const r = assessSanxingZhuke('卯', ['午', '酉', '亥']); // 卯不在方向表；客午酉亥均不刑卯
    expect(r.hit).toBe(false);
    expect(r.detail).toBe('');
  });

  it('四柱便捷入口：柱字符串取支', () => {
    const r = assessSanxingZhukePillars(['甲子', '丙寅', '戊申', '庚寅']);
    // 子刑卯不在四支中 → 无主刑客；寅刑巳不在 → 无客刑主
    expect(r.hit).toBe(false);
    const r2 = assessSanxingZhukePillars(['庚子', '壬卯', '甲辰', '丙寅']);
    expect(r2.masterXingKe).toEqual(['卯']);
  });

  it('接线锁：comprehensive_report 注入 B1744 主客刑入', () => {
    const src = readFileSync(
      new URL('../../src/engine/bazi/bazi_comprehensive_report.ts', import.meta.url),
      'utf-8',
    );
    expect(src).toContain("from './bazi_sanxing_zhuke.ts'");
    expect(src).toContain('assessSanxingZhuke(');
    expect(src).toContain('B1744');
  });

  it('诚实登记锁：吉凶条件论/先论太岁/玉井刑用/冲击双向 未实装', () => {
    const mod = readFileSync(
      new URL('../../src/engine/bazi/bazi_sanxing_zhuke.ts', import.meta.url),
      'utf-8',
    );
    for (const kw of ['吉凶条件论', '先论太岁', '玉井', '冲击']) {
      expect(mod).toContain(kw); // 登记在注释中
    }
    // 输出不含吉凶估值（只注记主客贵贱原文）
    const r = assessSanxingZhuke('丑', ['戌', '子', '午']);
    expect(r.detail).not.toContain('大凶');
    expect(r.detail).not.toContain('必死');
  });
});
