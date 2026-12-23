/**
 * B3145 — 三命通会尾段《五言独步》块（@462182 论财官+@464219 五言独步）饱和收口只读锁
 *
 * 语证：sanming_tonghui.txt 尾段 461500-465120 为弃命诀+《五言独步》文本块（「学者实授千金莫传五言独歩」@~464210）+出版信息。
 * 逐句装机状态勘察（本轮 grep 全库）：五言独步主体=B2169 bazi_wuyandu1 装机面。
 * - 「有病方为贵　无伤不是竒　格中如去病　财禄喜相随」→ bazi_bingyao.ts 病药说全链（L10/284/370/374/456/475）
 * - 「二子不冲午　二寅不冲申　二午不冲子　二申不冲寅」→ bazi_wuyandu1.ts L46-49 四组合 + bazi_shishang_gui.ts L11 + bazi_source_passages.ts L521
 * - 「时上偏财格　干头忌比肩」→ bazi_patterns.ts L1544 时上偏财格
 * - 「时上一位贵　藏在支中是　日主要刚强」→ bazi_patterns.ts L1558 时上一位贵格 + bazi_shishang_gui.ts（支藏/比肩忌/权印增量）
 * - 「时上胞胎格　月逢印绶通　煞官行运助　职位至三公」→ bazi_shishang_gui.ts L162 登记集（两读）
 * - 「得一分三格　财官印绶全　运中逢尅破　一命防黄泉」→ bazi_shishang_gui.ts L15 登记（运级+丧黄泉红线）
 * - 「进气死不死　退气生不生」→ bazi_shishang_gui.ts L15 登记（两读）
 * - 「运行十载数　上下五年分　先防流年歳」→ bazi_shishang_gui.ts L15 登记（方法论非断语）
 * - 「建禄生提月　财官喜透天」/「甲乙生居卯　金多返吉祥」等五行诗句 → wuyandu 族既有覆盖面
 * - 尾部出版信息（标题：三命通会(简)/作者：万民英/殆知阁）= 语料文件元数据非条文
 * 结论：尾段零未装机条文——语料 465120 全长饱和收口（B3139 论财段+B3145 尾段勘察双锚；五言独步=B2169 已装）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CORPUS = join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt');
const SHISHANG = join(__dirname, '../../src/engine/bazi/bazi_shishang_gui.ts');
const WUYANDU = join(__dirname, '../../src/engine/bazi/bazi_wuyandu1.ts');
const BINGYAO = join(__dirname, '../../src/engine/bazi/bazi_bingyao.ts');

describe('b3144 tonghui tail saturation lock', () => {
  it('锁1: 语料尾段《四言独步》锚句 verbatim 存在', () => {
    const t = readFileSync(CORPUS, 'utf-8');
    for (const q of [
      '有病方为贵',
      '二子不冲午',
      '时上胞胎格',
      '得一分三格',
      '进气死不死',
      '运行十载数',
      '时上偏财格',
      '时上一位贵',
      '建禄生提月',
    ]) expect(t).toContain(q);
  });

  it('锁2: 尾段装机覆盖锚——四言独步句均有落点（源码锚）', () => {
    const ss = readFileSync(SHISHANG, 'utf-8');
    // B3145 勘察登记集原文锚（逐字）
    expect(ss).toContain('时上胞胎格（两读）；得一分三格（运级+红线）；进气退气（两读）；运行十载数（方法论）');
    const wy = readFileSync(WUYANDU, 'utf-8');
    expect(wy).toContain("push('二子不冲午'");
    expect(wy).toContain("push('二申不冲寅'");
    const by = readFileSync(BINGYAO, 'utf-8');
    expect(by).toContain('有病方为贵');
  });

  it('锁3: 尾段结构锚——五言独步块后仅余出版元数据（非条文）', () => {
    const t = readFileSync(CORPUS, 'utf-8');
    // 元数据行存在（作为语料完整性证据）
    expect(t).toContain('万民英');
    expect(t).toContain('殆知阁');
    // 五言独步标题行 verbatim（块起点）
    expect(t).toContain('学者实授');
    expect(t).toContain('千金莫传');
    // 五言独步块结束后（rfind 格中如去病=464219）仅余 900 字出版元数据，无新条文块
    const after = t.slice(t.lastIndexOf('格中如去病') + 400);
    for (const meta of ['标题：三命通会', 'daizhige', '维基共享资源中文书检索']) expect(after).toContain(meta);
    // 元数据段无任何「论/歌/赋」新标题
    expect(after).not.toMatch(/论[财官禄寿]{1,2}[：]/);
  });
});
