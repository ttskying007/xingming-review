/**
 * 发布前体检 — 生产环境配置强制校验（config_check）单测
 * R12：业务配置从 config.json 读取，env 仅注入 NODE_ENV（测试经 CONFIG_FILE 隔离到临时文件）
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { collectConfigIssues, assertProductionConfig, DEV_JWT_SECRET } from '../../server/config_check';
import { saveConfig, type AppConfig } from '../../server/config_store';

let tmpFile = '';
const saved = new Map<string, string | undefined>();
const ENV_KEYS = ['NODE_ENV', 'CONFIG_FILE', 'LICENSE_ENFORCE', 'LICENSE_JWT_SECRET', 'ADMIN_TOKEN', 'ADMIN_USERNAME', 'ADMIN_PASSWORD'] as const;

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `cfg_check_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  for (const k of ENV_KEYS) {
    saved.set(k, process.env[k]);
    delete process.env[k];
  }
  process.env.CONFIG_FILE = tmpFile;
});

afterEach(() => {
  for (const [k, v] of saved) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  const tmp2 = `${tmpFile}.tmp`;
  if (fs.existsSync(tmp2)) fs.unlinkSync(tmp2);
});

/** 生产环境：config 写入指定 license/admin，env 仅 NODE_ENV */
const prodEnv = (cfg: Partial<AppConfig>): NodeJS.ProcessEnv => {
  saveConfig(cfg, tmpFile);
  return { NODE_ENV: 'production' };
};
const devEnv = (cfg: Partial<AppConfig>): NodeJS.ProcessEnv => {
  saveConfig(cfg, tmpFile);
  return { NODE_ENV: 'development' };
};
const strong = 'a'.repeat(40);

describe('collectConfigIssues', () => {
  it('非生产环境不收集阻断问题', () => {
    expect(collectConfigIssues(devEnv({ license: { enforce: true } }))).toEqual([]);
    expect(collectConfigIssues(devEnv({ license: { enforce: true, jwtSecret: DEV_JWT_SECRET } }))).toEqual([]);
  });

  it('生产 + enforce 开启 + 未设置密钥 → blocker JWT_SECRET_INSECURE', () => {
    const issues = collectConfigIssues(prodEnv({ license: { enforce: true } }));
    expect(issues.some(i => i.level === 'blocker' && i.code === 'JWT_SECRET_INSECURE')).toBe(true);
  });

  it('生产 + enforce 开启 + 默认密钥 → blocker', () => {
    const issues = collectConfigIssues(prodEnv({ license: { enforce: true, jwtSecret: DEV_JWT_SECRET } }));
    expect(issues.some(i => i.code === 'JWT_SECRET_INSECURE')).toBe(true);
  });

  it('生产 + enforce 开启 + 过短密钥（<32）→ blocker', () => {
    const issues = collectConfigIssues(prodEnv({ license: { enforce: true, jwtSecret: 'short-secret' } }));
    expect(issues.some(i => i.code === 'JWT_SECRET_INSECURE')).toBe(true);
  });

  it('生产 + enforce 开启 + 强密钥（≥32 字符）→ 无 blocker', () => {
    const issues = collectConfigIssues(prodEnv({ license: { enforce: true, jwtSecret: strong } }));
    expect(issues.some(i => i.level === 'blocker')).toBe(false);
  });

  it('生产 + enforce 关闭 → 密钥弱也不阻断（仅警告 admin）', () => {
    const issues = collectConfigIssues(prodEnv({}));
    expect(issues.some(i => i.level === 'blocker')).toBe(false);
  });

  it('生产无管理员凭证 → warning 提示（不阻断）', () => {
    const issues = collectConfigIssues(prodEnv({ license: { jwtSecret: strong } }));
    expect(issues.some(i => i.code === 'ADMIN_TOKEN_MISSING' && i.level === 'warning')).toBe(true);
  });

  it('生产已配置管理员凭证 → 无该警告', () => {
    const issues = collectConfigIssues(prodEnv({ license: { jwtSecret: strong }, admin: { token: 'x'.repeat(32) } }));
    expect(issues.some(i => i.code === 'ADMIN_TOKEN_MISSING')).toBe(false);
  });
});

describe('assertProductionConfig', () => {
  it('有 blocker 时抛错（拒绝启动）', () => {
    expect(() => assertProductionConfig(prodEnv({ license: { enforce: true } }))).toThrow(/拒绝启动/);
  });

  it('无 blocker 时不抛', () => {
    expect(() =>
      assertProductionConfig(prodEnv({ license: { enforce: true, jwtSecret: strong }, admin: { token: 'x'.repeat(32) } })),
    ).not.toThrow();
  });
});
