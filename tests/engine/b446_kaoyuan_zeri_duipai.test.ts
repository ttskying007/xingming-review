/**
 * B446 — 《御定星历考原》四库本逐字实装守门（择日神煞权威总纲）
 *
 * 来源：docs/gj/txt/xingli_kaoyuan.txt（殆知阁/CTP）
 * 覆盖：天德/天德合/月德/月德合/月破/岁杀劫杀灾杀（三煞）/建除/黄黑二道/天乙贵人
 * 防臆造：每条 text 逐字命中本地原文（无效字节按 U+FFFD 归一化后比对）。
 * 去重声明：天赦/岁破原文已在 zr_xj_*（协纪辨方书同源引文）覆盖，不重复收录。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { zeriPassages } from '../../src/engine/classics/zeri_passages';

const RAW = readFileSync(path.resolve(process.cwd(), 'docs/gj/txt/xingli_kaoyuan.txt'));
// 无效字节 → U+FFFD（与提取侧一致）；去除换行（提取侧已拼接换行，两侧同归一化）
const SRC = RAW.toString('utf-8').replace(/[\r\n]/g, '');

const KY = zeriPassages.filter(p => p.source === '御定星历考原');

describe('B446 御定星历考原 择日条文实装', () => {
  it('条目结构：恰 9 条 zr_ky_*，均 verified_original、system zeri、ID 唯一', () => {
    expect(KY.length).toBe(9);
    expect(new Set(KY.map(p => p.id)).size).toBe(9);
    for (const p of KY) {
      expect(p.id.startsWith('zr_ky_')).toBe(true);
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.system).toBe('zeri');
      expect(p.text.length).toBeGreaterThan(12);
    }
  });

  it('防臆造：每条 text 逐字命中考原原文', () => {
    for (const p of KY) {
      expect(SRC.includes(p.text)).toBe(true);
    }
  });

  it('覆盖锚点：天德月例/月德丙甲壬庚/三杀方向/建除总纲/黄黑起法/贵人歌', () => {
    const byId = new Map(KY.map(p => [p.id, p]));
    expect(byId.get('zr_ky_001')!.text).toContain('正月丁二月坤三月壬');
    expect(byId.get('zr_ky_003')!.text).toContain('正五九月在丙二六十月在甲');
    expect(byId.get('zr_ky_004')!.text).toContain('正五九月在辛');
    expect(byId.get('zr_ky_006')!.text).toContain('寅午戌嵗在亥');
    expect(byId.get('zr_ky_007')!.text).toContain('建为歳君为元神');
    expect(byId.get('zr_ky_008')!.text).toContain('寅申青龙起子');
    expect(byId.get('zr_ky_009')!.text).toContain('甲戊庚牛羊');
    expect(byId.get('zr_ky_009')!.text.endsWith('此是贵人方')).toBe(true);
  });

  it('去重：9 条文本与全库其余条文无逐字重复', () => {
    const others = zeriPassages.filter(p => p.source !== '御定星历考原').map(p => p.text);
    for (const p of KY) {
      expect(others.includes(p.text)).toBe(false);
    }
  });
});
