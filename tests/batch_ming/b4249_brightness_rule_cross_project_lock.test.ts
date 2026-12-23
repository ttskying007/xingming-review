/**
 * B4249 —— 批命提示词的「庙陷判定标准」与引擎亮度表对拍
 *
 * 现场（`批命/prompts.ts` 的 PROMPT_ROLE，运行时进 systemInstruction）：
 *   ① `紫微：命宫/官禄宫=庙、财帛宫=旺…`  ← **范畴错误**：亮度由**星曜所落地支**决定，与宫位名无关
 *   ② `天府：命宫/财帛宫=庙…`              ← 同上
 *   ③ `太阳：寅/卯/辰宫=庙…未/申=利…酉/戌=平…亥/子/丑=陷` ← 范畴对，但**数值与引擎不符**
 *      （引擎 太阳：寅旺/卯庙/辰旺、未得/申得、戌不、丑不 —— 六级序 庙旺得利平不陷 被压成五档）
 *   ④ `流年宫：流年数 mod 12 = 流年命宫`     ← 错：流年命宫＝**流年地支所在宫**
 *
 * 后果：AI 会把"太阳在寅"说成庙（盘面是旺）、把紫微/天府的亮度按宫位名硬套，
 * 且流年命宫从"年数取模"起排 ⇒ 流年盘整体错位。都不报错。
 *
 * 本锁：文本侧（错写法不许复活）+ **行为侧**（解析提示词的太阳 12 值，与引擎 BRIGHTNESS_TABLE 逐项比）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { BRIGHTNESS_TABLE } from '../../src/engine/ziwei/ziwei_stars.ts';
import { getBrightness } from '../../src/engine/ziwei/ziwei_engine.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 解析提示词里那条「例（太阳，按地支 子丑寅卯…）」的 12 个亮度值 */
function promptSunValues(): string[] {
  const line = SRC.split('\n').find((l) => l.includes('例（太阳，按地支'));
  if (!line) return [];
  const seg = line.slice(line.indexOf('顺序）：') + '顺序）：'.length);
  return seg.replace(/[；;。\s]/g, '').split(/[、,]/).filter(Boolean);
}

describe('B4249 批命提示词庙陷标准 ↔ 引擎亮度表', () => {
  it('① 范畴错误不许复活：不许按"宫位名"给紫微/天府定庙旺', () => {
    expect(SRC).not.toContain('紫微：命宫/官禄宫=庙');
    expect(SRC).not.toContain('天府：命宫/财帛宫=庙');
    // 必须写明"由所落地支决定"
    expect(SRC).toContain('星曜所落地支');
  });

  it('② 粗分不许复活：「寅/卯/辰宫=庙」这种把 12 支压成 5 档的写法', () => {
    expect(SRC).not.toContain('寅/卯/辰宫=庙');
    expect(SRC).not.toContain('亥/子/丑宫=陷');
  });

  it('③ 流年命宫＝流年地支所在宫（不是"流年数 mod 12"）', () => {
    expect(SRC).not.toContain('流年数 mod 12 = 流年命宫');
    expect(SRC).toContain('流年命宫＝**流年地支所在宫**');
  });

  it('④ 行为侧：提示词里的太阳 12 个亮度值 = 引擎 BRIGHTNESS_TABLE（逐支）', () => {
    const vals = promptSunValues();
    expect(vals.length, '解析不到 12 个亮度值').toBe(12);
    const engine = BRIGHTNESS_TABLE['太阳'];
    const diffs: string[] = [];
    for (let i = 0; i < 12; i++) {
      if (vals[i] !== engine[i]) diffs.push(`${ZHI[i]}: 引擎=${engine[i]} 提示词=${vals[i]}`);
    }
    expect(diffs, `太阳亮度不一致：${diffs.join('；')}`).toEqual([]);
  });

  it('⑤ 行为侧交叉验证：getBrightness 与表逐支一致（防"表改了读取没改"）', () => {
    for (let i = 0; i < 12; i++) {
      expect(getBrightness('太阳', i)).toBe(BRIGHTNESS_TABLE['太阳'][i]);
    }
  });

  it('⑥ 反证：把提示词的"寅"改回"庙"，上面的逐支对拍必须红', () => {
    const vals = promptSunValues();
    const bad = [...vals];
    const yiIdx = ZHI.indexOf('寅');
    bad[yiIdx] = '庙'; // 旧写法：寅/卯/辰都是庙
    const diffs = ZHI.map((z, i) => (bad[i] !== BRIGHTNESS_TABLE['太阳'][i] ? z : null)).filter(Boolean);
    expect(diffs).toEqual(['寅']);
  });
});
