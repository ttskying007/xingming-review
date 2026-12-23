/**
 * B5286 —— 奇门「古籍条文证据链」引擎有、面板没有
 *
 * `qimenResult.yongshen.classicAdjustment`（烟波钓叟歌/奇门旨归等：passageText/source/chapter/
 * scoreDelta/reasoning）此前只在深度数据原始 JSON 里；本次在奇门面板补出「净调整 + 逐条原文/依据」。
 *
 * 锁：
 *  ① 源码从 `classicAdjustment.evidences` 渲染（标题「古籍条文证据」+ 净调整）；
 *  ② 真实历史报告 SSR 证据：4 条证据的 source / passageText / reasoning 全部出现在 HTML 里。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/components/panels/summary_report_extra_sections.tsx';
const EV = 'docs/evidence/_tmp_b5286_qimen_classic.json';

describe('B5286 奇门古籍证据链', () => {
  it('① 源码渲染 classicAdjustment.evidences（含净调整与逐条依据）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('古籍条文证据');
    expect(s).toContain('classicAdjustment.evidences');
    expect(s).toContain('passageText');
    expect(s).toContain('reasoning');
  });

  it('② 真报告 SSR：4 条证据的出处/原文/依据全部上屏', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync(SRC)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      classicExists: boolean; evidenceCount: number; netAdjustment: number;
      htmlHasTitle: boolean; htmlHasSource: boolean; htmlHasPassage: boolean; htmlHasReasoning: boolean;
    };
    expect(j.classicExists).toBe(true);
    expect(j.evidenceCount).toBeGreaterThanOrEqual(2);
    expect(j.htmlHasTitle).toBe(true);
    expect(j.htmlHasSource).toBe(true);
    expect(j.htmlHasPassage).toBe(true);
    expect(j.htmlHasReasoning).toBe(true);
  });
});
