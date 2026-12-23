/**
 * R15 需求⑤ — 活动日志 / IP 归属 / 画像聚合 / telemetry 端点测试
 *
 * 覆盖（对齐计划步骤5 性能与安全要求）：
 *   - isPrivateIp：IPv4 私网段 / IPv6 ULA·链路本地 / IPv4-mapped 归一化
 *   - parseClientIp：xff 链取最左非私有 IP；全私有/无 xff 退回 remoteAddress
 *   - resolveIpRegion：测试注入 + 内网不解析 + 10min TTL 缓存命中 + 清理
 *   - activityLogMiddleware：/api/* 记录 + body 脱敏（password/token → [REDACTED]）+ 非 api 不记
 *   - 画像聚合：totalRequests/totalStayMs/avgStayMs/activeDays/activeHours(24桶)/topPaths/topRegions
 *   - JSONL 落盘：flushActivityQueue 写盘、readRecentActivity 倒序读取
 *   - cleanupOldActivityLogs：30 天保留期清理
 *   - deleteUserActivity：合规删除用户画像
 *   - telemetry 端点：202 契约 / type 白名单 400 / durationMs 收敛 / IP 服务端解析不采信客户端
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import type { Request } from 'express';
import {
  isPrivateIp,
  parseClientIp,
  resolveIpRegion,
  setRegionResolverForTest,
  clearRegionCacheForTest,
  activityLogMiddleware,
} from '../../server/middleware/activityLog';
import {
  recordActivity,
  activityFilePath,
  activityLogDir,
  profilesFilePath,
  flushActivityQueue,
  flushProfiles,
  getUserProfile,
  readRecentActivity,
  cleanupOldActivityLogs,
  deleteUserActivity,
  setActivityLogDirForTest,
  clearActivityStateForTest,
} from '../../server/data_store';
import { telemetryRouter } from '../../server/routes/telemetry';

/** 等待 finish → resolveIpRegion().then(recordActivity) 微任务链落定 */
const settle = () => new Promise<void>(r => setTimeout(r, 30));

let tmpDir = '';

beforeEach(() => {
  // 先清状态（clearActivityStateForTest 会把目录重定向置 null），再设测试目录
  clearActivityStateForTest();
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'activity-log-'));
  setActivityLogDirForTest(tmpDir);
});

