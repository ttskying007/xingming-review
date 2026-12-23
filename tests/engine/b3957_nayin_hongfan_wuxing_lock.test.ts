/**
 * B3957 — 纳音双山 / 洪范：纳音与卦五行查不到就落「土」/「乾·金」，判"比和 +10 / 生扶 +8/+18"
 *
 * 旧写法：
 *  · `nayin.ts`：`nayinWuxing` 末尾 `: '土'`（纳音空串也算土）、`SHUANGSHAN_WUXING[坐山] ?? '土'`、
 *    `baguaNaJia[日干] ?? '乾'` + `BAGUA_WUXING[卦] ?? '金'` ⇒ 未知日干也判「与双山比和 +8」；
 *  · `hongfan.ts`：`HONGFAN_WUXING[坐山] ?? '土'` + 纳音末尾 `: '土'` ⇒ 按土判「生扶 +18 / 比和 +10」。
 *
 * 处置：一律空串 + 显式双条件（两侧都解析才比较）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const N = fs.readFileSync('src/engine/date_selection/nayin.ts', 'utf8');
const H = fs.readFileSync('src/engine/date_selection/hongfan.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3957 纳音/洪范五行', () => {
  it('锁1：两文件代码里不再有 `?? \'土\'` / `?? \'乾\'` / `?? \'金\'`', () => {
    for (const [name, src] of [['nayin', N], ['hongfan', H]] as const) {
      const c = code(src);
      expect(c.includes("?? '土'"), name).toBe(false);
      expect(c.includes("?? '乾'"), name).toBe(false);
      expect(c.includes("?? '金'"), name).toBe(false);
    }
  });

  it('锁2：纳音五行未知 ⇒ 空串（不再末尾兜土）', () => {
    for (const [name, src] of [['nayin', N], ['hongfan', H]] as const) {
      expect(src, name).toContain("nayin.endsWith('土') ? '土' : ''");
    }
  });

  it('锁3：比和/生克比较都有"两侧已解析"双条件', () => {
    expect(N).toContain('nayinWuxing && shuangshanWuxing && nayinWuxing === shuangshanWuxing');
    expect(N).toContain('guaWuxing && shuangshanWuxing && guaWuxing === shuangshanWuxing');
    expect(H).toContain('hongfanWuxing && nayinWuxing && hongfanWuxing === nayinWuxing');
    expect(H).toContain('hongfanWuxing && nayinWuxing && (');
  });
});
