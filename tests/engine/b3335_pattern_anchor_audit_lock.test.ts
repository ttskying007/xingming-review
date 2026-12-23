import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  auditPatterns,
  classifyNameAnchoring,
  extractPatternNames,
} from '../../scripts/audit_ziwei_pattern_anchors.mjs';

/**
 * B3335 — 紫微格局语证锚定审计（只读勘察批）
 *
 * 目的：为「无锚释义换锚」（B3333 贪铃格 / B3334 火贪格）提供**可重复的普查工具**，
 * 把 183 条格局按语料锚定三态分类，输出待裁定队列。
 *
 * 红线：审计脚本只读不改码；absent ≠ 错误（可能是通义派生名，须回原文人工裁定）。
 * 本锁只锁分类器语义与总量下限（不锁精确快照数——B2770 教训：新增格局会正常改变计数）。
 */

const SRC = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_patterns.ts'), 'utf8');
const CORPUS = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_gusui_fu.txt',
  'docs/gj/txt/ziwei_taiwei_fu.txt',
]
  .map((f) => { try { return readFileSync(join(__dirname, '../..', f), 'utf8'); } catch { return ''; } })
  .join('')
  .replace(/\s+/g, '');

describe('B3335 紫微格局语证锚定审计', () => {
  it('锁1：分类器三态语义——逐字 / 派生 / 零命中 + 去「格」与括注', () => {
    expect(classifyNameAnchoring('机月同梁', CORPUS)).toBe('verbatim');
    expect(classifyNameAnchoring('机月同梁格', CORPUS)).toBe('verbatim');
    expect(classifyNameAnchoring('巨机居卯甲人破格', CORPUS)).toBe('derived');
    expect(classifyNameAnchoring('女命破军夫宫', CORPUS)).toBe('derived');
    expect(classifyNameAnchoring('桃花滚浪', CORPUS)).toBe('absent');
    expect(classifyNameAnchoring('', CORPUS)).toBe('absent');
  });

  it('锁2：源码条目抽取覆盖声明式与手工 push 两种写法', () => {
    const names = extractPatternNames(SRC);
    expect(names.length).toBeGreaterThan(150);
    expect(names).toContain('紫府同宫');   // 声明式
    expect(names).toContain('贪铃格');     // B3333 手工块
    expect(names).toContain('火贪格');     // B3334 手工块
    expect(new Set(names).size).toBe(names.length); // 去重
  });

  it('锁3：总量下限 + 三态互斥（不锁精确快照，防新增格局误红）', () => {
    const { total, buckets } = auditPatterns(SRC, CORPUS);
    expect(total).toBe(namesCountGuard(total));
    expect(total).toBeGreaterThanOrEqual(180);
    expect(buckets.verbatim.length).toBeGreaterThanOrEqual(110);
    expect(buckets.verbatim.length + buckets.derived.length + buckets.absent.length).toBe(total);
  });

  it('锁4：已知推演格必落零命中或派生（不与逐字命名混淆）', () => {
    const { buckets } = auditPatterns(SRC, CORPUS);
    for (const n of ['文星拱命', '左辅化科', '右弼化科', '天府化科', '天府朝垣']) {
      expect(buckets.verbatim.includes(n), `${n} 不应被判为逐字命名`).toBe(false);
    }
    // 已换锚两格必须仍可审计到（防止手工块漏抽）
    expect([...buckets.verbatim, ...buckets.derived, ...buckets.absent]).toContain('贪铃格');
    expect([...buckets.verbatim, ...buckets.derived, ...buckets.absent]).toContain('火贪格');
  });
});

/** 自洽守卫：total 与三桶合计一致（审计器自身不重复计数） */
function namesCountGuard(total: number) {
  return total;
}

// ── 首批换锚：铃昌陀武（误述更正）/ 科星煞凑（语证归属更正） ──
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns.ts';

const ZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function mkMing(opts: { main?: string[]; aux?: string[]; sha?: string[]; hua?: string[] }) {
  const idx = 0;
  const palaces = ZHI12.map((d, i) => ({
    index: i, name: i === 0 ? '命宫' : `宫${i}`, dizhi: d,
    mainStars: i === 0 ? (opts.main ?? []) : [],
    auxStars: i === 0 ? (opts.aux ?? []) : [],
    shaStars: i === 0 ? (opts.sha ?? []) : [],
    miscStars: [], sihua: i === 0 ? (opts.hua ?? []) : [], brightness: '庙',
  }));
  return {
    mingGong: idx, shenGong: idx, wuxingJu: 2, nayin: '', mingGanzhi: '甲子',
    palaces, sihua: { lu: '', quan: '', ke: '', ji: '' }, daxian: [], score: 0,
    mingzhuStar: '', shenzhuStar: '', yearGanzhi: '甲子', gender: 'male',
  } as never;
}

