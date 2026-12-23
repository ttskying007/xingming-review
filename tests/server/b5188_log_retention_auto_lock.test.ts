/**
 * B5188 —— **日志保留策略"有工具没人跑"：改成部署时每天自动跑一次**
 *
 * 现场（B5172/B5182）：`logs:retention` 默认 dry-run 且**没有任何排程**，
 * `user_activity` 以 ≈14MB/天 长期增长，巡检要到 600MB 才告警 ——
 * 「能自动做又不危险的事」一直没人做（B5131/B5132 同族的第 4 次）。
 *
 * 策略（保守、可关）：只在**部署路径** `restart:prod` 里跑；**每天最多一次**（stamp 文件）；
 * 默认 `--apply`（压缩 >7 天 → `log-archive/`，保留 90 天）；`LOG_RETENTION_AUTO=0` 可关；失败不阻断发布。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/restart_prod.mjs', 'utf8');

describe('B5188 日志保留自动执行', () => {
  it('① 在部署路径里、且用 --apply（不是 dry-run）', () => {
    expect(SRC).toContain("scripts/log_retention.mjs', '--apply'");
    expect(SRC).toContain('日志保留');
  });

  it('② 每天最多一次（stamp 文件 + 日期比较）', () => {
    expect(SRC).toContain('.log-retention.stamp');
    expect(SRC).toMatch(/last === today/);
    expect(SRC).toContain('今天（');
  });

  it('③ 可关（LOG_RETENTION_AUTO=0）且失败不阻断发布', () => {
    expect(SRC).toContain("process.env.LOG_RETENTION_AUTO === '0'");
    expect(SRC).toContain('不阻断发布');
    // 反证：不许对失败 throw / process.exit
    const i = SRC.indexOf('日志保留：执行失败');
    const block = SRC.slice(i - 200, i + 200);
    expect(block).not.toContain('process.exit(1)');
  });

  it('④ 不在 preflight 里跑（体检应只读）', () => {
    for (const f of ['scripts/preflight.mjs', 'scripts/preflight_code_hygiene.mjs', 'scripts/preflight_fallback_extras.mjs']) {
      expect(fs.readFileSync(f, 'utf8'), f + ' 不应调用 log_retention').not.toContain('log_retention');
    }
  });

  it('⑤ stamp 与 archive 都落在被忽略目录（不进 git）', () => {
    expect(fs.readFileSync('.gitignore', 'utf8')).toContain('server/data/*');
  });
});
