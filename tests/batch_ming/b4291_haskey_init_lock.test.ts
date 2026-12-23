/**
 * B4291 —— `hasKey` 初值恒 `true` + 生成前置条件绑死 `window.aistudio`（B4290 之后的配套缺口）
 *
 * 现场（B4290 改完密钥解析后暴露的两处不配套）：
 *   ① `const [hasKey, setHasKey] = useState<boolean>(true);` —— 恒定"已有密钥"。
 *      独立部署、既无本机密钥也无内联密钥时，界面**不显示** `SELECT KEY` 按钮（`{!hasKey && …}`），
 *      用户只能等第一次生成失败后看到错误条。
 *   ② `if (!hasKey && window.aistudio?.openSelectKey) await handleOpenKey();`
 *      —— 前置条件里带 `window.aistudio`，而独立部署**没有这个 shim** ⇒ 本机录入兜底（B4290 加的）**永远进不去**。
 *
 * 处置：`hasKey` 初值改为"`resolveApiKey(...).source !== 'none'`"；生成前改为 `if (!hasKey)`，
 * 并在录入后仍拿不到 key 时**提前**给出 `no-key` 失败提示（而不是让 SDK 抛 `API_KEY … missing`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const APP = fs.readFileSync('批命/App.tsx', 'utf8');

describe('B4291 hasKey 初值与生成前判定', () => {
  it('① hasKey 初值来自 resolveApiKey（不再恒 true）', () => {
    expect(APP).not.toContain('const [hasKey, setHasKey] = useState<boolean>(true);');
    expect(APP).toMatch(/useState<boolean>\(\(\) =>\s*\n?\s*resolveApiKey\(/);
    expect(APP).toContain(".source !== 'none'");
  });

  it('② 生成前不再用 window.aistudio 作为前置条件', () => {
    expect(APP).not.toContain('if (!hasKey && window.aistudio?.openSelectKey)');
    expect(APP).toContain('if (!hasKey) {');
  });

  it('③ 录入后仍无 key ⇒ 提前给 no-key 提示并 return（不让 SDK 抛英文原文）', () => {
    expect(APP).toContain("title: '尚未配置 API 密钥'");
    expect(APP).toContain('kind: \'no-key\'');
    // 该分支必须在调用 generateLifeCandles 之前（用索引位置断言）
    const idxGuard = APP.indexOf("title: '尚未配置 API 密钥'");
    const idxCall = APP.indexOf('await generateLifeCandles(');
    expect(idxGuard).toBeGreaterThan(0);
    expect(idxCall).toBeGreaterThan(idxGuard);
  });

  it('④ SELECT KEY 按钮仍在（hasKey=false 时可见）', () => {
    expect(APP).toContain('{!hasKey && (');
    expect(APP).toContain('SELECT KEY');
  });

  it('⑤ 反证：把初值改回恒 true，① 的判据会红', () => {
    const tampered = APP.replace(/useState<boolean>\(\(\) =>[\s\S]{0,200}?source !== 'none',?\s*\)/, 'useState<boolean>(true)');
    expect(tampered).not.toContain(".source !== 'none'");
  });
});
