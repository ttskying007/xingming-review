/**
 * B3835 反证用子进程：**故意不挂** EPIPE 处理。
 * 同样的"父进程提前关闭读取端"场景下，它必须非 0 退出 —— 用来证明
 * `b3835` 锁1 抓的是真问题（而不是一个永远通过的空转断言）。
 */
import fs from 'node:fs';

let n = 0;
const tick = () => {
  n += 1;
  for (let i = 0; i < 200; i++) console.log(`[no-hook] ${n}-${i} ${'y'.repeat(200)}`);
  if (n >= 60) {
    try { fs.writeFileSync(process.env.B3835_ALIVE_FILE || 'alive.txt', String(n)); } catch { /* ignore */ }
    process.exit(0);
  }
  setTimeout(tick, 20);
};
tick();
