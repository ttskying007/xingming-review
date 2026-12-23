/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 发布前体检 — 生产环境配置强制校验（R12 起配置存 config.json，env 仅保留 NODE_ENV 运行标志）
 *  - collectConfigIssues：纯函数，返回生产环境下的配置问题清单（可单测）
 *  - assertProductionConfig：server.ts 启动处调用，存在阻断性问题时抛出（启动拒绝）
 *  - summarizeConfig：启动配置摘要（enforce / jwt 是否自定义 / admin / 地理 key）
 *
 * 阻断规则（NODE_ENV=production）：
 *   1. license.enforce 开启时，license.jwtSecret 必须自定义且 ≥32 字符（防默认密钥泄露）
 *   2. 管理员凭证缺失不阻断（admin 路由默认 404），但输出提示
 */

import fs from 'fs';
import path from 'path';
import { loadConfig, adminCredentialConfigured } from './config_store.ts';

/** 开发缺省密钥（与 authGuard.ts 保持一致；此处用于检测） */
export const DEV_JWT_SECRET = 'xmsy-dev-secret-unsafe';

export interface ConfigIssue {
  level: 'blocker' | 'warning';
  code: string;
  message: string;
}

/** 纯函数：收集生产环境配置问题（config 从 loadConfig 读取；env 仅作 NODE_ENV 注入便于测试） */
export function collectConfigIssues(env: NodeJS.ProcessEnv = process.env): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  const isProd = env.NODE_ENV === 'production';
  const cfg = loadConfig();
  const enforce = !!cfg.license?.enforce;
  const secret = cfg.license?.jwtSecret || DEV_JWT_SECRET;

  if (!isProd) return issues; // 非生产环境仅提示，不收集阻断

  if (enforce && (secret === DEV_JWT_SECRET || secret.length < 32)) {
    issues.push({
      level: 'blocker',
      code: 'JWT_SECRET_INSECURE',
      message:
        'license.enforce 已开启但 license.jwtSecret 未设置或过短（<32 字符）。' +
        '生产环境必须设置 ≥32 字符的随机密钥，否则授权令牌可被伪造。',
    });
  }

  if (!adminCredentialConfigured(cfg)) {
    issues.push({
      level: 'warning',
      code: 'ADMIN_TOKEN_MISSING',
      message:
        '未配置管理员凭证（admin.token 直配令牌 或 admin.username+admin.password 账号密码）：' +
        '后台管理路由将保持 404 关闭（如需管理功能请在 config.json 配置其中一种，密码建议 ≥12 位强随机）。',
    });
  }

  return issues;
}

/** 启动配置摘要（打印用；config 从文件读） */
export function summarizeConfig(env: NodeJS.ProcessEnv = process.env): string {
  const cfg = loadConfig();
  const enforce = !!cfg.license?.enforce;
  const secret = cfg.license?.jwtSecret || DEV_JWT_SECRET;
  const secretOk = !enforce || (secret !== DEV_JWT_SECRET && secret.length >= 32);
  const adminOk = adminCredentialConfigured(cfg);
  const geoKeysOk = ['server', 'data', 'geo_keys.json']
    .concat(['public', 'geo_keys.json'])
    .some(seg => fs.existsSync(path.resolve(process.cwd(), ...seg.split('/'))));

  return [
    `[config] 环境: ${env.NODE_ENV || 'development'}`,
    `[config] 授权强制: ${enforce ? '开启' : '关闭（dev 零感知）'}`,
    `[config] JWT 密钥: ${secretOk ? '自定义 ✓' : (enforce ? '不安全 ⚠（见上方阻断）' : '开发缺省（enforce 未开启）')}`,
    `[config] 管理员凭证: ${adminOk ? '已配置 ✓' : '未配置（admin 路由 404）'}`,
    `[config] 配置来源: server/data/config.json（R12，env 不再承载业务配置）`,
    `[config] 地理 key 配置: ${geoKeysOk ? 'server/data/geo_keys.json 存在 ✓' : 'server/data/geo_keys.json 缺失（国内 POI 通道不可用）'}`,
  ].join('\n');
}

/** server.ts 启动处调用：生产环境存在 blocker 则抛错拒绝启动 */
export function assertProductionConfig(env: NodeJS.ProcessEnv = process.env): void {
  const issues = collectConfigIssues(env);
  const blockers = issues.filter(i => i.level === 'blocker');
  if (blockers.length > 0) {
    throw new Error(
      '❌ 生产环境配置校验失败，拒绝启动：\n' +
        blockers.map(b => `  - [${b.code}] ${b.message}`).join('\n') +
        '\n请修正 server/data/config.json 后重新启动。',
    );
  }
}
