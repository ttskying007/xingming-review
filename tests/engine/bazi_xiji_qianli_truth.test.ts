/**
 * B211 永久测试：喜忌模型全量对拍——《千里命稿》评断篇明文喜忌 vs getXiJiElements / determineYongshenMatch
 * 语料：docs/gj/txt/qianli_minggao.txt（评断篇 四柱喜忌 + 潘例大运岁运段）
 * 真值（韦千里明文）：
 *  陆·乾 丙生子月正官格用甲印：喜木火，最忌金（土水"非所喜"弱忌，方向对齐）
 *  潘·坤 庚生丑月伤官泛溺：    喜火土木，最忌金水（B209 泛溺通道 + B211 干层湿燥之辨）
 *  詹·乾 甲生辰月偏财格用子印：喜水木，忌土火（金不忌=杀生印，评分层 B207 已覆盖，集合层 defer）
 *  陈·乾 癸生午月偏财格用壬劫：喜金水，忌火土，尤忌木
 *  王·坤 甲生酉月正官格：      "固无所谓喜忌"（无明文，不对拍）
 * 生日复用 B207 批次 reverseSearchBirthBazi 反推结果（四柱已由 B207 永久测试锁定）。
 *
 * B211 修复链：
 *  ① bazi_scoring 泛溺通道：克食伤行（土）入喜（B209 过度收窄，依据喜忌段+岁运段双明文）
 *  ② xiJiMeta.fanNi 元数据穿透评分层→BaziScoring→大运详批层
 *  ③ determineYongshenMatch 干层湿燥之辨：戊（堤岸止水→喜）vs 己（卑湿激怒→忌），
 *     依据潘例岁运段「以戊字最佳」/「若用丑中己土，非但不能制水，且激水之怒」+滴天髓
 *     「戊土固重」任氏注「高厚刚燥」vs「己土卑湿之体」；助泛/泛溺干支救判（运贵在於支取，神峰通考）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';

const CASES = [
  { id: '陆·乾', iso: '1883-12-08T22:00', gender: '男', pillars: '癸未 甲子 丙戌 己亥', xi: ['木', '火'], ji: ['金'] },
  { id: '潘·坤', iso: '1913-01-19T22:00', gender: '女', pillars: '壬子 癸丑 庚子 丁亥', xi: ['火', '土', '木'], ji: ['金', '水'] },
  { id: '詹·乾', iso: '1900-04-21T08:00', gender: '男', pillars: '庚子 庚辰 甲子 戊辰', xi: ['水', '木'], ji: ['土', '火'] },
  { id: '陈·乾', iso: '1912-06-16T12:00', gender: '男', pillars: '壬子 丙午 癸亥 戊午', xi: ['金', '水'], ji: ['火', '土', '木'] },
];

describe('B211 喜忌模型对拍（千里命稿评断篇）', () => {
  it('四柱锁定 + 四例喜忌集合全对齐', { timeout: 900000 }, async () => {
    for (const c of CASES) {
      const rep = await compileFullReport(c.iso, 121.47, 31.23, { useTrueSolarTime: false }, 'Asia/Shanghai', c.gender);
      const s: any = (rep as any).baziScoring;
      const bc: any = (rep as any).baziChart;
      const gz = [bc?.year?.ganzhi, bc?.month?.ganzhi, bc?.day?.ganzhi, bc?.hour?.ganzhi].join(' ');
      expect(gz, `${c.id} 四柱锁定`).toBe(c.pillars);
      for (const x of c.xi) expect(s.xiElements, `${c.id} 喜含${x}`).toContain(x);
      for (const j of c.ji) expect(s.jiElements, `${c.id} 忌含${j}`).toContain(j);
    }
  }, 900000);

  it('潘例带级 ym：干层湿燥之辨（戊申喜/己酉忌/庚戌支救喜/助泛干支忌）', { timeout: 900000 }, async () => {
    const rep = await compileFullReport('1913-01-19T22:00', 121.47, 31.23, { useTrueSolarTime: false }, 'Asia/Shanghai', '女');
    const s: any = (rep as any).baziScoring;
    const dd: any[] = s?.dayunDetails || [];
    expect(dd.length, '大运带数').toBeGreaterThan(0);
    const ymOf = (gz: string): string | undefined => {
      const d = dd.find((x) => (x.dayunGanZhi ?? x.ganzhi) === gz);
      return d?.ym ?? d?.yongshenMatch;
    };
    // 韦千里明文：戊申「以戊字最佳」/ 己酉「己土不足制水」bad / 庚戌「戌中藏火土」good /
    // 辛亥「及笄应多周折」bad / 壬子丁未水火两忌 bad / 丙午乙巳喜向 good
    expect(ymOf('戊申'), '戊申=喜（堤岸止水）').toBe('喜');
    expect(ymOf('己酉'), '己酉=忌（卑湿激怒）').toBe('忌');
    expect(ymOf('庚戌'), '庚戌=喜（干坏戌中火土支救）').toBe('喜');
    expect(ymOf('辛亥'), '辛亥=忌（助泛无支救）').toBe('忌');
    expect(ymOf('壬子'), '壬子=忌（伏泛）').toBe('忌');
    expect(ymOf('丁未'), '丁未=忌（断源不力）').toBe('忌');
    expect(ymOf('丙午'), '丙午=喜（火土喜向）').toBe('喜');
    expect(ymOf('乙巳'), '乙巳=喜（木火喜向）').toBe('喜');
  }, 900000);
});
