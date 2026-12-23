import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4969 —— `restart:prod` **自证前先等新进程稳定**（不改结构、不重试）
 *
 * 现场（B4967）：`restart:prod` 报"部署自证未通过"，而**紧接着单跑 `npm run verify:prod` 得到 6/6**
 * —— 同一构建、几秒之隔。`verify_prod` 的"公网可达"（1–4 次重试）与"历史库自洽"在刚重启的窗口里读冷态。
 *
 * **B4967 曾试过"失败重试"** —— 却因把 `verify.on('exit', (vcode) => {` 改成 `await verifyOnce()` 的块、
 * 而内部嵌套的 `});` 没跟着改 ⇒ `SyntaxError` ⇒ 回退。
 * 本批换**风险最小**的做法：**spawn 前 `await` 3 秒**（`VERIFY_SETTLE_MS` 可覆盖，0=不等）。
 */

describe('B4969 restart:prod 自证前等待', () => {
  const SRC = 'scripts/restart_prod.mjs';

  it('① spawn `verify_prod` **之前**有 settle 等待', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const settleIdx = s.indexOf('VERIFY_SETTLE_MS');
    const spawnIdx = s.indexOf("['scripts/verify_prod.mjs']");
    expect(settleIdx).toBeGreaterThan(0);
    expect(spawnIdx).toBeGreaterThan(settleIdx);
  });

  it('② 等待可配（`VERIFY_SETTLE_MS`，默认 3000）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain("process.env.VERIFY_SETTLE_MS ?? 3000");
  });

  it('③ **反证**：**没有**引入"失败重试"的重排（结构未被改动 —— B4967 的教训）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    // 仍在用 `verify.on('exit', (vcode) => {`（没改成 `await verifyOnce()`）
    expect(s).toContain("verify.on('exit', (vcode) => {");
    expect(s).not.toContain('verifyOnce');
  });

  it('④ `.env.example` 登记了 `VERIFY_SETTLE_MS`（运维开关必须有文档）', () => {
    expect(fs.readFileSync('.env.example', 'utf8')).toContain('VERIFY_SETTLE_MS=3000');
  });
});