afterEach(() => {
  clearActivityStateForTest();
  setRegionResolverForTest(null);
  clearRegionCacheForTest();
  delete process.env.ACTIVITY_LOG_DISABLED;
  if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

// ═══════════════════════════════════════
// isPrivateIp
// ═══════════════════════════════════════

describe('isPrivateIp', () => {
  it('IPv4 私网/保留段判定', () => {
    expect(isPrivateIp('10.0.0.1')).toBe(true);        // 10/8
    expect(isPrivateIp('172.16.0.1')).toBe(true);      // 172.16/12 下界
    expect(isPrivateIp('172.31.255.255')).toBe(true);  // 上界
    expect(isPrivateIp('172.32.0.1')).toBe(false);     // 界外（公网）
    expect(isPrivateIp('192.168.1.1')).toBe(true);     // 192.168/16
    expect(isPrivateIp('127.0.0.1')).toBe(true);       // 回环
    expect(isPrivateIp('169.254.1.1')).toBe(true);     // 链路本地
    expect(isPrivateIp('0.0.0.0')).toBe(true);
    expect(isPrivateIp('8.8.8.8')).toBe(false);        // 公网
    expect(isPrivateIp('114.114.114.114')).toBe(false);
  });

  it('IPv6 与 IPv4-mapped 判定', () => {
    expect(isPrivateIp('::1')).toBe(true);                    // 回环
    expect(isPrivateIp('fc00::1')).toBe(true);                // ULA fc00::/7
    expect(isPrivateIp('fd12:3456::1')).toBe(true);
    expect(isPrivateIp('fe80::1')).toBe(true);                // 链路本地 fe80::/10
    expect(isPrivateIp('2001:4860:4860::8888')).toBe(false);  // 公网
    expect(isPrivateIp('::ffff:127.0.0.1')).toBe(true);       // IPv4-mapped 归一化
  });
});

// ═══════════════════════════════════════
// parseClientIp
// ═══════════════════════════════════════

describe('parseClientIp', () => {
  const mkReq = (headers: Record<string, unknown>, remote = '127.0.0.1') =>
    ({ headers, socket: { remoteAddress: remote } }) as unknown as Request;

  // TRUST_PROXY=1 时采信 xff 链（nginx 等反代场景）；未开启时直接取 remoteAddress（防伪造头）
  beforeEach(() => { process.env.TRUST_PROXY = '1'; });
  afterEach(() => { delete process.env.TRUST_PROXY; });

  it('xff 链取最左非私有 IP（nginx 反代场景）', () => {
    expect(parseClientIp(mkReq({ 'x-forwarded-for': '8.8.8.8, 10.0.0.1' }))).toBe('8.8.8.8');
    expect(parseClientIp(mkReq({ 'x-forwarded-for': '10.0.0.1, 8.8.8.8, 192.168.1.1' }))).toBe('8.8.8.8');
  });

  it('全链私有 / 无 xff 时退回 remoteAddress', () => {
    expect(parseClientIp(mkReq({ 'x-forwarded-for': '10.0.0.1, 192.168.1.1' }, '203.0.113.5'))).toBe('203.0.113.5');
    expect(parseClientIp(mkReq({}, '203.0.113.7'))).toBe('203.0.113.7');
  });

  it('多值 xff 头（数组）取最左非私有', () => {
    expect(parseClientIp(mkReq({ 'x-forwarded-for': ['8.8.8.8', '1.1.1.1'] }))).toBe('8.8.8.8');
  });

  it('TRUST_PROXY 未开启（默认）时不采信 xff，直接取 remoteAddress（防伪造头）', () => {
    delete process.env.TRUST_PROXY;
    expect(parseClientIp(mkReq({ 'x-forwarded-for': '8.8.8.8' }, '10.0.0.2'))).toBe('10.0.0.2');
    expect(parseClientIp(mkReq({ 'x-forwarded-for': ['8.8.8.8'] }, '192.168.1.9'))).toBe('192.168.1.9');
  });

  it('IPv4-mapped IPv6（::ffff: 前缀）归一化为纯 IPv4（Node 对 IPv4 客户端常报此格式）', () => {
    delete process.env.TRUST_PROXY;
    expect(parseClientIp(mkReq({}, '::ffff:127.0.0.1'))).toBe('127.0.0.1');
    expect(parseClientIp(mkReq({}, '::ffff:8.8.8.8'))).toBe('8.8.8.8');
    process.env.TRUST_PROXY = '1';
    expect(parseClientIp(mkReq({ 'x-forwarded-for': '::ffff:1.2.3.4' }, '10.0.0.2'))).toBe('1.2.3.4');
  });
});

// ═══════════════════════════════════════
// resolveIpRegion
// ═══════════════════════════════════════

describe('resolveIpRegion', () => {
  it('内网/本地 IP 一律不解析（不调用解析器）', async () => {
    const resolver = vi.fn(async () => '中国·广东·广州');
    setRegionResolverForTest(resolver);
    await expect(resolveIpRegion('10.0.0.1')).resolves.toBeNull();
    await expect(resolveIpRegion('::1')).resolves.toBeNull();
    expect(resolver).not.toHaveBeenCalled();
  });

  it('公网 IP 走注入解析器；10min TTL 缓存命中后不再调用', async () => {
    const resolver = vi.fn(async (ip: string) => `region:${ip}`);
    setRegionResolverForTest(resolver);
    await expect(resolveIpRegion('8.8.8.8')).resolves.toBe('region:8.8.8.8');
    await expect(resolveIpRegion('8.8.8.8')).resolves.toBe('region:8.8.8.8');
    expect(resolver).toHaveBeenCalledTimes(1);
    // 清缓存后可重新解析
    clearRegionCacheForTest();
    await expect(resolveIpRegion('8.8.8.8')).resolves.toBe('region:8.8.8.8');
    expect(resolver).toHaveBeenCalledTimes(2);
  });

  it('regionCache 容量上限：超限后淘汰最旧条目（Map 不无限增长）', async () => {
    const resolver = vi.fn(async (ip: string) => `region:${ip}`);
    setRegionResolverForTest(resolver);
    // 注入 5001 个不同公网 IP，超过容量上限（5000）→ 最旧的 1.0.0.0 被淘汰
    const N = 5001;
    const ips = Array.from({ length: N }, (_, i) => `1.0.${(i >> 8) & 0xff}.${i & 0xff}`);
    for (const ip of ips) await resolveIpRegion(ip);
    expect(resolver).toHaveBeenCalledTimes(N);
    // 最旧 IP 已被淘汰 → 再次解析重新调用解析器
    await resolveIpRegion(ips[0]);
    expect(resolver).toHaveBeenCalledTimes(N + 1);
    // 最近解析的 IP 仍在缓存 → 命中不重调
    await resolveIpRegion(ips[N - 1]);
    expect(resolver).toHaveBeenCalledTimes(N + 1);
  });
});

// ═══════════════════════════════════════
// activityLogMiddleware：请求记录 + body 脱敏
// ═══════════════════════════════════════

describe('activityLogMiddleware', () => {
  it('/api/* 请求记录 method/path/status/耗时 + body 脱敏，非 api 路径不记', async () => {
    const app = express();
    app.use(express.json());
    app.use(activityLogMiddleware);
    app.post('/api/test', (req, res) => res.json({ ok: true }));
    app.get('/health', (req, res) => res.json({ ok: true }));
    const srv = app.listen(0);
    await new Promise<void>(r => srv.on('listening', () => r()));
    const addr = srv.address() as AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;
    try {
      const resp = await fetch(`${base}/api/test`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: '张三', password: 'secret123', token: 'jwt-abc', nested: { passwordHash: 'x' } }),
      });
      expect(resp.status).toBe(200);
      await settle();
      expect(flushActivityQueue()).toBe(1);
      const rows = fs.readFileSync(activityFilePath(), 'utf8').trim().split('\n');
      const rec = JSON.parse(rows[0]);
      expect(rec.type).toBe('request');
      expect(rec.path).toBe('POST /api/test');
      expect(rec.status).toBe(200);
      expect(typeof rec.durationMs).toBe('number');
      expect(rec.bodyDigest).toContain('张三');
      expect(rec.bodyDigest).toContain('[REDACTED]');
      expect(rec.bodyDigest).not.toContain('secret123');
      expect(rec.bodyDigest).not.toContain('jwt-abc');
      expect(rec.bodyDigest).toContain('"passwordHash":"[REDACTED]"');
      // 非 /api/ 不记录
      await fetch(`${base}/health`);
      await settle();
      expect(flushActivityQueue()).toBe(0);
    } finally {
      await new Promise<void>(r => srv.close(() => r()));
    }
  });
});

