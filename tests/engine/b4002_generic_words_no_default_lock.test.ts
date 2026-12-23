/**
 * B4002 — other 档收尾（第二批）：五处**泛化词**兜底
 *
 * ```ts
 * TENGOD_DOMAIN[god] || "该领域"            // 哪一领域？等于没说
 * TIBAN_DOMAIN_LABEL[d] ?? "流年"           // 「流年」是个领域名 ⇒ 所有未知域看起来都属流年
 * DAXIAN_READINGS[gua] ?? "消息卦之象"      // 那是**具体卦象解释**，不是“没有值”
 * basisMap[name] || "传统神煞推算"          // 听起来有据，实际什么都没说
 * effectMap[type] || "中性"                 // 吉凶混同
 * ```
 * 泛化词让「表里没这条」与「本来就该这么写」在输出上不可区分（B3993 同族）。
 *
 * 处置：一律改成**能看出缺表**的说法：`该十神未归类` / `未收录领域（原值）` / `该卦断语未收录` /
 * `未收录依据（该神煞暂无出处条目）` / `吉凶未收录`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const GDI = fs.readFileSync('src/engine/bazi/geju_dayun_interaction.ts', 'utf8');
const TB = fs.readFileSync('src/engine/tieban/tieban_engine.ts', 'utf8');
const SZ = fs.readFileSync('src/engine/shaozi/shaozi_yuanhuiyunshi.ts', 'utf8');
const QZ = fs.readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B4002 泛化词兜底', () => {
  it('锁1：五处泛化词全部退场，替换为可辨识缺表的说法', () => {
    expect(code(GDI).includes('|| "该领域"')).toBe(false);
    expect(GDI).toContain('该十神未归类');
    expect(code(TB).includes('TIBAN_DOMAIN_LABEL[nearest.domain] ?? "流年"')).toBe(false);
    expect(TB).toContain('未收录领域（');
    expect(code(SZ).includes('?? "消息卦之象"')).toBe(false);
    expect(SZ).toContain('该卦断语未收录');
    expect(code(QZ).includes('|| "传统神煞推算"')).toBe(false);
    expect(QZ).toContain('未收录依据（该神煞暂无出处条目）');
    expect(code(QZ).includes('|| "中性"')).toBe(false);
    expect(QZ).toContain('吉凶未收录');
  });

  it('锁2：正常路径不受影响（有表值时仍输出表值）', () => {
    expect(GDI).toContain('TENGOD_DOMAIN[dominantTenGod] ?? "该十神未归类"'); // ?? 只在缺值时生效
    expect(SZ).toContain('DAXIAN_READINGS[level.shiGua]');
    expect(QZ).toContain('basisMap[s.name] ??');
  });
});
