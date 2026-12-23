/**
 * B1257 — C 类神煞外部语料采集封档锁
 *
 * 背景：B989 曾裁定 C 类（na）神煞中「破碎＝的煞别名」「红纱＝择日域外」并封档九空/天鸡等
 *   八字语境缺失。B1257 完成外部网络采集闭环：
 *   1. 《星平会海》卷五「诸凶星类」全 3 页（算准网 OCR 本）入仓 → 命中「破碎煞…即同的杀」
 *      —— B989 别名裁定的**第二独立源**（原引《星学大成》「论的煞一名破碎煞」）。
 *   2. 同书「诸吉星类」「诸论吉凶起例」「卷首十二宫吉星凶神注」亦入仓，**零命中**
 *      九空/八座/天鸡/地鸡/雷霆/天符/地符/死气（作为独立年支煞）。
 *   3. 《神峰通考》全六卷（太乙书局）核对：卷一「破碎」为张神峰**批判**「以生年一字定煞」
 *      语境（反证），卷六「死气」为五行死地非煞 → 均非起例语证。
 *   4. 《命理探源》「起例」为推年法，非神煞起例。
 *
 * 结论：C 类剩余 na 项（九空/八座/天鸡/地鸡/雷霆/天符/地符/死气）维持 na；
 *   破碎（x053）维持 na＋双源锚注释。本锁固化：语料在仓、x053 锚文本、C 类 na 快照不回归。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

// B1261 勘正：x048 死气/x070 九空经协纪辨方书《历例》月支起例落表（见 b1261 锁）——
const C_CLASS_REMAIN_NA = ['x050', 'x052', 'x058', 'x059', 'x069', 'x073', 'x074'] as const;
const C_CLASS_NAMES: Record<string, string> = {
  x050: '地贼', x052: '雷霆', x058: '天符', x059: '地符',
  x069: '八座', x073: '天鸡', x074: '地鸡',
};

describe('B1257 C 类外部语料采集封档', () => {
  it('语料锚①：《星平会海·诸凶星类》在仓且命中破碎起例原文', () => {
    const x = read('docs/gj/txt/xingping_huihai_j5_xiongxing.txt');
    expect(x).toContain('增补星平会海命学全书');
    expect(x).toContain('诚实标注');
    // 破碎煞起例（OCR 本原文，含讹字「扎」）
    expect(x).toContain('破碎煞');
    expect(x).toContain('鸡头粉碎');
    expect(x).toContain('即同的杀');
  });

  it('语料锚②：诸吉星类/起例/卷首注在仓（B1257 零命中封档对象）', () => {
    const j = read('docs/gj/txt/xingping_huihai_j5_jixing_qili.txt');
    expect(j).toContain('诸吉星类');
    expect(j).toContain('诸论吉凶起例');
    expect(j).toContain('十二宫吉星凶神注');
  });

  it('x053 破碎：双源锚注释（B989 + B1257 星平会海），维持 na', () => {
    const def = SHENSHA_LIB.find((d) => d.id === 'x053')!;
    expect(def.method).toBe('na');
    expect(def.meaning).toContain('B989 别名登记');
    expect(def.meaning).toContain('B1257 双源锚');
    expect(def.meaning).toContain('星平会海');
    expect(def.meaning).toContain('即同的杀');
  });

  it('C 类剩余 na 项快照不变：八座/天鸡/地鸡/雷霆/天符/地符/地贼 均 na（九空/死气 B1261 落表）', () => {
    for (const id of C_CLASS_REMAIN_NA) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def.method, `${id} ${C_CLASS_NAMES[id]}`).toBe('na');
      expect(def.base, `${id} 名义起例基准`).toBe('年支');
    }
  });

  it('B989 锁不回归：的煞本体仍实装、红纱仍域外登记', () => {
    expect(SHENSHA_LIB.find((d) => d.id === 'x026')!.method).toBe('custom:disha');
    expect(SHENSHA_LIB.find((d) => d.id === 'x042')!.method).toBe('na');
  });
});