// ═══════════════════════════════════════
// 画像聚合
// ═══════════════════════════════════════

describe('用户画像聚合（getUserProfile / flushProfiles）', () => {
  it('增量聚合 请求/停留/录入/计算/地图 各维度 + 活跃时段 24 桶 + Top 榜单', () => {
    recordActivity('request', { userId: 'u1', path: 'GET /api/x', status: 200, durationMs: 10 });
    recordActivity('request', { userId: 'u1', path: 'GET /api/x', status: 200, durationMs: 20 });
    recordActivity('stay', { userId: 'u1', durationMs: 1000 });
    recordActivity('stay', { userId: 'u1', durationMs: 2000 });
    recordActivity('calc', { userId: 'u1', path: 'engine:yin' });
    recordActivity('input', { userId: 'u1' });
    recordActivity('map', { userId: 'u1' });
    recordActivity('geo', { userId: 'u1', ipRegion: '中国·广东·广州' });
    recordActivity('geo', { userId: 'u1', ipRegion: '中国·广东·广州' });
    recordActivity('geo', { userId: 'u1', ipRegion: '中国·上海' });

    const p = getUserProfile('u1')!;
    expect(p).not.toBeNull();
    expect(p.totalRequests).toBe(2);
    expect(p.totalStayMs).toBe(3000);
    expect(p.avgStayMs).toBe(1500);
    expect(p.activeDays).toBe(1);
    expect(p.inputCount).toBe(1);
    expect(p.calcCount).toBe(1);
    expect(p.mapCount).toBe(1);
    // Top 榜单与活跃时段在 flushProfiles 时生成
    flushProfiles();
    expect(p.topPaths?.[0]).toBe('GET /api/x');
    expect(p.topRegions?.[0]).toBe('中国·广东·广州');
    expect(p.topRegions?.[1]).toBe('中国·上海');
    expect(p.activeHours).toBeDefined();
    expect(p.activeHours!.length).toBe(24);
    expect(p.activeHours!.reduce((a, b) => a + b, 0)).toBe(10); // 10 条记录全部计数
    expect(p.lastSeen).toBeGreaterThan(0);
  });

  it('flushProfiles 快照写盘（v2 格式），可经重启恢复', () => {
    recordActivity('calc', { userId: 'u9', path: 'engine:yang' });
    expect(flushProfiles()).toBeGreaterThan(0);
    const file = profilesFilePath();
    expect(fs.existsSync(file)).toBe(true);
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      version: number;
      profiles: Record<string, unknown>;
      counts?: Record<string, unknown>;
    };
    expect(raw.version).toBe(2); // v2：快照 + 派生计数桶（cr3 重启精确续算）
    expect(raw.profiles['u9']).toBeDefined();
    // 模拟重启：清内存状态后从快照恢复，派生桶可续算
    clearActivityStateForTest();
    setActivityLogDirForTest(tmpDir);
    const restored = getUserProfile('u9');
    expect(restored).not.toBeNull();
    expect(restored!.calcCount).toBe(1);
  });
});

