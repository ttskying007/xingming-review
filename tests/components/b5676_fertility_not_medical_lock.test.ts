/**
 * B5676（复审 §03 八字 / 用户裁定）—— 生育三项是**术数象意指数**，不得写成受孕率/流产率。
 * 引擎侧加语义标注；UI 侧明确"不是概率、不构成医学建议"。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ENG = read('src/engine/children_fertility_engine.ts');
const UI = read('src/components/panels/BaziPanel.tsx');

describe('B5676 · 生育语义', () => {
  it('引擎输出 scoreMeaning，且两个同名类型都标注', () => {
    expect(ENG).toContain("scoreMeaning: 'astrological-symbolic-not-medical' as const");
    expect(ENG).toContain("scoreMeaning?: 'astrological-symbolic-not-medical'");
    expect(ENG).toContain('不是医学概率');
    const TYPES = read('src/engine/types.ts');
    expect(TYPES).toContain("scoreMeaning?: 'astrological-symbolic-not-medical'");
  });

  it('UI：标题与三项措辞改为"象意"，且有"不是受孕率/流产率"的说明', () => {
    expect(UI).toContain('生育象意（术数）');
    expect(UI).toContain('受孕象意');
    expect(UI).toContain('妊娠象意稳定');
    expect(UI).toContain('子息风险象意');
    expect(UI).toContain('不是受孕率/妊娠率/流产率');
    expect(UI).toContain('非医学建议');
  });

  it('反证：旧标签不再作为主标签出现', () => {
    expect(UI).not.toContain('>流产风险信号<');
    expect(UI).not.toContain('⚠ 临床提示与免责');
  });
});
