/**
 * B4362 —— **点文件探测**（`/api/.flaskenv` 这类）用**结构判据**而非名词清单
 *
 * 现场（2026-11-13 03:10–04:44，B4349/B4358/B4359 全部部署之后的窗口）：
 * ```
 * 请求 704 条 ｜ 已自报探针 204 条 ｜ 非探针 129 条 ｜ 非探针错误 **1** 条
 * 唯一那条：401 GET /api/.flaskenv（Flask 漏洞扫描）
 * ```
 * 它被列进「⚠ 清单外路径（多半该补扫描器清单）」—— 而 `SCANNER_PATH` 是**名词清单**，
 * B4099 已经补过 3 版、每版都漏一两个。点文件是**结构特征**：本应用没有任何以 `.` 开头的 `/api` 路由。
 *
 * 处置：新增 `SCANNER_DOTFILE = /^\/api\/\.[A-Za-z0-9_.-]+/`，并让 isScanner 与"清单外提示"**共用**这一判据
 * （此前两处口径不一致：已归扫描器、却仍在"清单外"里出现）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const SRC = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');
const runJsonDay = (day: string) => {
  const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', day, day, '--json'], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(out).days?.[0] ?? {};
};

describe('B4362 点文件探测归扫描器', () => {
  it('① 源码：SCANNER_DOTFILE 存在，且 isScanner 与"清单外"两处都用它（口径一致）', () => {
    expect(SRC).toContain('SCANNER_DOTFILE');
    expect(SRC).toMatch(/SCANNER_DOTFILE\.test\(path\)/);
    expect(SRC).toMatch(/if \(SCANNER_DOTFILE\.test\(p\)\) return false;/);
  });

  it('② 真数据：13 号 `/api/.flaskenv` 不再出现在「清单外路径」里，且计入扫描器', () => {
    const d = runJsonDay('20261113');
    const foreign = (d.unregisteredTop ?? []).map(([k]: [string, number]) => k);
    expect(foreign.some((k: string) => k.includes('.flaskenv'))).toBe(false);
    expect(d.scannerRequests).toBeGreaterThanOrEqual(1);
  });

  it('③ 反证：本应用真实路由不受影响（`/api/history` 等仍算真实，11 号真实桶数量级不变）', () => {
    const d = runJsonDay('20261111');
    expect(d.realRequests).toBeGreaterThan(200);
    const realPaths = (d.realRows ?? []).map((r: any) => String(r.path));
    expect(realPaths.some((p: string) => p.includes('/api/fengshui/yin'))).toBe(true);
  });

  it('④ 判据本身：正则只吃"点文件"，不吃正常段（源码字符串自证）', () => {
    const re = eval(SRC.match(/export const SCANNER_DOTFILE = (\/.*?\/);/)?.[1] ?? '/^$/');
    expect(re.test('/api/.flaskenv')).toBe(true);
    expect(re.test('/api/.git/config')).toBe(true);
    expect(re.test('/api/history')).toBe(false);
    expect(re.test('/api/calculate')).toBe(false);
    expect(re.test('/api/util/.hidden')).toBe(false);   // 只认"紧跟 /api/ 的点文件"
  });
});
