/**
 * B492 八字格局破格维度对拍（P2 待办收口：台账 L73/74）
 *
 * 权威依据：
 * - 《千里命稿》「八格之破坏：正官为格（一）见伤官而无印（二）遇刑冲破害（三）杀来混杂」
 * - 《渊海子平》「如时干逢杀，乃官杀混杂。盖四柱有刑冲破害，皆未为吉」
 * - 《命理正宗》「官星正气、忌见刑冲」
 * - 《子平真诠》李参政命「庚金混杂，乙以合之，合煞留官，是杂煞而取清」——混杂逢合不破
 * 旧码破格仅「伤官透干」一条（且不看印护），刑冲/混杂维度整体缺失。
 */
import { describe, it, expect } from 'vitest';
import { detectBaziPatterns } from '../../src/engine/bazi/bazi_patterns';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

/** 合成盘：月支酉（甲日正官格本气） */
function mkChart(o: Partial<{ y: string; m: string; d: string; h: string; yz: string; dz: string; hz: string }>): BaziChart {
  return {
    year: { gan: o.y ?? '戊', zhi: o.yz ?? '子' },
    month: { gan: o.m ?? '戊', zhi: '酉' },  // 月干戊=偏财，避免默认透印自护干扰伤官/混杂用例
    day: { gan: o.d ?? '甲', zhi: o.dz ?? '辰' },
    hour: { gan: o.h ?? '甲', zhi: o.hz ?? '戌' },
  } as unknown as BaziChart;
}
const EMPTY_SCORING = { tenGodScores: {}, xiElements: [], jiElements: [], geJuName: '' } as never;

function hasBreak(patterns: { patternName: string; confidence: number; details: string }[], name: string): boolean {
  const p = patterns.find(x => x.patternName === name);
  return p != null && p.confidence < 1 && /破格/.test(p.details);
}

describe('B492: 正官格破格三维度（《千里命稿》八格破坏）', () => {
  it('伤官透干且无印 → 破；有印透 → 印护官不破（见伤官而无印）', () => {
    const broken = detectBaziPatterns(mkChart({ h: '丁' }), EMPTY_SCORING); // 丁=甲日伤官
    const withYin = detectBaziPatterns(mkChart({ h: '丁', y: '癸' }), EMPTY_SCORING); // 癸=正印
    expect(hasBreak(broken, '正官格')).toBe(true);
    expect(hasBreak(withYin, '正官格')).toBe(false);
  });

  it('杀来混杂 → 破；乙透合杀（庚）留官 → 不破（真诠李参政命口径）', () => {
    const mixed = detectBaziPatterns(mkChart({ h: '庚' }), EMPTY_SCORING); // 庚=七杀
    const heQing = detectBaziPatterns(mkChart({ h: '庚', y: '乙' }), EMPTY_SCORING); // 乙合庚
    expect(hasBreak(mixed, '正官格')).toBe(true);
    expect(hasBreak(heQing, '正官格')).toBe(false);
  });

  it('月令提纲被冲（卯冲酉）→ 破；无刑冲不破（官星正气忌见刑冲）', () => {
    const chong = detectBaziPatterns(mkChart({ yz: '卯' }), EMPTY_SCORING);
    const clean = detectBaziPatterns(mkChart({ yz: '子' }), EMPTY_SCORING);
    expect(hasBreak(chong, '正官格')).toBe(true);
    expect(hasBreak(clean, '正官格')).toBe(false);
  });

  it('提纲被刑（月支巳+庚透取七杀格，时支寅 → 寅巳相刑）→ 破', () => {
    // 甲日巳月：本气丙=食神，但庚透中气 → 依「透干取格」取七杀格；时支寅与月支巳互刑
    const chart = {
      year: { gan: '戊', zhi: '子' },
      month: { gan: '戊', zhi: '巳' },
      day: { gan: '甲', zhi: '辰' },
      hour: { gan: '庚', zhi: '寅' },
    } as unknown as BaziChart;
    const r = detectBaziPatterns(chart, EMPTY_SCORING);
    expect(hasBreak(r, '七杀格')).toBe(true);
  });
});

