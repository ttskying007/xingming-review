/**
 * B2453 P0 — 测试进程覆写真实库守卫锁
 *
 * 背景：2026-10-06 实锤事故——auth.ts fire-and-forget 异步 saveStore（注册/登录地域回填）
 *       + storeFilePath()/configFilePath() 每次现算路径 → vitest fork worker 在 afterAll
 *       删除 LICENSE_DATA_FILE 后，迟到的异步回填把 tmp 测试库写回真实路径，
 *       server/data/license_data.json 的 users 表被覆写为只剩探针账号（真实用户行丢失）。
 *
 * 锁三层守卫：
 *   1) data_store.saveStore：VITEST && !LICENSE_DATA_FILE → warn + 拒写真实库
 *   2) config_store.saveConfig：VITEST && !CONFIG_FILE && file=默认真实路径 → warn + 拒写
 *   3) auth.ts 注册/登录地域回填：store 路径漂移（env 切换竞态）→ 放弃本次写盘
 *
 * 安全设计：测试前后对真实库/真实配置做内容快照对照，若守卫失效导致误写则 afterEach 自动还原，
 *          保证测试自身永远不会损坏真实数据。
 */
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { AddressInfo } from 'net';
import { saveStore, loadStore } from '../../server/data_store';
import { saveConfig, configFilePath } from '../../server/config_store';
import { authRouter } from '../../server/routes/auth';
import { setRegionResolverForTest } from '../../server/middleware/activityLog';

const REAL_STORE = path.resolve(process.cwd(), 'server', 'data', 'license_data.json');
const REAL_CONFIG = path.resolve(process.cwd(), 'server', 'data', 'config.json');
const TMP_DIR = path.resolve(process.cwd(), 'tests', 'server');
const SECRET = 'b2453'.repeat(8);
const TMP_CONFIG = path.join(TMP_DIR, '.tmp_b2453_config.json');

/** 注册/登录用例统一隔离：CONFIG_FILE 指向验证码全关的 tmp 配置（防读到真实配置开关） */
function isolateConfig(): void {
  process.env.CONFIG_FILE = TMP_CONFIG;
  tmpFiles.add(TMP_CONFIG);
  saveConfig({ register: { emailVerify: false, smsVerify: false, mode: 'none' } }, TMP_CONFIG);
}

const tmpFiles = new Set<string>();
const snapshot: Record<string, string | null> = {};

function tmpPath(name: string): string {
  const p = path.join(TMP_DIR, name);
  tmpFiles.add(p);
  return p;
}

