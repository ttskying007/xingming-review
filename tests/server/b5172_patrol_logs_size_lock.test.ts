/**
 * B5172 —— **`log_retention.mjs` 存在但没人跑：行为日志 8 天 110.8MB 从不进巡检**
 *
 * 现场（2026-11-27）：`server/data/user_activity-*.jsonl` 8 个文件 **110.8MB（≈14MB/天）**，
 * 而 `npm run logs:retention`（B3594，默认 dry-run）**没接进任何门禁、也没排程** ⇒
 * 「有工具没人跑」（B5131/B5132 同族）。`history_size`（B5130）只统计 `history_full`，不含这些日志。
 *
 * 处置：巡检新增 `logs_size` / `warn logs_large`（**用量型**阈值 `PATROL_LOGS_MB` 默认 600 ≈ 6 周，
 * 不是时间型），超阈值时给**真能用的命令**（先 dry-run）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('B5172 行为日志体积进巡检', () => {
  it('① 巡检里有 logs_size / logs_large，且阈值是环境变量可覆盖的**用量型**', () => {
    expect(PATROL).toContain("'logs_size'");
    expect(PATROL).toContain("'logs_large'");
    expect(PATROL).toContain('PATROL_LOGS_MB');
    expect(PATROL).toMatch(/logsMb:\s*Number\(process\.env\.PATROL_LOGS_MB/);
  });

  it('② 只统计白名单文件名（不许把 history/data 大文件算进来）', () => {
    const m = /\/\^\(user_activity\|chat_log[^/]*\)/.exec(PATROL);
    expect(m, '白名单正则必须在').toBeTruthy();
    // 反证：history_data.json / license_data.json 这类不在名单里
    expect(m![0]).not.toContain('history');
    expect(m![0]).not.toContain('license');
  });

  it('③ 超阈值时给的命令是**先 dry-run**（默认不删），且脚本带 --apply 才动文件', () => {
    expect(PATROL).toContain('logs:retention');
    const src = fs.readFileSync('scripts/log_retention.mjs', 'utf8');
    expect(src).toContain('--apply');
    expect(src).toMatch(/默认[^\n]*dry-run/);
  });

  it('④ 真跑：巡检能读出现在的大小（>0，白名单正则没写坏）', () => {
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/health_patrol.mjs'], {
        encoding: 'utf8',
        timeout: 300_000,
        stdio: ['ignore', 'pipe', 'pipe'],
        // 证据落点进临时目录（B5153b），否则会改写 docs/evidence 下的跟踪文件
        /**
         * **两个落点都要挪走**：`PATROL_EVIDENCE_DIR`（本次巡检快照）与
         * `PATROL_PANELS_LAST_RUN`（面板探针的"上次运行"记录）——
         * 只挪一个的话，证据隔离闸门会判"测试改写 tracking 证据"（实测就是这么被抓的）。
         */
        env: {
          ...process.env,
          PATROL_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b5172-patrol-')),
          PATROL_PANELS_LAST_RUN: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b5172-panels-')), 'last_run.json'),
        },
      });
    } catch (e) {
      out = String((e as { stdout?: string }).stdout ?? '');
    }
    const line = out.split(String.fromCharCode(10)).find((l) => l.includes('[logs_size]') || l.includes('[logs_large]'));
    expect(line, '巡检没有输出 logs_size/logs_large').toBeTruthy();
    const mb = Number((/(\d+)MB/.exec(line ?? '') ?? [])[1] ?? NaN);
    expect(Number.isFinite(mb), `读数不是数字：${line}`).toBe(true);
    // 本机实测 ~112MB（21 个文件）；写死下限只为证明"真的读到了文件"
    expect(mb).toBeGreaterThan(0);
  });


  /**
   * **B5182 —— 提示要带"算账"与"实测过的 dry-run 结果"。**
   *
   * `logs:retention` 默认保留 7 天，而 2026-11-27 实测「待压缩 0 个」（最老文件正好 7 天）——
   * 这条信息放进提示里，读者才知道"现在跑也不会有变化"，以及"不跑的话每天 +14MB"。
   */
  it('⑤ 提示必须含"每天 +14MB / 跑到阈值约 6 周 / 跑一次后稳定 ~100MB"这类算账', () => {
    const s = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(s).toContain('≈14MB/天');
    expect(s).toContain('6 周');
    expect(s).toMatch(/100MB/);
    expect(s).toContain('已自动化');   // B5205 之后：dry-run 结论改为指向自动化与 stamp
  });


  /**
   * **B5205 —— 提示必须与行为一致**：B5188 起 restart:prod 每天自动跑一次 retention，
   * 旧提示还教人手跑 ⇒ 读者会以为没人管。现在提示改成"已自动化 + 两种排查路径"。
   */
  it('⑥ 提示写明"已自动化"并给两种排查路径（stamp 未更新 / 阈值太小）', () => {
    const s = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(s).toContain('已自动化：restart:prod 每天跑一次');
    expect(s).toContain('.log-retention.stamp');
    expect(s).toContain('PATROL_LOGS_MB');
    // 反证：不许再只有"先看计划"那一句（那是自动化之前的文案）
    expect(s).not.toContain("'先看计划：`npm run logs:retention`");
  });
});
