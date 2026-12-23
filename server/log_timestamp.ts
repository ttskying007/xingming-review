/**
 * B3792 — **给服务端日志每行加时间戳**（不改任何业务打印点）。
 *
 * 由来：`server/data/prod.log` 是这套系统最主要的排查资产，但**每行都没有时间**——
 * 2026-10-27 想回答三个最基础的问题都做不到：
 *   ① 这次启动花了多久（端口重试了几秒）？
 *   ② 那 350 行 `[shutdown]` 分别发生在什么时候，隔多久一次？
 *   ③ 某条 `[dem_proxy] …` 是刚才的还是三小时前的？
 * 只能靠"文件里相邻顺序"去猜 —— 一旦有多进程/多次重启写同一个文件，顺序就不可信。
 *
 * 做法：在**进程启动时**包一层 console（log/info/warn/error/debug/trace），给首个参数加
 * `[ISO8601ms] ` 前缀；多参数仍按 Node 的 `util.format` 语义拼接。
 *
 * 口径：
 *  - 兜底开关 `XMSY_LOG_TS=0` 可关闭（极少场景要"纯净输出"给机器解析）；
 *  - **已带 ISO 时间戳的行不重复加**（幂等，也防止某天有人手工加了前缀）；
 *  - 前缀只加在"行的开头"；多行消息（含 `\n`）逐行加，保证 `grep` 任意一行都能看出时间；
 *  - 出错不影响业务：整个 hook 用 try/catch 包住，最坏退化成原样输出。
 */
import { format } from 'node:util';

const ISO_PREFIX = /^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] /;

function stampLine(line: string, ts: string): string {
  if (ISO_PREFIX.test(line)) return line;
  return `[${ts}] ${line}`;
}

/** 幂等挂接；返回是否本次真正挂上 */
export function installLogTimestamps(): boolean {
  if (process.env.XMSY_LOG_TS === '0') return false;
  const g = globalThis as unknown as { __xmsyLogTsInstalled?: boolean };
  if (g.__xmsyLogTsInstalled) return false;
  g.__xmsyLogTsInstalled = true;

  const levels = ['log', 'info', 'warn', 'error', 'debug', 'trace'] as const;
  for (const level of levels) {
    const orig = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      try {
        const ts = new Date().toISOString();
        if (args.length === 0) {
          orig(`[${ts}]`);
          return;
        }
        const text = typeof args[0] === 'string' ? format(...(args as [string, ...unknown[]])) : format(...(args as [unknown, ...unknown[]]));
        const stamped = text.split('\n').map((line) => stampLine(line, ts)).join('\n');
        orig(stamped);
      } catch {
        orig(...args);
      }
    };
  }
  return true;
}

/** 供测试：判断当前 console.log 是否已被加戳（不改全局状态） */
export function getLogTimestampProbe(): (msg: string) => string {
  return (msg: string) => stampLine(msg, new Date().toISOString());
}
