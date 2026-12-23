/**
 * B3835 行为锁的子进程：持续往 stdout 写，父进程会**提前关掉读取端**。
 * 场景等价于"prod.log 被轮转/管道被关"——此时 console.log 会 EPIPE。
 * 修复前：EPIPE 变成 uncaughtException 或未捕获的 stdout 'error' → 进程退出。
 * 修复后：只留痕 → 进程继续活着（活到第 60 轮并写 alive 文件后自己退出 0）。
 */
import fs from 'node:fs';

process.env.ERROR_LOG = '1';
process.env.ERROR_LOG_DIR = process.env.B3835_LOG_DIR || '.';
const { attachProcessErrorHandlers } = await import('../../../server/error_log.ts');
attachProcessErrorHandlers();

let n = 0;
const tick = () => {
  n += 1;
  for (let i = 0; i < 200; i++) console.log(`[b3835] line ${n}-${i} ${'x'.repeat(200)}`);
  if (n >= 60) {
    try { fs.writeFileSync(process.env.B3835_ALIVE_FILE || 'alive.txt', String(n)); } catch { /* ignore */ }
    process.exit(0);
  }
  setTimeout(tick, 20);   // 不许 unref：否则管道一断、事件循环空了，进程会"正常退出 0"把结论搞错
};
tick();