/** 守卫失效兜底：若真实文件被测试进程误写，自动还原快照 */
function guardRealFiles(): void {
  for (const [f, before] of Object.entries(snapshot)) {
    let after: string | null = null;
    try {
      after = fs.readFileSync(f, 'utf8');
    } catch {
      after = null;
    }
    if (after !== before) {
      console.warn(`[b2453] 守卫失效检测：真实文件 ${f} 被误写，自动还原快照`);
      if (before === null) fs.rmSync(f, { force: true });
      else fs.writeFileSync(f, before, 'utf8');
    }
  }
}

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(authRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

afterEach(() => {
  // 环境还原（模拟 worker afterAll 的真实场景：先删 env 再清 tmp 文件）
  delete process.env.LICENSE_DATA_FILE;
  delete process.env.LICENSE_JWT_SECRET;
  delete process.env.CONFIG_FILE;
  for (const f of tmpFiles) {
    for (const p of [f, `${f}.bak`]) if (fs.existsSync(p)) fs.rmSync(p);
  }
  tmpFiles.clear();
  setRegionResolverForTest(null);
  guardRealFiles();
});

describe('B2453 saveStore 兑底守卫（vitest 进程拒写真实库）', () => {
  it('守卫生效：VITEST 且未设 LICENSE_DATA_FILE 时拒绝写 server/data/license_data.json', () => {
    snapshot[REAL_STORE] = fs.existsSync(REAL_STORE) ? fs.readFileSync(REAL_STORE, 'utf8') : null;
    // 模拟事故现场：worker afterAll 已删除 LICENSE_DATA_FILE，迟到的 saveStore 试图落盘
    const realBefore = fs.existsSync(REAL_STORE) ? fs.readFileSync(REAL_STORE, 'utf8') : null;
    saveStore(loadStore()); // 若守卫失效会把空库覆写进真实路径
    const realAfter = fs.existsSync(REAL_STORE) ? fs.readFileSync(REAL_STORE, 'utf8') : null;
    expect(realAfter).toBe(realBefore); // 真实库未被触碰
  });

  it('守卫不误伤：设置了 LICENSE_DATA_FILE 时正常写 tmp 隔离文件', () => {
    const storeFile = tmpPath('.tmp_b2453_store_ok.json');
    process.env.LICENSE_DATA_FILE = storeFile;
    const store = loadStore();
    saveStore(store);
    expect(fs.existsSync(storeFile)).toBe(true);
    // 往返幂等：再存一次后 loadStore 结果稳定（首次读空文件返回精简 EMPTY，
    // 落盘后 sanitize 会补齐 payOrders/moduleFlags/auditLogs，故比第二轮）
    const r1 = loadStore();
    saveStore(r1);
    expect(loadStore()).toEqual(r1);
  });
});

describe('B2453 saveConfig 兑底守卫（vitest 进程拒写真实配置）', () => {
  it('守卫生效：VITEST 且未设 CONFIG_FILE 时拒绝写默认真实配置文件', () => {
    snapshot[REAL_CONFIG] = fs.existsSync(REAL_CONFIG) ? fs.readFileSync(REAL_CONFIG, 'utf8') : null;
    const realBefore = fs.existsSync(REAL_CONFIG) ? fs.readFileSync(REAL_CONFIG, 'utf8') : null;
    saveConfig({ admin: { token: 'b2453-should-not-persist' } }); // file 参数缺省 = 真实路径
    const realAfter = fs.existsSync(REAL_CONFIG) ? fs.readFileSync(REAL_CONFIG, 'utf8') : null;
    expect(realAfter).toBe(realBefore); // 真实配置未被触碰
  });

  it('守卫不误伤：显式传 tmp 文件路径时正常写入', () => {
    const cfgFile = tmpPath('.tmp_b2453_config_ok.json');
    const merged = saveConfig({ admin: { token: 'b2453-tmp-ok' } }, cfgFile);
    expect(fs.existsSync(cfgFile)).toBe(true);
    expect(merged.admin.token).toBe('b2453-tmp-ok');
  });
});

describe('B2453 auth 地域回填路径漂移守卫（注册/登录 fire-and-forget）', () => {
  it('注册回填：等待期间 env 切换导致 store 路径漂移 → 放弃写盘，不落到漂移后的路径', async () => {
    snapshot[REAL_STORE] = fs.existsSync(REAL_STORE) ? fs.readFileSync(REAL_STORE, 'utf8') : null;
    const store1 = tmpPath('.tmp_b2453_drift_1.json');
    const store2 = tmpPath('.tmp_b2453_drift_2.json');
    isolateConfig();
    process.env.LICENSE_DATA_FILE = store1;
    process.env.LICENSE_JWT_SECRET = SECRET;
    // 地域解析延迟 200ms，期间模拟 worker env 切换（store1 → store2）
    setRegionResolverForTest(() => new Promise(r => setTimeout(() => r('测试省测试市'), 200)));
    await withServer(async base => {
      const res = await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '漂移守卫', phone: '13800002453', email: 'b2453@test.local',
          password: 'b2453-password', source: 'B2453 锁测试',
        }),
      });
      expect(res.status).toBe(200);
      // 注册响应已返回但地域回填仍在途——此刻切换 env（模拟 afterAll/并行用例改写）
      process.env.LICENSE_DATA_FILE = store2;
      await new Promise(r => setTimeout(r, 400)); // 等回填 promise 完成
    });
    // 回填若未守卫会把 store1 的库（含 ipRegion 回填）写到 store2
    expect(fs.existsSync(store2)).toBe(false);
    // store1 的同步注册数据不受影响（同步 saveStore 在切换前已完成）
    expect(fs.existsSync(store1)).toBe(true);
  });

  it('登录回填：同样受路径漂移守卫保护', async () => {
    snapshot[REAL_STORE] = fs.existsSync(REAL_STORE) ? fs.readFileSync(REAL_STORE, 'utf8') : null;
    const store1 = tmpPath('.tmp_b2453_login_1.json');
    const store2 = tmpPath('.tmp_b2453_login_2.json');
    isolateConfig();
    process.env.LICENSE_DATA_FILE = store1;
    process.env.LICENSE_JWT_SECRET = SECRET;
    // 预置用户：直接通过注册建号（同步落盘），再走登录触发回填
    setRegionResolverForTest(() => new Promise(r => setTimeout(() => r('测试省测试市'), 200)));
    await withServer(async base => {
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '登录守卫', phone: '13800002454', email: 'b2454@test.local',
          password: 'b2454-password', source: 'B2453 锁测试',
        }),
      });
      expect(reg.status).toBe(200);
      await new Promise(r => setTimeout(r, 400)); // 等注册回填落地
    });
    process.env.LICENSE_DATA_FILE = store1;
    await withServer(async base => {
      const login = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '13800002454', password: 'b2454-password' }),
      });
      expect(login.status).toBe(200);
      process.env.LICENSE_DATA_FILE = store2;
      await new Promise(r => setTimeout(r, 400));
    });
    expect(fs.existsSync(store2)).toBe(false);
  });
});
