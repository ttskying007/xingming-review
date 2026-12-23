import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { extractInterfaceKeys, classifyKey, TARGETS } from '../../scripts/audit_layout_design_consumption.mjs';

/**
 * B4844 —— 门店 / 居家布局的「引擎产出 vs 面板消费」三态审计
 *
 * 为什么需要：`audit:details-gaps` 只覆盖**阴宅/阳宅**（`details` 是 `Record<string, unknown>`）。
 * 门店/居家是**强类型结果**（`ShopLayoutDesign` / `ResidentialLayoutDesign`）——
 * 读错字段 `tsc` 会报错，但**"算出来没人读"**不会报错（B4070/B4241 同族）。
 *
 * 本次实测（负结论）：
 * `shop` 14 键（direct 13 / generic 1 / **none 0**）｜ `residential` 7 键（direct 7 / **none 0**）。
 */

const NL = String.fromCharCode(10);

describe('B4844 门店/居家布局字段消费', () => {
  it('① 纯函数 extractInterfaceKeys：只取**顶层**键（跳过嵌套对象/数组元素内部）', () => {
    const src = [
      'export interface Demo {',
      '  a: string;',
      '  b?: number;',
      '  nested: { inner: string; deeper: { x: number }; };',
      '  list: Array<{ k: string }>;',
      '  union: "x" | "y";',
      '}',
    ].join(NL);
    expect(extractInterfaceKeys(src, 'Demo')).toEqual(['a', 'b', 'nested', 'list', 'union']);
  });

  it('② 纯函数 classifyKey：direct / generic / none 三态', () => {
    expect(classifyKey('foo', ['const x = design.foo;']).verdict).toBe('direct');
    expect(classifyKey('foo', ['const x = design.foo?.bar;']).verdict).toBe('direct');
    expect(classifyKey('foo', ['Object.entries(details).map(...)']).verdict).toBe('generic');
    expect(classifyKey('foo', ['const x = 1;']).verdict).toBe('none');
  });

  it('③ 反证：无读者键必须被判 none（判据不是恒 direct）', () => {
    const r = classifyKey('definitelyNobodyReadsThis', ['const x = design.cashRegister;']);
    expect(r.verdict).toBe('none');
  });

  it('④ 真仓库：门店 / 居家**都 0 无读者**（负结论，但会随新增字段变化）', () => {
    const results = TARGETS.filter((t) => fs.existsSync(t.engine)).map((t) => {
      const keys = extractInterfaceKeys(fs.readFileSync(t.engine, 'utf8'), t.interfaceName);
      const walk = (d: string, out: string[] = []): string[] => {
        if (!fs.existsSync(d)) return out;
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
          const p = `${d}/${e.name}`;
          if (e.isDirectory()) walk(p, out);
          else if (/\.(tsx?|jsx?)$/.test(e.name)) out.push(p);
        }
        return out;
      };
      const sources = t.panelDirs.flatMap((d) => walk(d)).map((f) => fs.readFileSync(f, 'utf8'));
      const none = keys.map((k) => classifyKey(k, sources)).filter((r) => r.verdict === 'none');
      return { id: t.id, keys: keys.length, none };
    });
    for (const r of results) {
      expect(r.keys, `${r.id} 键数异常（提取器可能失效）`).toBeGreaterThan(3);
      expect(r.none.map((x) => x.key), `${r.id} 出现无读者键`).toHaveLength(0);
    }
  });

  it('⑤ 源码：工具与 npm 入口都在（否则没人会跑）', () => {
    expect(fs.existsSync('scripts/audit_layout_design_consumption.mjs')).toBe(true);
    expect(fs.readFileSync('package.json', 'utf8')).toContain('"audit:layout-design"');
  });
});
