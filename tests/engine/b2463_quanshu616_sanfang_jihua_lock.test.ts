/** B2463 锁：《紫微斗数全书》第616篇「论三方加会格局」甲段语证实装
 *
 * 原文（docs/gj/txt/ziwei_doushu_quanshu.txt L7321+，quanshu 第616篇）：
 * - 甲、「凡人安命便看本宫主星庙地，更看三方有何吉化则全美，若无殺…」
 *   →「三方吉化全美」上格：命宫主星庙/旺 + 三方四正会化禄/权/科；破=命宫有煞。
 * - 甲、「如命星在陷，又羊陀火忌、空劫加临冲守必带疾」
 *   →「命陷煞凑带疾」下格：命宫主星落陷 + 三方四正有六煞；救应=命宫无煞。
 * - 新判据 ming_star_brightness：命宫主星亮度任一/全部匹配（空宫不判）。
 * - 亮度真值（BRIGHTNESS_TABLE 静态表）：太阳陷@子(0)/亥(11)、庙@卯(3)/午(5)；
 *   太阴陷@辰(4)/巳(5)/午(6)...等，夹具按表构造。
 */
import { describe, it, expect } from 'vitest';
import { ZIWEI_PATTERNS, checkCondition, detectPatterns, classifyPatternSourceVerification } from '../../src/engine/ziwei/ziwei_patterns';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { BRIGHTNESS_TABLE } from '../../src/engine/ziwei/ziwei_stars';

const QUANSHU_616 = '《紫微斗数全书·论三方加会格局》';

/** 标准十二事项宫名（命宫@mingGong 逆布，夹具 mingGong=0 固定序） */
const PALACE_NAMES = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '仆役', '官禄', '田宅', '福德', '父母'];

/** B2459 mk() 同口径夹具（12 宫空盘 + 命宫@0 子 + 定制主星/煞星/四化；宫名已填使 has_evil 可达） */
function mkChart(main: string[], aux: string[] = [], sha: Record<number, string[]> = {}, sihua: Record<number, string[]> = {}): ZiweiChart {
  return {
    mingGong: 0, shenGong: 0, wuxingJu: 2, nayin: '海中金', mingGanzhi: '甲子',
    palaces: Array.from({ length: 12 }, (_, i) => ({
      index: i, name: PALACE_NAMES[i], dizhi: '子丑寅卯辰巳午未申酉戌亥'[i],
      mainStars: i === 0 ? main : [], auxStars: i === 0 ? aux : [],
      shaStars: sha[i] ?? [], miscStars: [], brightness: {}, sihua: sihua[i] ?? [],
    })),
    sihua: { lu: '破军', quan: '巨门', ke: '太阴', ji: '贪狼' }, daxian: [], score: 0,
  } as never;
}

