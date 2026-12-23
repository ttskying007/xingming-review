/**
 * B1777 永久锁：袁世凯造（1859-09-16，项城 113.87/33.03，时辰不详取午时标注）。
 * 史实锚点：1912-03 就任中华民国大总统；1915-12 称帝（改元洪宪）；1916-06-06 卒（帝制撤销后）。
 * 判定（红线遵从 B1351 体例）：
 *   - 四柱/起运 TP：己未 癸酉 丁巳 丙午；丁卯大运@1912。
 *   - 1915 帝制：CAREER_RISE/REPUTATION_EVENT 命中 = 语义近域 TP。
 *   - 1916 卒年：死亡/健康红线禁输出；WEALTH_LOSS（帝制撤销/失势）= 部分近域。
 *   - 1912 就任大总统：CAREER 域事件缺席 = FN 诚实登记。
 * 口径：useTrueSolarTime:true（113.87E → 真太阳时修正）；时柱敏感项仅作参考。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';

let rep: any;
beforeAll(async () => {
  rep = await compileFullReport('1859-09-16 12:00', 113.87, 33.03, { useTrueSolarTime: true });
}, 120_000);

describe('B1777 袁世凯造对拍锁', () => {
  it('锁1 定锚：四柱（己未 癸酉 丁巳 丙午）', () => {
    const bc: any = rep.baziChart;
    const gz = (p: any) => `${p.gan}${p.zhi}`;
    expect(gz(bc.year)).toBe('己未');
    expect(gz(bc.month)).toBe('癸酉');
    expect(gz(bc.day)).toBe('丁巳');
    expect(gz(bc.hour)).toBe('丙午');
  });

  it('锁2 起运链 TP：丁卯@1912（大总统任期始）', () => {
    const lucks: any[] = rep.baziChart.majorLucks;
    const dm = lucks.find((l) => l.startYear === 1912);
    expect(dm?.ganzhi).toBe('丁卯');
  });

  it('锁3 1915 帝制年：CAREER_RISE/REPUTATION 语义近域 TP', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : [];
    const y1915 = evs.filter((e) => (e.year ?? e.lunarYear) === 1915);
    const types = y1915.map((e) => String(e.type ?? e.eventType));
    expect(types.some((t) => /CAREER_RISE|REPUTATION/.test(t))).toBe(true);
  });

  it('锁4 1916 卒年：死亡红线禁输出；WEALTH_LOSS 失势近域命中', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : [];
    const y1916 = evs.filter((e) => (e.year ?? e.lunarYear) === 1916);
    for (const e of y1916) {
      expect(String(e.type ?? e.eventType)).not.toMatch(/DEATH|HEALTH/);
    }
    const types = y1916.map((e) => String(e.type ?? e.eventType));
    expect(types).toContain('WEALTH_LOSS');
  });

  it('锁5 FN 档案：1912 就任大总统 CAREER 域缺席（诚实登记，防静默变绿）', () => {
    const evs: any[] = Array.isArray(rep.eventInference) ? rep.eventInference : [];
    const y1912 = evs.filter((e) => (e.year ?? e.lunarYear) === 1912);
    const careerHit = y1912.some((e) => /CAREER/.test(String(e.type ?? e.eventType)));
    expect(careerHit).toBe(false); // FN 显式锁定：修复后应翻转为 true 并同步删除本锁
  });
});
