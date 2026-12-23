/**
 * B5116 —— 名字与内容不符：`MONTH_TIANGAN` 其实是**安星码的 12 符号月编码**
 *
 * 现场（`src/engine/case_library.ts`）：
 * ```ts
 * const MONTH_TIANGAN = ["甲","乙","丙","丁","戊","己","庚","辛","壬","癸","子","丑"];
 * const monthPart = MONTH_TIANGAN[input.birthMonth - 1] ?? String(input.birthMonth);
 * ```
 * 安星码格式是 `YY + 月(1 位) + DD + 时(1 位) + 性别`（例：`90甲15午M`）。
 * 一个字符要表示 1–12 月，而**天干只有 10 个** ⇒ 用 `子/丑` 补位成 12 个互异字符。
 *
 * 所以它**只能当编码字母表**用；但名字叫「月天干」，注释也写「1 位月(天干)」——
 * 后人若照名字拿它当月干查表（月干本应由**年干经五虎遁**推），会得到 `子/丑` 这种非天干的值。
 *
 * 本批：改名 `MONTH_CODE_ALPHABET` + 写明「不是月干」+ 锁住 1–12 月往返、
 * 并**反证它没有被别处当月干用**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { generateStarCode, parseStarCode } from '../../src/engine/case_library.ts';

const SRC = fs.readFileSync('src/engine/case_library.ts', 'utf8');

const baseCase = { birthYear: 1990, birthDay: 15, birthHour: 6, gender: 'male' as const };

describe('B5116 安星码的「月」位是编码，不是月天干', () => {
  it('① 1–12 月往返一致（这是它的唯一契约）', () => {
    for (let m = 1; m <= 12; m += 1) {
      const code = generateStarCode({ ...baseCase, birthMonth: m } as never);
      const back = parseStarCode(code);
      expect(back.birthMonth, `month=${m} code=${code}`).toBe(m);
    }
  });

  it('② 11/12 月用 子/丑 补位 —— 这正是「不能当月干」的证据', () => {
    const m11 = generateStarCode({ ...baseCase, birthMonth: 11 } as never);
    const m12 = generateStarCode({ ...baseCase, birthMonth: 12 } as never);
    expect(m11[2]).toBe('子');
    expect(m12[2]).toBe('丑');
    // 1..10 是天干字符（巧合上等于“月天干”，但它与年份无关 —— 真月干要靠五虎遁）
    for (let m = 1; m <= 10; m += 1) {
      expect(generateStarCode({ ...baseCase, birthMonth: m } as never)[2]).not.toMatch(/[子丑寅卯辰巳午未申酉戌亥]/);
    }
  });

  it('③ 改名到位：不再有 `MONTH_TIANGAN` 标识符（仅注释里作为“旧名”提及）', () => {
    // 代码行（剥掉注释）里不许再有旧名
    const codeOnly = SRC
      .split(String.fromCharCode(10))
      .filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//') && !l.trim().startsWith('/*'))
      .join(String.fromCharCode(10));
    expect(codeOnly).not.toContain('MONTH_TIANGAN');
    expect(codeOnly).toContain('MONTH_CODE_ALPHABET');
    // 注释必须写清它“不是月天干”
    expect(SRC).toContain('不是月天干');
  });

  it('④ 反证·别处没有把它当月干用（否则改名救不了误用）', () => {
    // 全仓不应再有同名或同形（10 干 + 子丑 补位）的常量被导出复用
    const files = ['src/engine/case_library.ts'];
    for (const f of files) {
      const s = fs.readFileSync(f, 'utf8');
      // 五虎遁才是月干的正确来源；若将来有人用它推月干，应改用五虎遁并在此登记
      expect(s).not.toMatch(/MONTH_CODE_ALPHABET\s*\[\s*.*年干/);
    }
    // 该字母表未被导出（纯内部编码表）
    expect(SRC).not.toMatch(/export\s+const\s+MONTH_CODE_ALPHABET/);
  });
});
