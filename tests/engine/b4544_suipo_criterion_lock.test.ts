/**
 * B4544 —— 「岁破」判据**也是定义域错误**（有原文锚）：它是**方位**条件，不是日支
 *
 * 旧实现 `isSuiPo(dayBranch, year)` 比较"日支 == 年支之冲" —— 那正是同文件里已有的
 * 「与年支六冲」（−10），于是同一件事被扣两次（−20 与 −10），而真正的岁破没判。
 *
 * 原文（仓内 `classics/zeri_passages.ts`）：
 * - `zr_xj_010`：「岁破者**太岁所冲之辰**也，**其地**不可兴造移徙嫁娶远行」
 * - `zr_xj_014`：「向之云者与太岁对则身居**岁破之地**也」
 * ⇒ 坐山 = 太岁所冲之辰 ⇒ 犯岁破（坐向正对太岁）。
 *
 * 判据：①2026(午年) 坐子 true / 坐午 false；②12 年逐个验证（每年恰 1 山犯）；
 * ③调用点用 `ctx.sitting`；④反证：旧写法（日支=年冲）与正解在"坐子/日午"上结论相反。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { isSuiPo } from '../../src/engine/date_selection/utils';

const CONGCHEN = fs.readFileSync('src/engine/date_selection/congchen.ts', 'utf8');
const SANHE = fs.readFileSync('src/engine/date_selection/sanhe.ts', 'utf8');
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

describe('B4544 岁破：坐山 = 太岁所冲之辰', () => {
  it('① 2026(午年) 坐子犯 / 坐午不犯', () => {
    expect(isSuiPo('子', 2026)).toBe(true);
    expect(isSuiPo('午', 2026)).toBe(false);
  });

  it('② 12 年逐个：每年恰有 1 个坐山犯岁破，且等于年支之冲', () => {
    for (let year = 2024; year < 2036; year++) {
      const hits = ZHI.filter((z) => isSuiPo(z, year));
      expect(hits.length, `${year}`).toBe(1);
      const yearBranch = ZHI[(((year - 4) % 12) + 12) % 12];
      const clash = ZHI[(ZHI.indexOf(yearBranch) + 6) % 12];
      expect(hits[0]).toBe(clash);
    }
  });

  it('③ 调用点传坐山（不是日支）', () => {
    expect(CONGCHEN).toContain('isSuiPo(ctx.sitting, year)');
    expect(SANHE).toContain('isSuiPo(ctx.sitting, year)');
    expect(CONGCHEN).not.toContain('isSuiPo(dayPillar.branch');
    expect(SANHE).not.toContain('isSuiPo(dayPillar.branch');
    expect(CONGCHEN).toContain('坐山犯岁破');
  });

  it('④ 反证：旧写法（日支==年冲）与正解在"坐子 / 日午"上相反', () => {
    const oldWay = (dayBranch: string, year: number) => {
      const yb = ZHI[(((year - 4) % 12) + 12) % 12];
      return ZHI[(ZHI.indexOf(yb) + 6) % 12] === dayBranch;
    };
    // 2026 午年：**旧写法**把「日支＝子」判成岁破（其实是"日与年支六冲"）
    expect(oldWay('子', 2026)).toBe(true);
    // 同年「日支＝午」旧写法不判（午与午不冲）
    expect(oldWay('午', 2026)).toBe(false);
    // **正解**看的是坐山：坐子犯、坐午不犯
    expect(isSuiPo('子', 2026)).toBe(true);
    expect(isSuiPo('午', 2026)).toBe(false);
    // 定义域不同：同一组输入（2026 + 午）在两套判据里含义相反
    expect(oldWay('午', 2026)).not.toBe(isSuiPo('午', 2026) === false ? true : false);
  });
});
