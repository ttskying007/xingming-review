/**
 * R8 运营辅助 CLI — 用户/授权查询、核销记录、手动补发授权、人工密码重置
 *
 * 用法：npx tsx scripts/license_admin.ts <命令> [参数...]
 *   lookup <deviceId|手机|邮箱>            查用户信息与授权（含到期时间）
 *   redemptions [deviceId|手机|邮箱]       列核销记录（不带参数列全部）
 *   grant <deviceId|手机|邮箱> <模块> <天数>  手动补发授权（同模块顺延合并）
 *   reset-password <手机|邮箱> <新密码>     人工核身后重置密码（蓝图假设节：找回走人工）
 *
 * 数据文件与 server 共用（server/data/license_data.json，可 LICENSE_DATA_FILE 覆盖）；
 * 写操作直接落盘，单实例部署假设下与 server 并发写风险量级可忽略（与 data_store 决策一致）。
 */

import {
  loadStore, saveStore, findUserByIdentifier, getActiveUserGrants, getActiveGrants, ensureDevice,
  type LicenseStoreData, type UserRow,
} from '../server/data_store.ts';
import { isLicenseModule, LICENSE_MODULES, type LicenseGrant } from '../server/license_core.ts';
import { normalizeIdentifier, hashPassword, isPasswordAcceptable } from '../server/password_core.ts';

const [, , cmd, ...args] = process.argv;

function usage(): never {
  console.error('用法: npx tsx scripts/license_admin.ts <命令> [参数...]');
  console.error('  lookup <deviceId|手机|邮箱>');
  console.error('  redemptions [deviceId|手机|邮箱]');
  console.error(`  grant <deviceId|手机|邮箱> <模块> <天数>   模块: ${LICENSE_MODULES.join(' | ')}`);
  console.error('  reset-password <手机|邮箱> <新密码>');
  process.exit(1);
}

function fmtDate(ms: number): string {
  return new Date(ms).toLocaleString('zh-CN', { hour12: false });
}

function fmtGrants(grants: LicenseGrant[], now = Date.now()): string {
  if (grants.length === 0) return '  （无授权）';
  return grants
    .map(g => `  - ${g.module}  到期 ${fmtDate(g.expiresAt)}${g.expiresAt <= now ? '（已过期）' : ''}`)
    .join('\n');
}

/**
 * 解析目标：优先按手机/邮箱查账号，查不到再按 deviceId 处理。
 * allowCreateDevice：补发场景对未注册 deviceId 建行（与 applyRedemption 的 ensureDevice 一致）。
 */
function resolveTarget(
  data: LicenseStoreData,
  raw: string,
  allowCreateDevice = false,
): { user: UserRow | null; deviceId: string | null } {
  const norm = normalizeIdentifier(raw);
  if (norm) {
    const user = findUserByIdentifier(data, norm.value);
    if (user) return { user, deviceId: null };
    if (!(raw in data.devices)) {
      console.error(`未找到标识为 ${norm.value} 的账号`);
      process.exit(1);
    }
  }
  if (raw in data.devices) return { user: null, deviceId: raw };
  if (allowCreateDevice) {
    ensureDevice(data, raw);
    return { user: null, deviceId: raw };
  }
  console.error(`未找到账号或设备: ${raw}`);
  process.exit(1);
}

function cmdLookup(data: LicenseStoreData, raw: string): void {
  const { user, deviceId } = resolveTarget(data, raw);
  if (user) {
    console.log(`账号 ${user.userId}`);
    console.log(`  名字: ${user.name}`);
    if (user.phone) console.log(`  手机: ${user.phone}`);
    if (user.email) console.log(`  邮箱: ${user.email}`);
    console.log(`  注册: ${fmtDate(user.createdAt)}`);
    console.log('授权（含已过期）:');
    console.log(fmtGrants(data.userGrants[user.userId] ?? []));
    console.log(`当前有效: ${getActiveUserGrants(data, user.userId).map(g => g.module).join(', ') || '无'}`);
  } else if (deviceId) {
    console.log(`设备 ${deviceId}（注册 ${fmtDate(data.devices[deviceId].createdAt)}，匿名轨道）`);
    console.log('授权（含已过期）:');
    console.log(fmtGrants(data.grants[deviceId] ?? []));
    console.log(`当前有效: ${getActiveGrants(data, deviceId).map(g => g.module).join(', ') || '无'}`);
  }
}

function cmdRedemptions(data: LicenseStoreData, raw?: string): void {
  let rows = Object.values(data.redemptions);
  if (raw) {
    const norm = normalizeIdentifier(raw);
    const user = norm ? findUserByIdentifier(data, norm.value) : null;
    rows = rows.filter(r => (user ? r.userId === user.userId : r.deviceId === raw));
  }
  rows.sort((a, b) => a.redeemedAt - b.redeemedAt);
  if (rows.length === 0) {
    console.log('（无核销记录）');
    return;
  }
  for (const r of rows) {
    console.log(`${fmtDate(r.redeemedAt)}  ${r.module} ${r.days}天  设备=${r.deviceId}${r.userId ? `  账号=${r.userId}` : ''}  码=${r.code}`);
  }
  console.log(`共 ${rows.length} 条`);
}

function cmdGrant(data: LicenseStoreData, raw: string, moduleArg: string, daysArg: string): void {
  const days = parseInt(daysArg, 10);
  if (!isLicenseModule(moduleArg) || !Number.isInteger(days) || days <= 0 || days > 3650) {
    console.error(`模块或天数非法。可用模块: ${LICENSE_MODULES.join(' | ')}，天数 1-3650`);
    process.exit(1);
  }
  const { user, deviceId } = resolveTarget(data, raw, true);
  const table = user ? data.userGrants : data.grants;
  const key = user ? user.userId : deviceId!;
  const grants = table[key] ?? [];
  const now = Date.now();
  const addMs = days * 24 * 3600 * 1000;
  const existing = grants.find(g => g.module === moduleArg);
  if (existing) {
    existing.expiresAt = Math.max(existing.expiresAt, now) + addMs;
  } else {
    grants.push({ module: moduleArg, expiresAt: now + addMs });
  }
  table[key] = grants;
  saveStore(data);
  console.log(`已为${user ? `账号 ${user.userId}（${user.name}）` : `设备 ${deviceId}`}补发 ${moduleArg} ${days} 天`);
  console.log(fmtGrants(grants));
}

function cmdResetPassword(data: LicenseStoreData, raw: string, newPassword: string): void {
  const norm = normalizeIdentifier(raw);
  if (!norm) {
    console.error('标识必须是手机号或邮箱');
    process.exit(1);
  }
  const user = findUserByIdentifier(data, norm.value);
  if (!user) {
    console.error(`未找到标识为 ${norm.value} 的账号`);
    process.exit(1);
  }
  if (!isPasswordAcceptable(newPassword)) {
    console.error('新密码需 8-128 位');
    process.exit(1);
  }
  user.passwordHash = hashPassword(newPassword);
  saveStore(data);
  console.log(`账号 ${user.userId}（${user.name}）密码已重置`);
}

const data = loadStore();
switch (cmd) {
  case 'lookup':
    if (!args[0]) usage();
    cmdLookup(data, args[0]);
    break;
  case 'redemptions':
    cmdRedemptions(data, args[0]);
    break;
  case 'grant':
    if (!args[0] || !args[1] || !args[2]) usage();
    cmdGrant(data, args[0], args[1], args[2]);
    break;
  case 'reset-password':
    if (!args[0] || !args[1]) usage();
    cmdResetPassword(data, args[0], args[1]);
    break;
  default:
    usage();
}