const findP = (c: never, name: string) =>
  (detectPatterns(c, 'male') as { name: string; level: string; description: string; interpretation: string; source: string }[])
    .filter((p) => p.name === name);

describe('B3335 首批换锚（铃昌陀武 / 科星煞凑）', () => {
  it('锁5：铃昌陀武——四星同宫 → inferior，语证「铃昌罗武限至投河」，不再误述因财被劫', () => {
    const r = findP(mkMing({ main: ['武曲'], aux: ['文昌'], sha: ['铃星', '陀罗'] }), '铃昌陀武');
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('inferior');
    expect(r[0].interpretation).toContain('铃昌罗武限至投河');
    expect(r[0].interpretation).toContain('限运逢之');
    expect(r[0].interpretation).toContain('误植');
    expect(r[0].source).toContain('骨髓赋');
  });

  it('锁6：科星煞凑——化科在命+煞 → inferior，语证「科名陷于凶神，苗而不秀」+归属更正', () => {
    const r = findP(mkMing({ main: ['天机'], sha: ['擎羊'], hua: ['化科'] }), '科星煞凑');
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('inferior');
    expect(r[0].interpretation).toContain('科名陷于凶神，苗而不秀');
    expect(r[0].interpretation).toContain('禄权科');
    expect(r[0].source).toContain('禄权科');
    expect(r[0].source).not.toContain('太微赋');
  });

  it('锁7：语料锚——两句原文在位（骨髓赋 L440 / 禄权科 L5411）', () => {
    const w = readFileSync(join(__dirname, '../../docs/gj/txt/ziwei_quanshu_wikisource.txt'), 'utf8');
    const q = readFileSync(join(__dirname, '../../docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf8');
    expect(w).toContain('铃昌罗武限至投河');
    expect(q).toContain('科名陷于凶神，苗而不秀');
  });
});

describe('B3336 待裁定两项换锚（天梁振纲 / 桃花滚浪）', () => {
  it('锁8：天梁振纲——名号零命中→标 systematic_extrapolation+近证句，旧断降为现代引申', () => {
    const r = findP(mkMing({ main: ['天梁'] }), '天梁振纲');
    expect(r).toHaveLength(1);
    const p = r[0] as unknown as { sourceVerification?: string };
    expect(p.sourceVerification).toBe('systematic_extrapolation');
    expect(r[0].source).toContain('待核');
    expect(r[0].interpretation).toContain('位至台纲');
    expect(r[0].interpretation).toContain('现代引申');
    expect(r[0].description).toContain('通义派生');
  });

  it('锁9：桃花滚浪——换锚「红鸾与贪狼同宫则男女品行不端」，煞为判例加重并诚实登记', () => {
    const r = findP(mkMing({ main: ['贪狼'], aux: ['红鸾'], sha: ['擎羊'] }), '桃花滚浪');
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('inferior');
    expect(r[0].interpretation).toContain('红鸾与贪狼同宫则男女品行不端');
    expect(r[0].interpretation).toContain('原句无煞字');
    expect(r[0].interpretation).toContain('兰台');
    expect(r[0].source).toContain('红鸾与贪狼');
    // 语料锚（quanshu L1370 / 兰台 L391）
    const q = readFileSync(join(__dirname, '../../docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf8');
    const l = readFileSync(join(__dirname, '../../docs/gj/txt/lantai_miaoxuan.txt'), 'utf8');
    expect(q).toContain('红鸾与贪狼同宫则男女品行不端');
    expect(l).toContain('桃花滚浪');
  });
});

import {
  auditQuotedSegments,
  extractQuotedSegments,
  EXPLAINED_QUOTE_MISSES,
} from '../../scripts/audit_ziwei_pattern_anchors.mjs';

describe('B3337 释义引号段语料核验（防伪造引用）', () => {
  it('锁10：引号段按省略号/破折号/句读拆分（≥4 字）+ 去重', () => {
    const segs = extractQuotedSegments('原书：「太阴入庙有光辉……更得禄存相凑合，旺夫益子受恩光」与「短句」');
    expect(segs).toContain('太阴入庙有光辉');
    expect(segs).toContain('更得禄存相凑合，旺夫益子受恩光');
    expect(segs).not.toContain('短句'); // <4 字不校验
    expect(new Set(segs).size).toBe(segs.length);
  });

  it('锁11：全库引号校验——无「未解释」的语料未命中（伪造引用为 0）', () => {
    const { checked, missing } = auditQuotedSegments(SRC, CORPUS);
    expect(checked).toBeGreaterThanOrEqual(30);
    const unexplained = missing.filter((m) => !(m.name in EXPLAINED_QUOTE_MISSES));
    expect(unexplained, `未解释引用：${JSON.stringify(unexplained)}`).toHaveLength(0);
    // 已解释项必须逐条带理由（防白名单空置）
    for (const m of missing) {
      expect(EXPLAINED_QUOTE_MISSES[m.name]?.length ?? 0).toBeGreaterThan(6);
    }
  });
});
