/** B2447 锁：《紫微斗数全书》第348篇 定小儿生时诀·安命吉凶·小儿克亲 三段实装 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXiaoShiSanduan } from '../../src/engine/ziwei/ziwei_xiaoshi_sanduan';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
function mkChart(mingGongIdx: number): ZiweiChart {
  return {
    mingGong: mingGongIdx,
    shenGong: 0,
    wuxingJu: 2,
    nayin: '海中金',
    mingGanzhi: '甲子',
    palaces: ZHI.map((d) => ({ dizhi: d })),
    sihua: { lu: '破军', quan: '巨门', ke: '太阴', ji: '贪狼' },
    daxian: [],
    score: 0,
  } as unknown as ZiweiChart;
}

describe('B2447 定小儿生时三段', () => {
  it('语料锚点证据句唯一（含 OCR 异体「辰戍」照录）', () => {
    const corpus = readFileSync('docs/gj/txt/ziwei_doushu_quanshu.txt', 'utf-8');
    const qs = [
      '子午卯酉单顶门，或偏左边二三分',
      '子午卯酉面向天，寅申巳亥侧身眠',
      '凡男女生在寅午戌、申子辰六阳时，安命在此六宫者吉',
      '如辰戌丑未生人，见辰戍丑未时最毒',
      '主先克父，出十六岁则不论',
      '主先克母',
    ];
    for (const q of qs) expect(corpus.split(q).length - 1).toBe(1);
  });

  it('三段判定口径（定盘表/安命同气/克亲 first-hit）', () => {
    // c1 子时+命宫子：定盘提示+安命吉，克亲不命中（子年子时）
    const c1 = assessXiaoShiSanduan(mkChart(0), '子', 0);
    expect(c1.map((n) => n.duan)).toEqual(['定小儿生时诀', '论人生时安命吉凶']);
    expect(c1[1].verdict).toContain('与时同气，吉');
    // c2 辰年辰时：墓库最毒
    const c2 = assessXiaoShiSanduan(mkChart(4), '辰', 4);
    expect(c2[2].verdict).toContain('最毒');
    expect(c2[2].note).toContain('戍');
    // c3 子年午时+命宫未：先克父+安命异气少遂
    const c3 = assessXiaoShiSanduan(mkChart(7), '子', 6);
    expect(c3[1].verdict).toContain('少遂');
    expect(c3[2].verdict).toContain('先克父');
    // c4 丑年卯时：先克母（非最毒链）
    const c4 = assessXiaoShiSanduan(mkChart(11), '丑', 3);
    expect(c4[2].verdict).toContain('先克母');
    // c5 亥时命宫亥：阴时安阴宫吉，克亲不命中
    const c5 = assessXiaoShiSanduan(mkChart(11), '亥', 11);
    expect(c5.map((n) => n.duan)).toEqual(['定小儿生时诀', '论人生时安命吉凶']);
    // c6 辰年子时：先克母（辰∈克母年表，子∈克母时表）
    const c6 = assessXiaoShiSanduan(mkChart(0), '辰', 0);
    expect(c6[2].verdict).toContain('先克母');
    // c7 非法时辰索引：空输出
    expect(assessXiaoShiSanduan(mkChart(0), '子', -1)).toHaveLength(0);
    expect(assessXiaoShiSanduan(mkChart(0), '子', 12)).toHaveLength(0);
  });

  it('runner 接线在案（import + 调用 + result 字段）', () => {
    const src = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(src).toContain('assessXiaoShiSanduan');
    expect(src).toContain('ziweiXiaoshiNotes');
  });

  it('定盘诀为参考性辅助（note 声明，不参与评分）', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_xiaoshi_sanduan.ts', 'utf-8');
    expect(src).toContain('参考使用');
    expect(src).toContain('不作命盘评分依据');
  });
});
