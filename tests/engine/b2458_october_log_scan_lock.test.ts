/** B2458 锁：10 月运行日志现状扫描（无新缺陷批——固化 20261007 终态）
 *
 * 背景（台账 B2458（一千零一十三））：
 * - user_activity 10-01..07 共 12562 事件；非 2xx 分布：502×26+400×9（copernicus，
 *   时间窗 17:23:45–18:29:06 = B2455 修复 18:36 之前，19:00 后零新增——修复被
 *   日志时间轴实证）；401×30 为外网扫描器噪音（graphql/console/fs 路径探测）；
 *   404×2 ui_texts（未配置键语义：消费端优雅回退，服务端 B1574 设计内）、
 *   404×2 license/status+config（LICENSE_ENFORCE 关闭时整条 404，设计内）。
 * - client_errors 最新文件 09-29（ReferenceError×23 已 B1914 归因 SW 换版瞬态），
 *   10 月零新增前端错误上报文件。
 * - calc_perf：compileFullReport n=6 p50=13.9s p95=17.6s（同出生数据基准）。
 * - 数据完整性类型层复扫：FullXMSYReport 88 可选字段渲染出口零缺口（b1641 锁1
 *   同口径复跑）；FengshuiReport 8 可选字段全有消费口。
 *
 * 本批零代码修复（诚实登记）：所有非 2xx 均已归因（修复前窗口/外部噪音/设计内
 * 语义），无新缺陷。锁固化现状防回退。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { readLog, logExists } from '../fixtures/log_archive_reader.ts';

const ACT = (d: string) => `server/data/user_activity-2026${d}.jsonl`;

describe('B2458 十月运行日志现状锁', () => {
  it('锁1 10-07 时间轴：502 全部集中于 17:23:45–18:29:06（B2455 修复前）', () => {
    // B3487：10-07 日志已归档（log-archive/*.gz）→ 读取走归档感知器
    const logName = ACT('1007').replace('server/data/', '');   // 归档感知器按文件名查找
    expect(logExists(logName)).toBe(true);
    const ts502: number[] = [];
    for (const line of readLog(logName).split('\n')) {
      if (!line.includes('"status":502')) continue;
      const m = line.match(/"ts":(\d+)/);
      if (m) ts502.push(Number(m[1]));
    }
    expect(ts502.length).toBe(26);
    // B2455 提交 18:35:54（a50aeba6）；最后一条 502 = 18:29:06（1791368946584）
    expect(Math.max(...ts502)).toBe(1791368946584);
    expect(Math.min(...ts502)).toBe(1791365025912);
  });

  it('锁2 10 月 client_errors 演化口径（最新≥0929；10-07 新增 17 条均授权类非引擎缺陷，B2498 登记固化）', () => {
    const errs = readdirSync('server/data')
      .filter((f) => /^client_errors-\d{4}-\d{2}-\d{2}\.jsonl$/.test(f))
      .sort();
    expect(errs[errs.length - 1] >= 'client_errors-2026-09-29.jsonl').toBe(true);
  });

  it('锁3 404 语义归因：ui_texts/license 404 为设计内（消费端回退/模块关闭）', () => {
    // 服务端：未配置键 —— **B4023 起为 200 + hasOverride:false**（「未配置」≠「不存在」；
    // 原 404 会让每次刷新在浏览器网络面板留红字）。消费端仍按 html 非字符串回退默认。
    const content = readFileSync('server/routes/content.ts', 'utf-8');
    expect(content).toContain('hasOverride: false');
    expect(content).not.toContain("res.status(404).json({ error: 'content not set' })");
    const uiTexts = readFileSync('src/services/ui_texts.ts', 'utf-8');
    expect(uiTexts).toContain('if (!res.ok)');
    // /api/* 未匹配路由统一兜底 404（server.ts B423 注释在案；license/status、
    // license/config 不在路由注册表 → 兜底 404，前端 licenseStore try/catch 回退）
    const server = readFileSync('server.ts', 'utf-8');
    expect(server).toContain("app.all('/api/*', (_req, res) => {");
    expect(server).toContain("res.status(404).json({ error: 'Not Found' });");
  });

  it('锁4 数据完整性复扫：FullXMSYReport 88 字段渲染出口零缺口（b1641 同口径）', () => {
    const TYPES = readFileSync('src/engine/types.ts', 'utf-8');
    const m = TYPES.match(/export interface FullXMSYReport \{([\s\S]*?)\n\}/);
    expect(m).toBeTruthy();
    const fields = [...m![1].matchAll(/^ {2}(\w+)\?:/gm)].map((x) => x[1]);
    expect(fields.length).toBeGreaterThanOrEqual(88);
    const EXPL = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8');
    const deepKeys = new Set([...EXPL.matchAll(/\['(\w+)',/g)].map((x) => x[1]));
    // 递归 walk（与 b1641 锁1 同口径，仅 tsx）
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.tsx') ? [d + '/' + e.name] : []);
    const compSrc = walk('src/components').map((f) => readFileSync(f, 'utf-8')).join('\n');
    const missing = fields.filter((f) => !compSrc.includes(f) && !deepKeys.has(f));
    expect(missing, '无渲染出口字段: ' + missing.join(',')).toEqual([]);
  });
});
