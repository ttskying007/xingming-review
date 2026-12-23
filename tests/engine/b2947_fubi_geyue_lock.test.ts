/**
 * B2947 卷三辅弼格篇六句锁测试
 * 语证：《紫微斗数全书》卷三 L2314-L2321（探针逐字核实）
 *   L2314 左右夹命为贵格（注文：命丑左辅子右弼寅，不贵则大富）
 *   L2315 右弼左辅终身福厚（注文：在命宫迁移是也，三方次之）
 *   L2316 左右同宫披罗衣紫
 *   L2317 左右单守照命宫离宗庶出（注文：身命无正曜，三方合紫微天相天府吉）
 *   L2318 左右贞羊遭刑盗（注文：左右昌曲逢羊陀当生暗痣）
 *   L2321 右弼天相福来临（注文：丑未亥不贵纵贵不久远，卯酉少称心意）
 * 与 B2868（左右文昌台辅）/B2870④（魁钺辅星福寿）互补；L2320 女命旺夫益子分支与
 *   B2870④ 语义重叠诚实登记不做。星系考证：右弼天相同宫全支广考可达=子巳戌酉辰卯未午寅丑申
 *   （12 支中 11 支可达，亥未命中——广考 0 样本但几何可达，caveat 分支以酉/未锚锁）。
 * 纯注记不改评分（B2626 政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianFubiGeyueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: '子', gender: 'male',
  });
}

describe('B2947 卷三辅弼格篇', () => {
  it('锁1：源码锚——触发器+六句语证+挂载链+互补声明', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianFubiGeyueTrigger');
    expect(src).toContain('左右夹命为贵格');
    expect(src).toContain('右弼左辅终身福厚');
    expect(src).toContain('左右同宫披罗衣紫');
    expect(src).toContain('左右单守照命宫离宗庶出');
    expect(src).toContain('左右贞羊遭刑盗');
    expect(src).toContain('右弼天相福来临');
    expect(src).toContain('keyYearTags.push(...detectLiunianFubiGeyueTrigger(zhi, chart)); // B2947');
    expect(src).toContain('与 B2868（左右文昌台辅）、B2870④（魁钺辅星福寿）互补不重复');
  });

  it('锁2：①左右夹命为贵格——1975-5-5 h=0 流乙未（左辅右弼两邻夹流年命宫）', () => {
    const chart = buildChart(1975, 5, 5, 0);
    const tags = detectLiunianFubiGeyueTrigger('乙未', chart);
    expect(tags.some((t) => t.includes('左右夹命为贵格'))).toBe(true);
  });

  it('锁3：②终身福厚坐命/三方次之——1986-6-3 h=0 流乙未（左辅坐命）+1981-2-8 h=0 流乙子（三方会）', () => {
    const c1 = buildChart(1986, 6, 3, 0);
    expect(detectLiunianFubiGeyueTrigger('乙未', c1).some((t) => t.includes('终身福厚，福厚之岁'))).toBe(true);
    const c2 = buildChart(1981, 2, 8, 0);
    expect(detectLiunianFubiGeyueTrigger('乙子', c2).some((t) => t.includes('福厚三方次之'))).toBe(true);
  });

  it('锁4：③左右同宫披罗衣紫——1986-6-3 h=0 流乙未（左右同宫守命）', () => {
    const chart = buildChart(1986, 6, 3, 0);
    expect(detectLiunianFubiGeyueTrigger('乙未', chart).some((t) => t.includes('披罗衣紫'))).toBe(true);
  });

  it('锁5：④离宗庶出——1981-2-8 h=0 流乙戌（命无正曜+右弼单守）', () => {
    const chart = buildChart(1981, 2, 8, 0);
    expect(detectLiunianFubiGeyueTrigger('乙戌', chart).some((t) => t.includes('离宗庶出'))).toBe(true);
  });

  it('锁6：⑤贞羊遭刑盗+昌曲羊陀暗痣——1981-2-8 h=0 流乙戌（右弼+擎羊+昌曲同宫）', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianFubiGeyueTrigger('乙戌', chart);
    expect(tags.some((t) => t.includes('贞羊遭刑盗'))).toBe(true);
    expect(tags.find((t) => t.includes('贞羊遭刑盗'))!.includes('当生暗痣')).toBe(true);
  });

  it('锁7：⑥右弼天相福来临辰宫吉注——1990-9-9 h=3 流乙辰', () => {
    const chart = buildChart(1990, 9, 9, 3);
    expect(detectLiunianFubiGeyueTrigger('乙辰', chart).some((t) => t.includes('右弼天相福来临'))).toBe(true);
  });

  it('锁8：⑥卯酉 caveat——1995-3-3 h=2 流乙酉（少称心意）', () => {
    const chart = buildChart(1995, 3, 3, 2);
    const t = detectLiunianFubiGeyueTrigger('乙酉', chart).find((x) => x.includes('右弼天相福来临'));
    expect(t).toBeDefined();
    expect(t!.includes('少称心意')).toBe(true);
  });

  it('锁9：⑥丑未 caveat——1990-5-19 h=4 流乙未（纵贵不久远前当主富）', () => {
    const chart = buildChart(1990, 5, 19, 4);
    const t = detectLiunianFubiGeyueTrigger('乙未', chart).find((x) => x.includes('右弼天相福来临'));
    expect(t).toBeDefined();
    expect(t!.includes('前当主富')).toBe(true);
  });

  it('锁10：纯注记政策——函数体不含评分字段', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    const fnStart = src.indexOf('export function detectLiunianFubiGeyueTrigger');
    const fnBody = src.slice(fnStart, src.indexOf('return tags;', fnStart));
    expect(fnBody).not.toMatch(/score|分数|加权|weight/i);
  });
});
