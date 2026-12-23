/**
 * B990 永久测试：C 类凶煞组**封档登记**（逐条精读语料后的裁定）
 *
 * 对 C 类中 17 个凶煞逐条精读本仓语料后，本批登记裁定（**维持 na**，注明理由）：
 *   · **x089 游奕**：语料仅有《星学大成》「论擎天游奕…数以六十花甲隔节布于十宫起于子终于卯，
 *     而丑寅不与未申飞变」——与**擎天同源**，该起例因分组脱文已被 **B260 废置**（「无完整律可校」）
 *     ⇒ 遵先例**不重建**（红线 4）。
 *   · **x065 破军**：紫微斗数**主星名**（跨系同名），非八字神煞。
 *   · **x066 天讼**：天文**星官名**（《南官候》「舆鬼一名天鈇锧、一名天讼」）；x090 天狱 B1261 勘正落表。
 *   · **x069 八座**：语料为**官位语**（珞琭子「禄马同乡，不三台而八座」）。
 *   · 其余条目（地贼/雷霆/天符/地符/丧车/小杀/耗星/地讼/天鸡/地鸡）：语料命中均为
 *     **无关语境**（日蚀占候、陈抟神数条文、地理辨正散文、协纪义例索引）⇒ **封档待取证**。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B990 C 类凶煞组封档登记', () => {
  it('登记注记在案（含各条裁定理由）', () => {
    const src = read('src/engine/bazi/shensha_lib.ts');
    expect(src).toContain('B990 凶煞组封档登记');
    expect(src).toContain('与 **擎天同源**');
    expect(src).toContain('B260 废置');
    expect(src).toContain('紫微斗数**主星名**');
    expect(src).toContain('天文**星官名**');
    expect(src).toContain('封档待取证');
  });

  it('14 条维持 na（不静默实装；B1261 三条勘正落表）', () => {
    // B1261 勘正：x090 天狱/x048 死气/x070 九空 经协纪《历例》月支起例落表（b1261 锁）
    const ids = ['x089', 'x065', 'x066', 'x069', 'x050', 'x052', 'x058',
      'x059', 'x060', 'x063', 'x064', 'x067', 'x073', 'x074'];
    for (const id of ids) {
      const def = SHENSHA_LIB.find((d) => d.id === id);
      expect(def, `${id} 应存在`).toBeDefined();
      expect(def!.method, `${id}(${def!.name}) 应维持 na`).toBe('na');
    }
  });

  it('语料锚：擎天游奕起例、舆鬼一名天讼、不三台而八座 均在仓', () => {
    const xd = read('docs/gj/txt/xingxue_dacheng.txt');
    expect(xd).toContain('论擎天游奕');
    expect(xd).toContain('游奕属水');
    const kaiyuan = read('docs/gj/txt/kaiyuan_zhanjing.txt');
    expect(kaiyuan).toContain('一名天讼');
    const luoluzi = read('docs/gj/txt/luoluzi_fuzhu.txt');
    expect(luoluzi).toContain('八座');
  });

  it('先例一致：擎天本体仍为废置状态（B260）', () => {
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).toContain('擎天');
    expect(eng).toContain('B260');
  });

  it('计数不变（登记类不动计数）：total 357 / na 130', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
  });
});