describe('B493: 八格破坏其余四格（千里命稿条款补全）', () => {
  const S = (over: Record<string, unknown> = {}) =>
    ({ tenGodScores: {}, wangshuaiLevel: '中和', ...over } as never);
  const chart = (p: { yz: string; mz: string; y?: string; h?: string; hz?: string }) => ({
    year: { gan: p.y ?? '戊', zhi: p.yz },
    month: { gan: '戊', zhi: p.mz },
    day: { gan: '甲', zhi: '辰' },
    hour: { gan: p.h ?? '甲', zhi: p.hz ?? '戌' },
  }) as unknown as BaziChart;

  it('正财格（月支丑本气己）：年支未冲提纲 → 破；子年不冲不破', () => {
    const chong = detectBaziPatterns(chart({ yz: '未', mz: '丑' }), S());
    const clean = detectBaziPatterns(chart({ yz: '子', mz: '丑', hz: '子' }), S());
    expect(hasBreak(chong, '正财格')).toBe(true);
    expect(hasBreak(clean, '正财格')).toBe(false);
  });

  it('伤官格（月支午本气丁）：年支子冲提纲 → 破；无冲不破', () => {
    const chong = detectBaziPatterns(chart({ yz: '子', mz: '午' }), S());
    const clean = detectBaziPatterns(chart({ yz: '酉', mz: '午' }), S());
    expect(hasBreak(chong, '伤官格')).toBe(true);
    expect(hasBreak(clean, '伤官格')).toBe(false);
  });

  it('食神格（月支巳本气丙透）：日干弱而露杀（庚透）→ 破；中和不破', () => {
    // 丙（本气）与庚（中气）都透 → 本气优先取食神格；庚=七杀透即「露杀」
    const weak = detectBaziPatterns(chart({ yz: '子', mz: '巳', y: '庚', h: '丙' }), S({ wangshuaiLevel: '极弱' }));
    const mid = detectBaziPatterns(chart({ yz: '子', mz: '巳', y: '庚', h: '丙' }), S({ wangshuaiLevel: '中和' }));
    expect(hasBreak(weak, '食神格')).toBe(true);
    expect(hasBreak(mid, '食神格')).toBe(false);
  });
});

describe('B497: 破格原因透传（breakReasons 诚信化审计标注）', () => {
  const S2 = (over: Record<string, unknown> = {}) =>
    ({ tenGodScores: {}, wangshuaiLevel: '中和', ...over } as never);
  const chart = (p: { yz: string; mz: string; y?: string; h?: string; hz?: string }) => ({
    year: { gan: p.y ?? '戊', zhi: p.yz },
    month: { gan: '戊', zhi: p.mz },
    day: { gan: '甲', zhi: '辰' },
    hour: { gan: p.h ?? '甲', zhi: p.hz ?? '戌' },
  }) as unknown as BaziChart;

  it('正财格冲提纲盘：breakReasons 含「提纲被刑冲」具体描述', () => {
    const r = detectBaziPatterns(chart({ yz: '未', mz: '丑' }), S2());
    const p = r.find((x) => x.patternName === '正财格');
    expect(p).toBeTruthy();
    expect(p!.breakReasons?.length).toBeGreaterThan(0);
    expect(p!.breakReasons!.join(';')).toContain('提纲被刑冲');
  });

  it('clean 盘：breakReasons 为 undefined', () => {
    const r = detectBaziPatterns(chart({ yz: '子', mz: '丑', hz: '子' }), S2());
    const p = r.find((x) => x.patternName === '正财格');
    expect(p).toBeTruthy();
    expect(p!.breakReasons).toBeUndefined();
  });
});

