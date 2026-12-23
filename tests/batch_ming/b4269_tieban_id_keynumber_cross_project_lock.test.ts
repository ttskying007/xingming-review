/**
 * B4269 —— 铁板 ID 与**钥匙数**：提示词用"编造式"与"简化式"，引擎是八卦加则法 + 双模钥匙数
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   ① 「计算ID = (太玄总数×3 + S_Base + Perturbation) mod 8000」   ← 引擎里没有这个式子
 *   ② 「钥匙数校验 = (ID + 六亲数) mod 100，钥匙数匹配则条文有效」  ← 引擎实现带卦序因子与 %97+3 双模
 *
 * 引擎（`tieban_engine.ts`）：
 *   本命命运：`baseId = 3000 + (上卦太玄×10+下卦太玄)×50 + (互上太玄×10+互下太玄)`，候选 6 条（+0/+47/+94/−47/−94/+141）；
 *   流年：`8000 + ((太玄×7 + 流年太玄×13 + 变爻×17 + 刻数×11 + 加则基数) % 4000)`；
 *   钥匙数：`((clauseId + relativeNum × guaFactor) % 97 + 3) % 100`（guaFactor = (卦序+1)×3，未给卦序时 7），∈[0,10] 有效。
 *
 * ⇒ 提示词的两条式子都会让 AI 算出与 App 不同的 ID / 不同的"有效"判定，且不报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { baguaJiazeMethod } from '../../src/engine/tieban/tieban_engine.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const ENGINE = fs.readFileSync('src/engine/tieban/tieban_engine.ts', 'utf8');

describe('B4269 批命提示词铁板 ID/钥匙数 ↔ 铁板引擎对拍', () => {
  it('① 行为侧：八卦加则法 baseId 必须落在 destiny 域（3000 起），且候选 6 条间隔为 47', () => {
    const r = baguaJiazeMethod(0, 0, 0); // 乾上乾下
    expect(r.baseId).toBeGreaterThanOrEqual(3000);
    expect(r.clauseIds.length).toBe(6);
    const sorted = [...r.clauseIds].sort((a, b) => a - b);
    // 相邻差均为 47 的整数倍（传统候选取法）
    for (let i = 1; i < sorted.length; i++) {
      expect((sorted[i] - sorted[i - 1]) % 47).toBe(0);
    }
  });

  it('② 引擎源码侧：本命 baseId 与流年目标 ID 两个公式都在', () => {
    expect(ENGINE).toContain('const baseId = 3000 + group1 * 50 + group2;');
    expect(ENGINE).toContain('8000 + ((taixuanTotal * 7 + liunianTaixuan * 13 + bianYao * 17 + keNumber * 11 + jiazeBase) % 4000)');
  });

  it('③ 引擎源码侧：钥匙数是双模 + 卦序因子（不是简化的 (ID+六亲) mod 100）', () => {
    expect(ENGINE).toContain('return ((clauseId + relativeNum * guaFactor) % 97 + 3) % 100;');
    expect(ENGINE).toContain('const guaFactor = guaIndex !== undefined ? (guaIndex + 1) * 3 : 7;');
  });

  it('④ 文本侧：提示词必须写明引擎三条式子（含 %97+3 与卦序因子）', () => {
    expect(SRC).toContain('baseId = 3000 + (上卦太玄×10+下卦太玄)×50');
    expect(SRC).toContain('8000 + ((太玄总数×7 + 流年太玄×13 + 变爻×17 + 刻数×11 + 加则基数) mod 4000)');
    expect(SRC).toContain('mod 97 + 3) mod 100');
    expect(SRC).toContain('不得直接用简化式判有效');
  });

  it('⑤ 反证：简化式与引擎式在多数输入上取值不同，且存在"有效性判定相反"的输入', () => {
    const guaIndex = 2;
    const guaFactor = (guaIndex + 1) * 3;
    let differs = 0;
    let total = 0;
    let validityFlip = 0;
    for (let clauseId = 3561; clauseId <= 3570; clauseId++) {
      for (let relativeNum = 1; relativeNum <= 9; relativeNum++) {
        total++;
        const simple = (clauseId + relativeNum) % 100;
        const engineVal = ((clauseId + relativeNum * guaFactor) % 97 + 3) % 100;
        if (simple !== engineVal) differs++;
        const sv = simple >= 0 && simple <= 10;
        const ev = engineVal >= 0 && engineVal <= 10;
        if (sv !== ev) validityFlip++;
      }
    }
    expect(differs).toBe(total);          // 90 组全部不同
    expect(validityFlip).toBeGreaterThan(0); // 且存在判定相反的情形
  });
});
