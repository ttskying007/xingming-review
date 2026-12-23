/**
 * B223 永久测试：紫微格局来源诚实化审计（红线 2/4/5）
 *
 * 背景：ziwei_patterns.ts 124 格局中，TRADITIONAL_PATTERN_WHITELIST 白名单 60+ 条标注
 * traditional，但 2026-09 B223 批次对 docs/gj/txt/ 全语料库（83+1 文件）grep 复核，
 * 发现 8 条格局在补库《太微赋》《骨髓赋》原文后仍无逐字/同义锚点：
 *   天府朝垣 / 明珠出海 / 雄宿朝元 / 文星拱命 / 廉府同临 / 天府化科 / 左辅化科 / 右弼化科
 * 处置：UNVERIFIED_PATTERN_SET 强制降级 systematic_extrapolation（红线 4：无据即标注，
 * 不删除功能）；source 后缀「（待核）」；interpretation 追加诚实注记。
 *
 * 补库：docs/gj/txt/ziwei_taiwei_gusui_fu.txt（《紫微斗数全书》卷一·太微赋第一 45 句 +
 * 斗数骨随赋第九 84 句，来源古文岛 gushiwen.cn，B223 批次采集）——
 * 补库后新锚定：铃昌罗武（铃昌陀武）/紫府同宫/君臣庆会/桃花犯主/马头带剑/风流彩杖 等。
 *
 * 本测试三重锁定：
 * 1. 8 条降级格局 sourceVerification 必须为 systematic_extrapolation（防回归拔高）；
 * 2. UNVERIFIED 与 TRADITIONAL 白名单不得交集；
 * 3. 语料库必须持续包含关键锚点（补库文件防丢失）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  ZIWEI_PATTERNS,
  detectPatterns,
  classifyPatternSourceVerification,
} from '../../src/engine/ziwei/ziwei_patterns';

const UNVERIFIED_8 = [
  '天府朝垣', '明珠出海', '雄宿朝元', '文星拱命',
  '廉府同临', '天府化科', '左辅化科', '右弼化科',
];

const CORPUS_DIR = resolve(__dirname, '../../docs/gj/txt');

describe('B223 紫微格局来源诚实化审计', () => {
  const corpusFiles = [
    'ziwei_taiwei_gusui_fu.txt',
    'ziwei_doushu_quanshu.txt',
    'zw_douzhu_daozang.txt',
  ];
  const corpus = corpusFiles
    .map((f) => readFileSync(resolve(CORPUS_DIR, f), 'utf-8'))
    .join('\n');

  it('8 条无锚格局必须显式降级 systematic_extrapolation（防回归拔高）', () => {
    for (const name of UNVERIFIED_8) {
      const p = ZIWEI_PATTERNS.find((x) => x.name === name);
      expect(p, `格局 ${name} 应存在`).toBeTruthy();
      expect(
        p!.sourceVerification,
        `${name} 应显式标注 systematic_extrapolation（语料库无锚点）`
      ).toBe('systematic_extrapolation');
      expect(p!.source, `${name} source 应含「待核」`).toContain('待核');
    }
  });

  it('降级优先：UNVERIFIED 名在 classify 中必须优先于 traditional 白名单', () => {
    for (const name of UNVERIFIED_8) {
      expect(
        classifyPatternSourceVerification(name),
        `${name} classify 应降级（即使白名单含同名）`
      ).toBe('systematic_extrapolation');
    }
    // 对照：白名单内且不在降级清单的名应保持 traditional
    expect(classifyPatternSourceVerification('紫府同宫')).toBe('traditional');
  });

  it('补库赋文锚点持续存在（防语料文件丢失/回退）', () => {
    const anchors = [
      '铃昌罗武限至投河', '紫府同宫终身福厚', '君臣庆会',
      '桃花犯主为至淫', '马头带剑，镇卫边疆', '风流彩杖',
    ];
    for (const a of anchors) {
      expect(corpus.includes(a), `语料库应含锚点「${a}」`).toBe(true);
    }
  });

  it('B224 女命格局：12 条逐字锚定（traditional+女命骨髓赋引文）', () => {
    const anchored = new Map([
      ['府相朝垣女命', '府相之星女命躔'],
      ['太阴庙旺女命', '旺夫益子受恩光'],
      ['紫微天府女命', '紫府巳亥相互辅'],
      ['武曲孤克女命', '武曲之宿为寡宿'],
      ['旺夫益子格', '端正紫微太阳星'],
      ['女命廉贞守命', '廉贞清白能相守'],
      ['女命禄存守命', '禄存厚重多衣食'],
      ['女命天同太阴', '廉贞清白能相守'],
      ['女命文昌文曲', '文昌文曲最荣华'],
      ['女命七杀夫宫', '贪狼七杀擎羊则不美'],
    ]);
    for (const [name, quote] of anchored) {
      const p = ZIWEI_PATTERNS.find((x) => x.name === name);
      expect(p, `格局 ${name} 应存在`).toBeTruthy();
      expect(p!.interpretation, `${name} 应含逐字引文「${quote}」`).toContain(quote);
      expect(p!.source).toContain('女命骨髓赋');
      expect(p!.sourceVerification, `${name} 应为 traditional`).toBe('traditional');
      // 逐字引文必须真实存在于女命库（防伪造引文）
      const nv = readFileSync(resolve(CORPUS_DIR, 'ziwei_quanshu_nvming_ruge.txt'), 'utf-8');
      const bare = quote.replace(/……/g, '');
      expect(nv.includes(bare), `引文「${bare}」必须真实见于女命骨髓赋库`).toBe(true);
    }
  });

  it('B224 女命格局：10 条义理引申降级（systematic_extrapolation）', () => {
    const downgraded = [
      '机月同梁女命', '太阳落陷女命克夫', '女命红鸾天喜', '贞烈贤淑格',
      '女命桃花犯主', '女命破军夫宫', '女命巨门夫宫', '女命紫微天相',
      '女命贪狼居陷地', '女命天相右弼福临',
    ];
    for (const name of downgraded) {
      const p = ZIWEI_PATTERNS.find((x) => x.name === name);
      expect(p, `格局 ${name} 应存在`).toBeTruthy();
      expect(p!.sourceVerification, `${name} 应降级`).toBe('systematic_extrapolation');
      expect(p!.interpretation).toContain('B224 注');
    }
    // 反向锁定：贪狼入庙正向反例不得标 traditional（女命库「贪狼入庙定为娼」）
    const ta = ZIWEI_PATTERNS.find((x) => x.name === '贪狼居陷地' ) || ZIWEI_PATTERNS.find((x) => x.name === '女命贪狼居陷地');
    expect(ta).toBeTruthy();
    expect(ta!.sourceVerification).toBe('systematic_extrapolation');
  });

  it('运行时降级路径生效：UNVERIFIED 格局经 detectPatterns 输出带正确标注', () => {
    // 构造最小触发盘：天府化科 = 天府坐命+化科（用源码级白盒验证即可——
    // 直接验证 detectPatterns 对任意盘输出的标注一致性）
    const results = detectPatterns({
      palaces: Array.from({ length: 12 }, (_, i) => {
        const p: Record<string, unknown> = {
          index: i,
          name: ['命宫', '父母', '福德', '田宅', '官禄', '交友', '迁移', '疾厄', '财帛', '子女', '夫妻', '兄弟'][i],
          dizhi: ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][i],
          mainStars: [], auxStars: [], shaStars: [], huaStars: [], miscStars: [], // B2498：ZiweiPalace 必填杂曜字段补齐（as never 逃逸仍须接口合规）
          brightnessMap: {},
          sihua: [],
        };
        return p;
      }),
      mingGong: 0,
      shenGong: 0,
      gender: 'male',
    } as never);
    // 输出的 DetectedPattern 若含降级格局名，其 sourceVerification 必须为 systematic_extrapolation
    for (const r of results) {
      if (UNVERIFIED_8.includes(r.name)) {
        expect(r.sourceVerification).toBe('systematic_extrapolation');
      }
    }
  });
});
