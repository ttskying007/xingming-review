/**
 * B1834 — 《青囊奥语》补录条（QNA_026 起）
 *
 * 语料源：docs/gj/txt/qingnang_aoyu.txt（殆知阁 GitHub 库转换版，
 * 作者[唐]杨筠松）。原 qingnang_aoyu.ts 仅 25 条，缺「颠颠倒二十四山
 * 有珠宝」至「从外出入名为进…子孙高官尽富贵」「脉息生旺要知因…」
 * 整段（coverage_audit 六大经典缺口：青囊奥语 31/80）。
 * 逐句直录语料原文，verified_original；正文标点保持语料原样。
 */
import { FengshuiPassage } from './types';

const source = '青囊奥语';
const sourceUrl = 'docs/gj/txt/qingnang_aoyu.txt（殆知阁·易藏·术数）';

export const qingnangAoyuSupplement: FengshuiPassage[] = [
  // ── 颠颠倒·认金龙（语料 L26-29）──
  {
    id: 'QNA_026',
    text: '颠颠倒，二十四山有珠宝；顺逆行，二十四山有火坑。',
    source, chapter: '颠颠倒', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['颠颠倒', '二十四山', '珠宝', '火坑'],
    school: 'xuankong',
  },
  {
    id: 'QNA_027',
    text: '认金龙，一经一纬义不穷；动不动，直待高人施妙用。',
    source, chapter: '认金龙', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['认金龙', '一经一纬', '动不动'],
    school: 'xuankong',
    rule: {
      dimension: 'dragon',
      condition: { type: 'feature_match', features: ['dragon_lively'] }, // B2454 语义桥：臆造token→derived dragon_lively（起伏或生龙），原'金龙动'
      effect: { scoreDelta: 6, confidence: 0.7, aspect: '金龙动', recommendation: '先看金龙动不动，次察血脉认来龙' },
      applicableTo: ['yin'],
    },
  },
  // ── 十道天心十义（语料 L30-39）──
  {
    id: 'QNA_028',
    text: '第一义，要识龙身行与止；第二言，来脉明堂不可偏；第三法，传送功曹不高压。',
    source, chapter: '十道', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['第一义', '龙身行止', '来脉明堂', '传送功曹'],
    school: 'xuankong',
  },
  {
    id: 'QNA_029',
    text: '第四奇，明堂十字有玄微；第五妙，前後青龙两相照；第六秘，八国城门锁正气。',
    source, chapter: '十道', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['明堂十字', '前後青龙', '八国城门', '锁正气'],
    school: 'xuankong',
    rule: {
      dimension: 'sand',
      condition: { type: 'feature_match', features: ['water_gate_locked'] }, // B2454 语义桥：水口关锁=四围关拦（八国城门）
      effect: { scoreDelta: 5, confidence: 0.7, aspect: '八国城门', recommendation: '八国城门锁正气，四围关拦方为吉' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'QNA_030',
    text: '第七奥，要向天心寻十道；第八裁，屈曲流神认来去；第九神，任他平地与青云；第十真，若有一缺非真情。',
    source, chapter: '十道', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天心十道', '屈曲流神', '平地青云', '若有一缺'],
    school: 'xuankong',
    rule: {
      dimension: 'water',
      condition: { type: 'feature_match', features: ['water_curved_incoming'] }, // B2454 语义桥：来水弯环（流神屈曲）
      effect: { scoreDelta: 5, confidence: 0.7, aspect: '流神屈曲', recommendation: '屈曲流神认来去，水神屈曲抱穴吉' },
      applicableTo: ['yin'],
    },
  },
];