describe('B498: 从格真从根判定收紧（《滴天髓》「无地人元绝无一毫生扶」）', () => {
  const S3 = (over: Record<string, unknown> = {}) =>
    ({ tenGodScores: {}, wangshuaiLevel: '极弱', wangshuaiScore: 15, ...over } as never);
  const chart = (p: { yz: string; mz: string; y?: string; h?: string; hz?: string; dz?: string }) => ({
    year: { gan: p.y ?? '戊', zhi: p.yz },
    month: { gan: '戊', zhi: p.mz },
    day: { gan: '甲', zhi: p.dz ?? '辰' },
    hour: { gan: p.h ?? '甲', zhi: p.hz ?? '戌' },
  }) as unknown as BaziChart;

  it('甲日主日支辰（余气乙=一毫生扶）：从财格不成', () => {
    // 丑月本气己=正财；四柱土重（戊/戊/未/丑），日支辰中乙木余气生扶甲木
    const r = detectBaziPatterns(chart({ yz: '未', mz: '丑' }), S3());
    expect(r.some((x) => x.patternName === '从财格')).toBe(false);
  });

  it('甲日主日支戌（余气辛金，无木根）：从财结构可成（其余条件满足时）', () => {
    // 全干支无水无木（戊戊庚+丑戌戌酉；未/辰藏乙不可用），财星土 6 见
    const r = detectBaziPatterns(chart({ yz: '酉', mz: '丑', y: '戊', h: '庚', dz: '戌', hz: '戌' }), S3());
    expect(r.some((x) => x.patternName === '从财格')).toBe(true);
  });
});

describe('B499: 化格真化三要件（《滴天髓·化象》逐字语证）', () => {
  const S4 = { tenGodScores: {}, wangshuaiLevel: '中和', wangshuaiScore: 50 } as never;

  it('丁壬寅月（春月得令）+年支辰（得龙）→ 化木格成立', () => {
    const c = {
      year: { gan: '戊', zhi: '辰' }, month: { gan: '壬', zhi: '寅' },
      day: { gan: '丁', zhi: '卯' }, hour: { gan: '庚', zhi: '戌' },
    } as unknown as BaziChart;
    expect(detectBaziPatterns(c, S4).some((x) => x.patternName === '丁壬化木格')).toBe(true);
  });

  it('同盘无辰（年支子）→ 不成立（「又得龙以运之，此为真化矣」）', () => {
    const c = {
      year: { gan: '戊', zhi: '子' }, month: { gan: '壬', zhi: '寅' },
      day: { gan: '丁', zhi: '卯' }, hour: { gan: '庚', zhi: '戌' },
    } as unknown as BaziChart;
    expect(detectBaziPatterns(c, S4).some((x) => x.patternName === '丁壬化木格')).toBe(false);
  });

  it('时干再透壬（两壬争一丁）→ 争合妒合不化（confidence 0.4 + breakReasons）', () => {
    const c = {
      year: { gan: '戊', zhi: '辰' }, month: { gan: '壬', zhi: '寅' },
      day: { gan: '丁', zhi: '卯' }, hour: { gan: '壬', zhi: '戌' },
    } as unknown as BaziChart;
    const p = detectBaziPatterns(c, S4).find((x) => x.patternName === '丁壬化木格');
    expect(p).toBeTruthy();
    expect(p!.confidence).toBeLessThan(0.5);
    expect(p!.breakReasons!.join(';')).toContain('争合');
  });

  it('乙庚戌月（季月补齐：秋月=申酉戌）+辰 → 化金格成立', () => {
    const c = {
      year: { gan: '戊', zhi: '辰' }, month: { gan: '庚', zhi: '戌' },
      day: { gan: '乙', zhi: '酉' }, hour: { gan: '癸', zhi: '丑' },
    } as unknown as BaziChart;
    expect(detectBaziPatterns(c, S4).some((x) => x.patternName === '乙庚化金格')).toBe(true);
  });
});
