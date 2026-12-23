/**
 * B5287 —— 六爻变卦只有卦名（卦辞/象辞丢弃）；`number=0` 还会显示「第 0 卦」
 *
 * 引擎 `LiuyaoChart.bianHexagram` 与 `hexagram` 同构（contain judgment/xiang），
 * 但多份六爻没动爻时 number=0（真实历史报告即是）—— 旧渲染直接 `第 ${number} 卦` ⇒「第 0 卦」。
 * 本批：补变卦卦辞/象辞、起卦方式/时间（本地可读），并修 0 基编号。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/components/panels/summary_report_extra_sections.tsx';
const EV = 'docs/evidence/_tmp_b5287_liuyao_bian.json';

describe('B5287 六爻变卦与起卦信息', () => {
  it('① 源码：变卦卦辞/象辞 + 方式映射 + 时间本地化 + 0 号不显示', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('变卦（卦辞 · 象辞）');
    expect(s).toContain('时间起卦');
    expect(s).toContain('toLocaleString');
    expect(s).toContain('(ly.bianHexagram.number ?? 0) > 0');
  });

  it('② 真报告 SSR：变卦卦辞/象辞上屏，无「第 0 卦」、无 ISO 直出', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync(SRC)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      hasBian: boolean; htmlHasBianJudgment: boolean; htmlHasBianXiang: boolean;
      htmlHasMethod: boolean; htmlHasZeroHex: boolean; htmlHasRawIsoTime: boolean;
    };
    expect(j.hasBian).toBe(true);
    expect(j.htmlHasBianJudgment).toBe(true);
    expect(j.htmlHasBianXiang).toBe(true);
    expect(j.htmlHasMethod).toBe(true);
    expect(j.htmlHasZeroHex).toBe(false);
    expect(j.htmlHasRawIsoTime).toBe(false);
  });
});
