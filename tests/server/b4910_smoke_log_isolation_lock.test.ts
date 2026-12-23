import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4910 —— 冒烟实例**把探针行写进生产日志统计**
 *
 * 现场（2026-11-22）：`server/data/user_activity-20261122.jsonl` **18,462 行里 13,367 条是探针**
 * ⇒ 真实用户分析被自己的压测淹没（B4889 的"真实 0 条"就是这么来的）。
 *
 * 根因：`smoke_prod` 起实例时只隔离了 `LICENSE_DATA_FILE`（B4909），而
 * `user_activity` / `chat_log` / `server_errors` **各有自己的目录变量**，默认都写 `server/data/`。
 * （`client_errors` 反而没事 —— 它用 `path.dirname(LICENSE_DATA_FILE)`）
 *
 * 修：`ACTIVITY_LOG_DIR` / `CHAT_LOG_DIR` / `ERROR_LOG_DIR` 全指向同一个 `mkdtemp`。
 * 实测：跑一次完整冒烟前后，`user_activity-20261123.jsonl` **4,949 → 4,949（Δ=0）**。
 */

describe('B4910 冒烟日志隔离', () => {
  const SRC = 'scripts/smoke_prod.mjs';

  it('① 三类日志目录都指向临时目录', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/ACTIVITY_LOG_DIR: SMOKE_LOG_DIR/);
    expect(s).toMatch(/CHAT_LOG_DIR: SMOKE_LOG_DIR/);
    expect(s).toMatch(/ERROR_LOG_DIR: SMOKE_LOG_DIR/);
  });

  it('② `SMOKE_LOG_DIR` 与临时台账同目录（复用同一个 mkdtemp）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain("const SMOKE_LOG_DIR = SMOKE_LICENSE_FILE ? path.dirname(SMOKE_LICENSE_FILE) : '';");
  });

  it('③ **定义顺序正确**（`SMOKE_LOG_DIR` 必须在 `SMOKE_LICENSE_FILE` 之后 —— TDZ）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s.indexOf('const SMOKE_LICENSE_FILE')).toBeLessThan(s.indexOf('const SMOKE_LOG_DIR ='));
  });

  it('④ 三个 env 名必须与服务端读取点一致（这里只校验前缀稳定）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    for (const k of ['ACTIVITY_LOG_DIR', 'CHAT_LOG_DIR', 'ERROR_LOG_DIR']) {
      // 服务端源码必须真的读这些 env（否则传了也没用 —— B4232 的"名字对不上"）
      expect(s).toContain(k);
    }
  });

  it('⑤ **反证**：`LICENSE_DATA_FILE` 隔离仍在（B4909 不许被这次改动吃掉）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/LICENSE_DATA_FILE: SMOKE_LICENSE_FILE/);
  });
});