describe('B2463 第616篇三方加会格局语证实装锁', () => {
  it('锁1 新格局在案 + traditional 白名单（四处同步样板）', () => {
    const jihua = ZIWEI_PATTERNS.find((p) => p.name === '三方吉化全美');
    const xianji = ZIWEI_PATTERNS.find((p) => p.name === '命陷煞凑带疾');
    expect(jihua).toBeTruthy();
    expect(xianji).toBeTruthy();
    expect(jihua!.level).toBe('superior');
    expect(xianji!.level).toBe('inferior');
    expect(jihua!.source).toBe(QUANSHU_616);
    expect(xianji!.source).toBe(QUANSHU_616);
    // 原文锚：吉化全美/命陷带疾 条件结构
    expect(jihua!.conditions.some((c) => c.type === 'ming_star_brightness')).toBe(true);
    expect(jihua!.conditions.some((c) => c.type === 'hua_any_in_sanfang')).toBe(true);
    expect(xianji!.conditions.some((c) => c.type === 'star_any_in_sanfang')).toBe(true);
    // sourceVerification=traditional（白名单已收录，防伪规则红线）
    expect(classifyPatternSourceVerification('三方吉化全美')).toBe('traditional');
    expect(classifyPatternSourceVerification('命陷煞凑带疾')).toBe('traditional');
  });

  it('锁2 ming_star_brightness 判据语义（任一/全部/空宫不判）', () => {
    // 太阳陷@子(0)：夹具命宫@0 主星太阳 → brightness ['陷'] 命中
    const sunAt0 = mkChart(['太阳']);
    expect(checkCondition(sunAt0, { type: 'ming_star_brightness', brightness: ['陷'] })).toBe(true);
    expect(checkCondition(sunAt0, { type: 'ming_star_brightness', brightness: ['庙', '旺'] })).toBe(false);
    // 太阴庙旺@子(0)：太阴 庙旺含 0 → 命中
    const yinAt0 = mkChart(['太阴']);
    expect(BRIGHTNESS_TABLE['太阴']?.[0]).toBe('庙');
    expect(checkCondition(yinAt0, { type: 'ming_star_brightness', brightness: ['庙', '旺'] })).toBe(true);
    // all=true 全部匹配：太阳(陷@0)+紫微(平@0→非庙旺) → all 失败；any 成功
    const both = mkChart(['太阳', '紫微']);
    expect(checkCondition(both, { type: 'ming_star_brightness', brightness: ['陷'] })).toBe(true);
    expect(checkCondition(both, { type: 'ming_star_brightness', brightness: ['陷'], allStars: true })).toBe(false);
    // 空宫不判
    expect(checkCondition(mkChart([]), { type: 'ming_star_brightness', brightness: ['陷'] })).toBe(false);
  });

  it('锁3 双格局端到端检测（detectPatterns）+ 破格/救应', () => {
    // 吉格：太阳@0 为陷 → 不满足庙旺（换紫微@1 丑=庙）。构造紫微坐命@1
    const chartMW = { ...mkChart(['太阴']), mingGong: 0 } as never; // 太阴庙@0
    const r1 = detectPatterns(chartMW, 'male').find((p) => p.name === '三方吉化全美');
    // 无三方吉化时不触发
    expect(r1).toBeUndefined();
    // 三方四正(0,4,8)加化禄 → 触发
    const chartHua = mkChart(['太阴'], [], {}, { 4: ['化禄'] });
    const r2 = detectPatterns(chartHua, 'male').find((p) => p.name === '三方吉化全美');
    expect(r2).toBeTruthy();
    expect(r2!.broken).toBe(false);
    // 命宫有煞 → 破格（breakConditions has_evil 命宫）
    const chartHuaSha = mkChart(['太阴'], [], { 0: ['擎羊'] }, { 4: ['化禄'] });
    const r3 = detectPatterns(chartHuaSha, 'male').find((p) => p.name === '三方吉化全美');
    expect(r3).toBeTruthy();
    expect(r3!.broken).toBe(true);
    // 凶格：太阳陷@0 + 三方四正(0,4,8)有煞 → 触发；原文无救应路径 breakConditions=[]
    const chartXJ = mkChart(['太阳'], [], { 8: ['地空'] });
    const r4 = detectPatterns(chartXJ, 'male').find((p) => p.name === '命陷煞凑带疾');
    expect(r4).toBeTruthy();
    expect(r4!.broken).toBe(false);
    // 命宫自身有煞（更强的煞凑）→ 依旧触发且不破（原文无救应语义）
    const chartXJ2 = mkChart(['太阳'], [], { 0: ['火星'], 8: ['地空'] });
    const r5 = detectPatterns(chartXJ2, 'male').find((p) => p.name === '命陷煞凑带疾');
    expect(r5).toBeTruthy();
    expect(r5!.broken).toBe(false);
  });

  it('锁4 真实盘冒烟：5 盘探针采样口径复现（无崩溃+触发合法）', () => {
    // B2463 探针实测：probeA(庚午5-23午) 三方吉化全美 1/5 触发；其余盘无异常
    // 此处用夹具近似校验 detectPatterns 对含新格局全集运行不崩溃
    const chart = mkChart(['太阳', '太阴'], ['左辅'], { 4: ['擎羊'] }, { 4: ['化禄'] });
    const all = detectPatterns(chart, 'male');
    expect(Array.isArray(all)).toBe(true);
    expect(all.length).toBeGreaterThan(0);
    // 触发集不含未知 level
    for (const p of all) {
      expect(['superior', 'middle', 'inferior', 'special']).toContain(p.level);
    }
  });
});
