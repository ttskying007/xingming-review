/**
 * B4271 —— 钥匙数：**提示词里共 4 处**，B4269 只修了 1 处（其余 3 处仍是简化式）
 *
 * B4269 把「铁板条文匹配完整逻辑」改成引擎实现后，同一文件里还有：
 *   L23  「钥匙数二次校验：(ID+六亲数)mod100必须∈[0,10]」
 *   L354 「钥匙数有效阈值：(ID+六亲数)mod100 ∈ [0,10]」
 *   L355 「钥匙数重算规则：若 (ID + 六亲数) mod100 ∉ [0,10] …」
 *   L708 「计算公式：钥匙数=(ID+对应六亲数) mod 100」（在**未发送**的 PROMPT_FORMAT 段）
 * 引擎实现是 `((clauseId + relativeNum × (卦序+1)×3) % 97 + 3) % 100`，简化式判"有效"会给出相反结论（B4269 反证：90 组全部取值不同）。
 *
 * 本锁：**全文件**任何"钥匙数 = (ID+六亲数) mod 100"式写法都必须消失（除显式标注为参照的说明），
 * 且引擎式子至少出现在 4 处（对应 4 个业务位置）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const LINES = SRC.split(String.fromCharCode(10));

describe('B4271 批命提示词钥匙数：全文所有出现处口径统一', () => {
  it('① 简化式不许以"公式"身份出现（任意写法）', () => {
    const bad = LINES.filter((l) =>
      /钥匙数[^\n]{0,10}[=＝]\s*\(\s*ID\s*\+\s*(对应)?六亲数\s*\)\s*mod\s*100/.test(l),
    );
    expect(bad, `仍是简化式：${bad.map((l) => l.trim().slice(0, 40)).join(' | ')}`).toEqual([]);
  });

  it('② 简化式也不许作为"有效阈值"判据出现', () => {
    // 允许"显式标注为参照"的那一处（「古籍简化式…仅作参照」）
    const bad = LINES.filter((l) => /\(ID ?\+ ?六亲数\)\s*mod ?100\s*(∈|∉)/.test(l) && !l.includes('仅作参照'));
    expect(bad, `仍是简化阈值：${bad.map((l) => l.trim().slice(0, 40)).join(' | ')}`).toEqual([]);
  });

  it('③ 引擎式子至少 4 处（对应 4 个业务位置：总则/铁板逻辑/阈值/格式段）', () => {
    const hits = LINES.filter((l) => l.includes('mod 97'));
    expect(hits.length).toBeGreaterThanOrEqual(4);
  });

  it('④ 位置覆盖：总则(23 附近)/铁板逻辑/有效阈值/格式段(2.2) 都要有', () => {
    expect(SRC).toContain('钥匙数二次校验');
    expect(SRC).toContain('钥匙数（引擎实现）');
    expect(SRC).toContain('钥匙数有效阈值');
    expect(SRC).toContain('计算公式：钥匙数 =');
  });

  it('⑤ 反证：把简化式塞回任意一处 ⇒ ①或②必须红', () => {
    const tampered = SRC.replace('钥匙数有效阈值：((ID + 六亲数×(卦序+1)×3) mod 97 + 3) mod 100', '钥匙数有效阈值：(ID+六亲数)mod100');
    const bad = tampered.split(String.fromCharCode(10)).filter((l) => /\(ID ?\+ ?六亲数\)\s*mod ?100\s*(∈|∉)/.test(l));
    expect(bad.length).toBeGreaterThan(0);
  });
});
