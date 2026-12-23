/**
 * B3402：生产配置与密钥卫生闸门（巡检批）
 *
 * 动机：AGENTS 红线 7「生产安全（JWT_SECRET 非默认 ≥32、ADMIN/PROFILE token 不配即 404）」。
 * 本批只做**可证伪的自动化闸门**，不碰任何真实密钥：
 *  ① 密钥文件不得入库（.gitignore 覆盖 server/data/* 与 .env）；
 *  ② 启动摘要 summarizeConfig **不得回显密钥值**（只报「已配置/未配置」）；
 *  ③ 生产环境 + enforce 开启 + 缺/短 JWT → blocker（拒绝启动）。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { collectConfigIssues, summarizeConfig, DEV_JWT_SECRET } from '../../server/config_check';
import { saveConfig, type AppConfig } from '../../server/config_store';

const ROOT = path.resolve(__dirname, '..', '..');
const savedEnv = new Map<string, string | undefined>();

beforeEach(() => {
  for (const k of ['NODE_ENV', 'CONFIG_FILE']) { savedEnv.set(k, process.env[k]); delete process.env[k]; }
});

afterEach(() => {
  for (const [k, v] of savedEnv) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  savedEnv.clear();
});

describe('B3402 密钥卫生闸门', () => {
  it('锁1：.gitignore 覆盖 server/data/* 与 .env（密钥不入库）', () => {
    const gi = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8').split(/\r?\n/).map((l) => l.trim());
    expect(gi).toContain('server/data/*');
    // .env* 通配（含 .env.local 等变体）；.env.example 显式豁免
    expect(gi).toContain('.env*');
    expect(gi).toContain('!.env.example');
  });

  it('锁2：启动摘要不回显任何密钥值', () => {
    const tmp = path.join(os.tmpdir(), `b3402_${Date.now()}.json`);
    process.env.CONFIG_FILE = tmp;
    const secret = 'SENTINEL_SECRET_8f3a9c_should_never_be_printed_0123456789';
    saveConfig({ license: { enforce: true, jwtSecret: secret } } as AppConfig);
    const out = summarizeConfig({ NODE_ENV: 'production' } as NodeJS.ProcessEnv);
    expect(out).not.toContain(secret);
    expect(out).toContain('JWT 密钥'); // 只报告状态
    fs.unlinkSync(tmp);
  });

  it('锁3：生产 + enforce + 缺密钥 → blocker（拒绝启动）', () => {
    const tmp = path.join(os.tmpdir(), `b3402b_${Date.now()}.json`);
    process.env.CONFIG_FILE = tmp;
    saveConfig({ license: { enforce: true } } as AppConfig);
    const issues = collectConfigIssues({ NODE_ENV: 'production' } as NodeJS.ProcessEnv);
    expect(issues.some((i) => i.code === 'JWT_SECRET_INSECURE' && i.level === 'blocker')).toBe(true);
    fs.unlinkSync(tmp);
  });

  it('锁4：开发环境不产生 blocker（零感知）', () => {
    const tmp = path.join(os.tmpdir(), `b3402c_${Date.now()}.json`);
    process.env.CONFIG_FILE = tmp;
    saveConfig({ license: { enforce: true } } as AppConfig);
    expect(collectConfigIssues({ NODE_ENV: 'development' } as NodeJS.ProcessEnv)).toEqual([]);
    fs.unlinkSync(tmp);
  });
});