// ═══════════════════════════════════════
// JSONL 落盘 / 轮转 / 合规删除
// ═══════════════════════════════════════

describe('活动日志落盘与维护', () => {
  it('flushActivityQueue 批量落盘 JSONL；readRecentActivity 倒序返回', () => {
    recordActivity('calc', { userId: 'u2', path: 'engine:yang' });
    recordActivity('calc', { userId: 'u2', path: 'engine:yin' });
    recordActivity('map', { userId: 'u2' });
    expect(flushActivityQueue()).toBe(3);
    const rows = fs.readFileSync(activityFilePath(), 'utf8').trim().split('\n');
    expect(rows.length).toBe(3);
    const recent = readRecentActivity('u2', 20);
    expect(recent.length).toBe(3);
    expect(recent[0].path).toBeUndefined(); // 最新：map 记录无 path
    expect(recent[1].path).toBe('engine:yin'); // 倒序：最新在前
    expect(recent[2].path).toBe('engine:yang');
    expect(readRecentActivity('nobody')).toEqual([]);
  });

  it('双空无主记录不落盘', () => {
    recordActivity('calc', { userId: '', sessionId: undefined });
    expect(flushActivityQueue()).toBe(0);
  });

  it('cleanupOldActivityLogs 清理超过保留期（30 天）的按日文件', () => {
    fs.writeFileSync(path.join(activityLogDir(), 'user_activity-20200101.jsonl'), '{}\n');
    fs.writeFileSync(path.join(activityLogDir(), 'user_activity-20991231.jsonl'), '{}\n');
    const removed = cleanupOldActivityLogs(Date.now());
    expect(removed).toBe(1);
    expect(fs.existsSync(path.join(activityLogDir(), 'user_activity-20200101.jsonl'))).toBe(false);
    expect(fs.existsSync(path.join(activityLogDir(), 'user_activity-20991231.jsonl'))).toBe(true);
  });

  it('deleteUserActivity 删除用户画像与队列内待写记录', () => {
    recordActivity('calc', { userId: 'u3' });
    recordActivity('request', { userId: 'u3', path: 'GET /api/y' });
    expect(getUserProfile('u3')).not.toBeNull();
    deleteUserActivity('u3');
    expect(getUserProfile('u3')).toBeNull();
    expect(flushActivityQueue()).toBe(0);
  });

  it('ACTIVITY_LOG_DISABLED=1 全停（不入队不落盘）', () => {
    process.env.ACTIVITY_LOG_DISABLED = '1';
    recordActivity('calc', { userId: 'u4' });
    expect(flushActivityQueue()).toBe(0);
    expect(fs.existsSync(activityFilePath())).toBe(false);
  });
});

// ═══════════════════════════════════════
// telemetry 端点
// ═══════════════════════════════════════

