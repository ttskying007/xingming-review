/**
 * W5 兑换码批量生成脚本（导出至 catfk.com 云猫寄售平台销售）
 *
 * 用法：npx tsx scripts/generate_redeem_codes.ts <module[+module...]> <days> <count>
 *   module: fengshui | mingli（家族大包）| bazi | ziwei | qizheng | shenshu | fs_yang | fs_yin | fs_tools
 *   组合码：模块用 + 连接（如 bazi+ziwei），一码解锁全部勾选模块
 *   例：npx tsx scripts/generate_redeem_codes.ts fs_yang 30 100
 *
 * 密钥取 LICENSE_JWT_SECRET 环境变量（与 server 核销侧一致，缺省用开发密钥并告警）。
 * 输出：控制台逐行 + scripts/out/redeem_codes_<modules>_<days>d_<时间戳>.txt
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { batchGenerateRedeemCodes, isLicenseModule, LICENSE_MODULES, type LicenseModuleId } from '../server/license_core.ts';

const [, , moduleArg, daysArg, countArg] = process.argv;
const rawModules = (moduleArg ?? '').split('+').map((s) => s.trim()).filter(Boolean);
const days = parseInt(daysArg ?? '', 10);
const count = parseInt(countArg ?? '', 10);

if (!rawModules.length || rawModules.some((m) => !isLicenseModule(m)) || !Number.isInteger(days) || !Number.isInteger(count)) {
  console.error('用法: npx tsx scripts/generate_redeem_codes.ts <模块[+模块...]> <天数> <数量>');
  console.error(`可用模块: ${LICENSE_MODULES.join(' | ')}（fengshui/mingli 为家族大包；组合码用 + 连接）`);
  process.exit(1);
}

const secret = process.env.LICENSE_JWT_SECRET || 'xmsy-dev-secret-unsafe';
if (secret === 'xmsy-dev-secret-unsafe') {
  console.warn('⚠ 未设置 LICENSE_JWT_SECRET，使用开发缺省密钥生成（生产码请务必配置正式密钥）');
}

const modules = rawModules as LicenseModuleId[]; // 已全部通过 isLicenseModule 校验
const codes = batchGenerateRedeemCodes(modules, days, count, secret);
for (const c of codes) console.log(c);

const outDir = path.resolve(process.cwd(), 'scripts', 'out');
mkdirSync(outDir, { recursive: true });
const file = path.join(outDir, `redeem_codes_${modules.join('+')}_${days}d_${Date.now()}.txt`);
writeFileSync(file, codes.join('\n') + '\n', 'utf8');
console.error(`\n共 ${codes.length} 个兑换码已写入 ${file}`);
