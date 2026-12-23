import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns.ts';

/**
 * B3324 — 紫微「巨机同宫格」分宫支判定（A 线语证装机）
 *
 * 语证（《紫微斗数全书》L4940-4957）：
 *  L4940「巨机居卯，乙辛己丙至公卿，不贵即富，甲人平常，何也？因甲禄到寅，卯宫有擎羊破格耳。」
 *  L4941「巨机酉上化吉者，纵有财官也不终，如值孤贫多有寿，巨富即夭亡，加化忌尤凶。」
 *  L4943「巨机丑未为下格。」
 *  L4949「女命巨机于卯酉，虽富贵不免淫佚，陷地下贱。」
 *
 * 既有库内只有《骨髓赋》「巨机同宫，公卿之位」两句（passages 照录），
 * 分宫支（卯/酉/丑未）与年份/化忌/女命细分属本批新增。
 */

const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const dizhiGanzhi = (z: string) => {
  const G = '甲乙丙丁戊己庚辛壬癸';
  return G[(DIZHI.indexOf(z) + 4) % 10] + z;
};

function chart(zhi: string, yearGanzhi: string, opts: { ji?: string; yangRen?: boolean; gender?: 'male' | 'female' } = {}) {
  const idx = DIZHI.indexOf(zhi);
  const palaces = DIZHI.map((d, i) => ({
    index: i, name: i === idx ? '命宫' : `宫${i}`, dizhi: d,
    mainStars: i === idx ? ['巨门', '天机'] : [],
    auxStars: i === idx && opts.yangRen ? ['擎羊'] : [],
    shaStars: [], miscStars: [], sihua: [], brightness: '庙',
  }));
  return {
    mingGong: idx, shenGong: idx, wuxingJu: 2, nayin: '', mingGanzhi: dizhiGanzhi(zhi),
    palaces, sihua: { lu: '', quan: '', ke: '', ji: opts.ji ?? '' }, daxian: [], score: 0,
    mingzhuStar: '', shenzhuStar: '', yearGanzhi, gender: opts.gender ?? 'male',
  } as never;
}

const juji = (c: never, g?: 'male' | 'female') =>
  (detectPatterns(c, g) as { name: string; level: string; broken: boolean; description: string; interpretation: string; breakReason?: string }[])
    .filter((p) => p.name.includes('巨机同宫'));

describe('B3324 巨机同宫格', () => {
  it('锁1：卯宫乙年 → superior「至公卿，不贵即富」', () => {
    const r = juji(chart('卯', '乙'));
    expect(r).toHaveLength(1);
    expect(r[0].name).toBe('巨机同宫（卯）');
    expect(r[0].level).toBe('superior');
    expect(r[0].interpretation).toContain('至公卿');
  });

  it('锁2：卯宫甲年 → 平常；擎羊坐命则破格，无擎羊则存疑照录', () => {
    const noSha = juji(chart('卯', '甲'));
    expect(noSha[0].level).toBe('middle');
    expect(noSha[0].description).toContain('甲人平常');
    expect(noSha[0].broken).toBe(false);
    expect(noSha[0].interpretation).toContain('存疑照录');

    const withSha = juji(chart('卯', '甲', { yangRen: true }));
    expect(withSha[0].broken).toBe(true);
    expect(withSha[0].breakReason).toContain('擎羊破格');
  });

  it('锁3：酉宫 → middle「有财官也不终」；化忌坐命 → broken（加化忌尤凶）', () => {
    const plain = juji(chart('酉', '乙'));
    expect(plain[0].level).toBe('middle');
    expect(plain[0].description).toContain('不终');
    expect(plain[0].broken).toBe(false);

    const ji = juji(chart('酉', '乙', { ji: '巨门' }));
    expect(ji[0].broken).toBe(true);
    expect(ji[0].interpretation).toContain('加化忌尤凶');
  });

  it('锁4：丑/未 → inferior「下格」', () => {
    for (const z of ['丑', '未']) {
      const r = juji(chart(z, '乙'));
      expect(r[0].name).toBe('巨机同宫（丑未）');
      expect(r[0].level).toBe('inferior');
      expect(r[0].description).toContain('下格');
    }
  });

  it('锁5：女命卯酉加原书断语提示（照录不硬判）', () => {
    const f = juji(chart('卯', '乙', { gender: 'female' }), 'female');
    expect(f[0].interpretation).toContain('女命巨机于卯酉');
    expect(f[0].interpretation).toContain('仅作提示');
  });

  it('锁6：非卯酉丑未 / 非巨机同宫 → 不产出', () => {
    expect(juji(chart('寅', '乙'))).toHaveLength(0);
    // 单星（无天机）
    const c = chart('卯', '乙') as { palaces: { name: string; mainStars: string[] }[] };
    c.palaces.find((p) => p.name === '命宫')!.mainStars = ['巨门'];
    expect(juji(c as never)).toHaveLength(0);
  });

  it('锁7：语料锚（四句原文在位）', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf-8');
    expect(corpus).toContain('巨机居卯，乙辛己丙至公卿，不贵即富，甲人平常');
    expect(corpus).toContain('因甲禄到寅卯宫有擎羊破格耳');
    expect(corpus).toContain('巨机丑未为下格');
    expect(corpus).toContain('女命巨机于卯酉，虽富贵不免淫佚，陷地下贱');
  });
});
