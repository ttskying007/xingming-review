/**
 * B4499 —— 总预算必须覆盖"打开 COG / 取图像"，不能只覆盖 `readRasters`
 *
 * 现场：真实用户 `GET /api/dem/copernicus` n=3、**p50 25,004ms 全 502/503**；
 * 复现（2.2° bbox / 5 瓦片）**31.4s / 28.2s** 才返回，且 `degraded:true, resolution:951`（overview 粗层）
 * ⇒ 客户端 B4417 会丢弃换 terrarium ⇒ **白等 30 秒仍没数据**。
 * 根因：`getImageCached`（open COG + range 往返）与 `getTiffObjectCached` 没有限时（B4386 同族：deadline 只在批间检查）。
 *
 * 判据：①`withDeadline` 快路径原样返回；②超时抛 `DeadlineExceededError` 且带 label/ms；
 * ③`ms <= 0`（预算已耗尽）**立即失败、不再出站**；④不泄漏定时器（进程能自然退出）；
 * ⑤源码：两处取数都套 `bounded(...)`，旧"裸 await"不许复活。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { withDeadline, DeadlineExceededError } from '../../server/lib/deadline_race';

const SRC = fs.readFileSync('server/routes/dem_proxy.ts', 'utf8');

describe('B4499 DEM 总预算覆盖 COG 打开', () => {
  it('① 快路径：原样返回结果', async () => {
    await expect(withDeadline(Promise.resolve(42), 500, 'x')).resolves.toBe(42);
  });

  it('② 超时：抛 DeadlineExceededError 且带 label/ms', async () => {
    const slow = new Promise((r) => setTimeout(() => r('late'), 200));
    const t0 = Date.now();
    await expect(withDeadline(slow, 30, '打开 COG')).rejects.toBeInstanceOf(DeadlineExceededError);
    const cost = Date.now() - t0;
    expect(cost).toBeGreaterThanOrEqual(20);
    expect(cost).toBeLessThan(180);
    try {
      await withDeadline(new Promise(() => {}), 10, '打开 COG');
    } catch (e) {
      const err = e as DeadlineExceededError;
      expect(err.label).toBe('打开 COG');
      expect(err.ms).toBe(10);
      expect(err.message).toContain('预算');
    }
  });

  it('③ 预算耗尽（ms<=0）⇒ 立即失败，不等待', async () => {
    const t0 = Date.now();
    await expect(withDeadline(new Promise(() => {}), 0, '打开 COG')).rejects.toBeInstanceOf(DeadlineExceededError);
    await expect(withDeadline(new Promise(() => {}), -5, '打开 COG')).rejects.toBeInstanceOf(DeadlineExceededError);
    expect(Date.now() - t0).toBeLessThan(50);
  });

  it('④ 不泄漏定时器：超时后进程不被挂住（同批多个超时也能收尾）', async () => {
    const t0 = Date.now();
    await Promise.allSettled([1, 2, 3].map(() => withDeadline(new Promise(() => {}), 20, 'p')));
    expect(Date.now() - t0).toBeLessThan(200);
  });

  it('⑤ 源码：两处取数都套 bounded，裸 await 不许复活', () => {
    expect(SRC).toContain("bounded(getImageCached(tileKey)");
    expect(SRC).toContain("bounded(getTiffObjectCached(`${COPERNICUS_BASE}/${tileKey}`)");
    expect(SRC).not.toContain('const image = await getImageCached(tileKey);');
    expect(SRC).not.toContain('const tiff = await getTiffObjectCached(');
  });
});
