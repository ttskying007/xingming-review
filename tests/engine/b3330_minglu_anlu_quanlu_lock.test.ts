import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns.ts';

/**
 * B3330 — 紫微「明禄暗禄」「权禄逢迎」装机（A 线语证）
 *
 * 语证（《紫微斗数全书》）：
 *  - L5355「禄存与化禄分守在六合宫叫明禄暗禄。」L5344「明禄暗禄位至公卿。」
 *  - L5567「论暗禄格，禄存逢禄主，三合照命是也。在命宫尤妙，为明禄暗禄格。」
 *  - L5406「科命权朝登庸甲第，或权或禄全更佳，为权禄逢迎格。」
 *  - L5420「命宫化科增加声名，迁移宫化权增加地位，化禄也吉，叫权禄逢迎格。」
 */

const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function mk(mingZhi: string, byZhi: Record<string, string[]>, sihua: { lu?: string; quan?: string; ke?: string; ming?: string[] } = {}) {
  const idx = DIZHI.indexOf(mingZhi);
  const palaces = DIZHI.map((d, i) => ({
    index: i, name: i === idx ? '命宫' : `宫${i}`, dizhi: d,
    mainStars: byZhi[d] ?? [], auxStars: [], shaStars: [], miscStars: [],
    sihua: i === idx ? (sihua.ming ?? []) : [], brightness: '庙',
  }));
  return {
    mingGong: idx, shenGong: idx, wuxingJu: 2, nayin: '', mingGanzhi: `甲${mingZhi}`,
    palaces, sihua: { lu: sihua.lu ?? '', quan: sihua.quan ?? '', ke: sihua.ke ?? '', ji: '' },
    daxian: [], score: 0, mingzhuStar: '', shenzhuStar: '', yearGanzhi: '甲子', gender: 'male',
  } as never;
}

const pick = (c: never) =>
  (detectPatterns(c, 'male') as { name: string; level: string; broken: boolean; description: string; interpretation: string }[])
    .filter((p) => ['明禄暗禄', '权禄逢迎'].includes(p.name));

describe('B3330 明禄暗禄 / 权禄逢迎', () => {
  it('锁1：明禄暗禄（六合路径）——禄存子、化禄太阳丑 → 位至公卿', () => {
    const r = pick(mk('子', { 子: ['紫微', '禄存'], 丑: ['太阳'] }, { lu: '太阳' }));
    const h = r.find((p) => p.name === '明禄暗禄');
    expect(h).toBeDefined();
    expect(h!.level).toBe('superior');
    expect(h!.description).toContain('分守六合宫');
    expect(h!.interpretation).toContain('位至公卿');
  });

  it('锁2：明禄暗禄（暗禄路径）——化禄守命+禄存三合照命', () => {
    const r = pick(mk('子', { 子: ['紫微', '太阳'], 辰: ['禄存'] }, { lu: '太阳' }));
    const h = r.find((p) => p.name === '明禄暗禄');
    expect(h).toBeDefined();
    expect(h!.description).toContain('三合照命');
    expect(h!.description).toContain('在命宫尤妙');
  });

  it('锁3：明禄暗禄负例——禄存与化禄既不合六合、化禄也不在命宫', () => {
    // 禄存子、化禄太阳在寅（子寅无六合），且化禄不在命宫、禄存不在命宫三方
    const r = pick(mk('午', { 午: ['紫微'], 子: ['禄存'], 寅: ['太阳'] }, { lu: '太阳' }));
    expect(r.find((p) => p.name === '明禄暗禄')).toBeUndefined();
  });

  it('锁4：权禄逢迎——命宫化科+迁移化权 → superior；仅三方见权 → middle', () => {
    const dui = pick(mk('子', { 子: ['天机'], 午: ['太阴'] }, { ke: '天机', quan: '太阴' }));
    const h1 = dui.find((p) => p.name === '权禄逢迎');
    expect(h1).toBeDefined();
    expect(h1!.level).toBe('superior');
    expect(h1!.description).toContain('迁移宫化权');

    const sanfang = pick(mk('子', { 子: ['天机'], 申: ['太阴'] }, { ke: '天机', quan: '太阴' }));
    const h2 = sanfang.find((p) => p.name === '权禄逢迎');
    expect(h2).toBeDefined();
    expect(h2!.level).toBe('middle');
    expect(h2!.description).toContain('三方见权/禄');
  });

  it('锁5：权禄逢迎负例——命宫无化科不成格', () => {
    const r = pick(mk('子', { 子: ['天机'], 午: ['太阴'] }, { quan: '太阴' }));
    expect(r.find((p) => p.name === '权禄逢迎')).toBeUndefined();
  });

  it('锁6：语料锚——五句原文在位', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf-8');
    expect(corpus).toContain('禄存与化禄分守在六合宫叫明禄暗禄');
    expect(corpus).toContain('明禄暗禄位至公卿');
    expect(corpus).toContain('禄存逢禄主，三合照命是也');
    expect(corpus).toContain('科命权朝登庸甲第，或权或禄全更佳，为权禄逢迎格');
    expect(corpus).toContain('命宫化科增加声名，迁移宫化权增加地位，化禄也吉');
  });
});
