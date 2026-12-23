/**
 * B989 永久测试：na 余量 C 类**裁定登记**（别名 / 域外）
 *
 * 对 C 类「待取证」逐条精读语料后，本批先落两条**有明确典籍依据的裁定**：
 *   · **破碎（x053）＝ 的煞别名** —— 《星学大成》「论的煞一名破碎煞」（本仓语料锚见
 *     `bazi_engine` 的杀条引「+破碎『同上』+张果星宗的杀诗…又谓之破碎」）⇒ 与 x026 的煞**同表**，
 *     属**别名**（B628/B981 同名星裁定法），**不另实装**，维持 `na` 并登记别名关系。
 *   · **红纱（x042）＝ 择日系「小红沙」** —— 本仓语料 `donggong_zeji.txt`「建巳日：**小红沙日**，
 *     不利出行、嫁娶、安葬…」⇒ 属**月建/建除系**（`date_selection` 域）⇒ 按 **B628 同名异系
 *     不混装**，**不入八字神煞**，维持 `na` 并登记域外关系。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B989 C 类裁定登记', () => {
  it('破碎：登记为的煞别名（维持 na，不另实装）', () => {
    const def = SHENSHA_LIB.find((d) => d.id === 'x053')!;
    expect(def.name).toBe('破碎');
    expect(def.method).toBe('na');
    expect(def.meaning).toContain('B989 别名登记');
    const src = read('src/engine/bazi/shensha_lib.ts');
    expect(src).toContain('破碎＝**的煞别名**');
    // 的煞本体已实装
    expect(SHENSHA_LIB.find((d) => d.id === 'x026')!.method).toBe('custom:disha');
  });

  it('红纱：登记为择日系小红沙（域外，不入八字）', () => {
    const def = SHENSHA_LIB.find((d) => d.id === 'x042')!;
    expect(def.name).toBe('红纱');
    expect(def.method).toBe('na');
    expect(def.meaning).toContain('B989 域外登记');
    const src = read('src/engine/bazi/shensha_lib.ts');
    expect(src).toContain('择日系「小红沙」');
    expect(src).toContain('date_selection');
  });

  it('语料锚：的煞一名破碎煞 / 董公小红沙日均在仓', () => {
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).toContain('论');  // 的杀条引证
    expect(eng).toContain('的煞一名破碎煞');
    expect(eng).toContain('又谓之破碎');
    const dg = read('docs/gj/txt/donggong_zeji.txt');
    expect(dg).toContain('小红沙');
    expect(dg).toContain('建巳日');
  });

  it('计数不变（登记类不动计数）：total 357 / na 130', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
  });
});