describe('POST /api/telemetry/activity', () => {
  // B738：并发 listen(0)+undici 连接池竞争偶发「bad port」（单跑稳定过）——
  // 按 B715 范式用 retries 隔离环境性抖动
  it('合法上报 → 202；IP 服务端解析不采信客户端 ip 字段；sessionId/page 落盘', { retries: 2 }, async () => {
    const app = express();
    app.use(express.json());
    app.use(telemetryRouter);
    const srv = app.listen(0);
    await new Promise<void>(r => srv.on('listening', () => r()));
    const addr = srv.address() as AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;
    try {
      const resp = await fetch(`${base}/api/telemetry/activity`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'stay', durationMs: 12345, page: 'main', sessionId: 's-1', ip: '9.9.9.9' }),
      });
      expect(resp.status).toBe(202);
      expect(await resp.json()).toEqual({ ok: true });
      await settle();
      expect(getUserProfile('anonymous')!.totalStayMs).toBe(12345);
      expect(flushActivityQueue()).toBe(1);
      const rec = JSON.parse(fs.readFileSync(activityFilePath(), 'utf8').trim().split('\n')[0]);
      expect(rec.type).toBe('stay');
      expect(rec.path).toBe('page:main');
      expect(rec.sessionId).toBe('s-1');
      expect(rec.ip).not.toBe('9.9.9.9'); // 客户端上报 ip 被忽略
    } finally {
      await new Promise<void>(r => srv.close(() => r()));
    }
  });

  it('type 白名单外 → 400', { retries: 2 }, async () => {
    const app = express();
    app.use(express.json());
    app.use(telemetryRouter);
    const srv = app.listen(0);
    await new Promise<void>(r => srv.on('listening', () => r()));
    const addr = srv.address() as AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;
    try {
      const resp = await fetch(`${base}/api/telemetry/activity`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'hack' }),
      });
      expect(resp.status).toBe(400);
    } finally {
      await new Promise<void>(r => srv.close(() => r()));
    }
  });

  it('durationMs 上限：stay 钳制 1h（B1409 语义变更，原 24h 锁显式更新）；非 stay 维持 24h', async () => {
    const app = express();
    app.use(express.json());
    app.use(telemetryRouter);
    const srv = app.listen(0);
    await new Promise<void>(r => srv.on('listening', () => r()));
    const addr = srv.address() as AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;
    try {
      // stay：1h 钳制 + payload.stayCapped=true（B1409，后台标签页残留污染停留统计）
      const resp = await fetch(`${base}/api/telemetry/activity`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'stay', durationMs: 99999999999 }),
      });
      expect(resp.status).toBe(202);
      await settle();
      expect(getUserProfile('anonymous')!.totalStayMs).toBe(60 * 60 * 1000);
      // 非 stay（input）：维持 24h 原口径
      const resp2 = await fetch(`${base}/api/telemetry/activity`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'input', durationMs: 99999999999 }),
      });
      expect(resp2.status).toBe(202);
    } finally {
      await new Promise<void>(r => srv.close(() => r()));
    }
  });
});

// ═══════════════════════════════════════
// client-error 端点（前端错误上报服务端落盘）
// ═══════════════════════════════════════

describe('POST /api/telemetry/client-error', () => {
  it('合法上报 → 202 且落盘 JSONL；缺 message → 400', async () => {
    const app = express();
    app.use(express.json());
    app.use(telemetryRouter);
    const srv = app.listen(0);
    await new Promise<void>(r => srv.on('listening', () => r()));
    const addr = srv.address() as AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'client-err-'));
    const prev = process.env.LICENSE_DATA_FILE;
    process.env.LICENSE_DATA_FILE = path.join(dir, 'license_data.json');
    try {
      const ok = await fetch(`${base}/api/telemetry/client-error`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ module: '阴宅分析', message: 'Cesium 加载失败: TypeError x.entities' }),
      });
      expect(ok.status).toBe(202);
      const bad = await fetch(`${base}/api/telemetry/client-error`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ module: 'x' }),
      });
      expect(bad.status).toBe(400);
      const day = new Date().toISOString().slice(0, 10);
      const file = path.join(dir, `client_errors-${day}.jsonl`);
      expect(fs.existsSync(file)).toBe(true);
      const rec = JSON.parse(fs.readFileSync(file, 'utf8').trim());
      expect(rec.module).toBe('阴宅分析');
      expect(rec.message).toContain('entities');
    } finally {
      if (prev === undefined) delete process.env.LICENSE_DATA_FILE; else process.env.LICENSE_DATA_FILE = prev;
      fs.rmSync(dir, { recursive: true, force: true });
      await new Promise<void>(r => srv.close(() => r()));
    }
  });
});
