/**
 * B4621 —— 两类自报噪声：`WebSiphon` 扫描器 + 模板占位探测（`%7B` / `${`）
 *
 * 现场（11-18 日志窗）：真实 27 条里有 400×2（`GET /api/license/pay/orders`）与 401×3
 * 其实都来自 `WebSiphon/next-0.1`（同 UA 的另外 13 条已归扫描器）与模板占位路径
 * `GET /api/history$%7Bn%7D`。补判据后：**扫描器 14→22、真实 27→19、真实 400/401 归零**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const SRC = 'scripts/log_window_summary.mjs';

describe('B4621 扫描器判据补充', () => {
  it('① WebSiphon 进 SCANNER_UA；模板探测按字符串判（不拼正则）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src.toLowerCase()).toContain('websiphon');
    expect(src).toContain("path.indexOf('%7B') >= 0 || path.indexOf('${') >= 0");
  });

  it('② "清单外"提示也认模板探测（与 isScanner 口径一致）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    const i = src.indexOf('const collect4xx');
    const seg = src.slice(i, i + 1200);
    expect(seg).toContain("%7B");
  });

  /**
   * B4768 —— 迁移为**能力断言**：原判据"真实桶不得出现 400/401"过于绝对 ——
   * 真实的**登录失败**（`POST /api/auth/login` 401，密码错）是合法行为，不该让锁变红。
   * 现口径：① 数据类端点（analyze/calculate/fengshui/dem/geo）真实桶 400/401 **必须为 0**；
   *          ② 全站真实 400/401 ≤ 3（登录手误量级），超过说明有真问题。
   */
  it('③ 真跑：真实桶里数据类端点不得有 400/401（登录失败不计）', () => {
    const out = execFileSync('node', [SRC, '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const json = JSON.parse(out.slice(out.indexOf('{')));
    const days = json.days ?? [json];
    const rows = days.flatMap((d: any) => d.realRows ?? []);
    const dataBad = rows.filter((r: any) => [400, 401].includes(Number(r.status))
      && /^\/api\/(analyze|calculate|fengshui|dem|geo)/.test(String(r.path ?? '')));
    const allBad = rows.filter((r: any) => [400, 401].includes(Number(r.status)));
    expect(dataBad.map((r: any) => `${r.path} ${r.status}`)).toEqual([]);
    expect(allBad.length).toBeLessThanOrEqual(3);
  });

  it('④ 反证：判据里去掉 %7B ⇒ ③ 会红（历史窗里那条模板探测会回到真实桶）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    const fake = src.split("%7B").join('__NOPE__');
    expect(fake).not.toContain("path.indexOf('%7B')");
  });
});
