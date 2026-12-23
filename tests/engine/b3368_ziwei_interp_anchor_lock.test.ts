import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3368 — 紫微六大格释义补语证（A 线；B3335「释义无锚」队列首批）
 *
 * 背景：B3335 审计发现 125 条释义无 ≥8 字语料片段（多为合规改写不作缺陷）；但头部六大格
 * （紫府同宫/日月并明/机月同梁/府相朝垣/极向离明/三奇嘉会）属于**高曝光格**，释义却无原文可核。
 * 本批为六格补「语证：…」原文引句（不改判据、不改分级）。
 *
 * 语料锚：
 *  - 紫府同宫终身福厚（骨髓赋）
 *  - 合方会照，即日月并明格，贵格 / 论日月并明格者，财官迁移三方守照者是也
 *  - 机月同梁作吏人，命在寅申方论
 *  - 府相朝垣，千锺食禄
 *  - 紫微居午无刑忌，甲丁己命至公卿
 *  - 禄权科三奇嘉会为上吉
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;

describe('B3368 紫微六大格释义补语证', () => {
  it('锁1：六格语料锚在库', () => {
    for (const q of [
      '紫府同宫终身福厚',
      '即日月并明格，贵格',
      '机月同梁作吏人，命在寅申方论',
      '府相朝垣，千锺食禄',
      '紫微居午无刑忌，甲丁己命至公卿',
      '禄权科三奇嘉会为上吉',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：六格释义均含「语证：」（可核对）', () => {
    for (const n of ['紫府同宫', '日月并明', '机月同梁', '府相朝垣', '极向离明', '三奇嘉会']) {
      expect(byName(n).interpretation, n).toContain('语证');
    }
  });

  it('锁3：判据与分级未被本批改动（仍为 superior 且条件不变）', () => {
    expect(byName('紫府同宫').level).toBe('superior');
    expect(byName('日月并明').level).toBe('superior');
    expect(byName('府相朝垣').level).toBe('superior');
    expect(byName('三奇嘉会').level).toBe('superior');
    // 紫府同宫仍为 紫微+天府 同宫
    expect(JSON.stringify(byName('紫府同宫').conditions)).toContain('紫微');
    expect(JSON.stringify(byName('紫府同宫').conditions)).toContain('天府');
  });
});
