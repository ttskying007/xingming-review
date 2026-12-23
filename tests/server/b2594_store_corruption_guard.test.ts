/**
 * B2594 data_store loadStore 表级损毁守卫锁
 *
 * 背景（B2593 P0 事故）：外部脚本把 license_data.json users 写成数组化坏键 ["1"]，
 * sanitizeRows 静默清空全部账号行且无任何告警 → 真实用户登录必 401（登录失败才暴露）。
 * 守卫：loadStore 在 sanitize 之前检测 ①top 表类型异常（array/标量）②users 行级脏数据，
 * console.error 醒目横幅 + 原文隔离快照 <file>.corrupt-<ISO>（同签名只快照一次）。
 *
 * 锁覆盖：
 *  1) users 数组坏形态 → 返回空表 + 横幅告警 + .corrupt- 快照落盘；
 *  2) users 对象混入脏行 → 好行保留 + 脏行计数告警；
 *  3) 健康库零告警零快照；
 *  4) 同签名二次 load 不重复快照（去重）；
 *  5) devices 数组等其他表同样被检测；
 *  6) 隔离快照为原文逐字节 copy（保真坏形态）。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let tmpDir = '';
let storeFile = '';
let realErrLog: typeof console.error;
let errOutput: string[];

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b2594-'));
  storeFile = path.join(tmpDir, 'license_data.json');
  process.env.LICENSE_DATA_FILE = storeFile;
  realErrLog = console.error;
  errOutput = [];
  console.error = (...args: unknown[]) => { errOutput.push(args.map(String).join(' ')); };
});

afterEach(() => {
  console.error = realErrLog;
  delete process.env.LICENSE_DATA_FILE;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function corruptSnaps(): string[] {
  return fs.readdirSync(tmpDir).filter((f) => f.includes('.corrupt-'));
}

describe('B2594 loadStore 表级损毁守卫', () => {
  it('users 数组坏形态（B2593 事故形态 ["1"]）→ 空表+横幅+corrupt 快照', async () => {
    // B2593 实录形态：数组化坏键，元素非合法行
    fs.writeFileSync(storeFile, JSON.stringify({ users: ['1'], devices: {} }));
    const { loadStore } = await import('../../server/data_store.ts');
    const store = loadStore();
    expect(store.users).toEqual({});
    expect(errOutput.join('\n')).toContain('users 表类型异常(array');
    expect(errOutput.join('\n')).toContain('授权库损毁告警');
    const snaps = corruptSnaps();
    expect(snaps.length).toBe(1);
    // 快照保真：与原文逐字节一致
    expect(fs.readFileSync(path.join(tmpDir, snaps[0]))).toEqual(fs.readFileSync(storeFile));
  });

  it('users 对象混入脏行 → 好行保留+计数告警', async () => {
    fs.writeFileSync(storeFile, JSON.stringify({
      users: {
        u_good: { userId: 'u_good', name: '好行', createdAt: 1 },
        u_bad: { name: '缺 userId 的脏行' },
        ['"1"']: '纯标量坏行',
      },
    }));
    const { loadStore } = await import('../../server/data_store.ts');
    const store = loadStore();
    expect(Object.keys(store.users)).toEqual(['u_good']);
    expect(errOutput.join('\n')).toContain('2 行脏数据');
  });

  it('健康库零告警零快照', async () => {
    fs.writeFileSync(storeFile, JSON.stringify({
      users: { u_ok: { userId: 'u_ok', createdAt: 1 } },
      devices: { d_ok: { deviceId: 'd_ok', firstSeen: 1 } },
      grants: { d_ok: [{ module: 'bazi', expiresAt: 9999999999999 }] },
      userGrants: { u_ok: [{ module: 'bazi', expiresAt: 9999999999999 }] },
    }));
    const { loadStore } = await import('../../server/data_store.ts');
    const store = loadStore();
    expect(store.users.u_ok).toBeTruthy();
    expect(errOutput.join('')).not.toContain('损毁');
    expect(corruptSnaps().length).toBe(0);
  });

  it('同签名二次 load 只快照一次（去重）', async () => {
    fs.writeFileSync(storeFile, JSON.stringify({ users: ['1'] }));
    const { loadStore } = await import('../../server/data_store.ts');
    loadStore();
    loadStore();
    loadStore();
    expect(corruptSnaps().length).toBe(1);
    // 重复告警仍会发（提示仍处损毁态）但不重复隔离
    expect(errOutput.filter((s) => s.includes('不重复隔离')).length).toBe(2);
  });

  it('devices 数组等其他表同样被检测', async () => {
    fs.writeFileSync(storeFile, JSON.stringify({ devices: ['x'], grants: 'oops' }));
    const { loadStore } = await import('../../server/data_store.ts');
    loadStore();
    const all = errOutput.join('\n');
    expect(all).toContain('devices 表类型异常(array');
    expect(all).toContain('grants 表类型异常(string');
  });
});
