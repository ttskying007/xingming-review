/**
 * B5670（复审 PERF-01）—— 超时不是"停止等待"，要能**不启动**或**真正中止**。
 *  · ms<=0 ⇒ 工厂一次都不调用（复审：0ms 仍执行一次预构造任务）
 *  · 超时 ⇒ abort 信号触发 + DeadlineExceededError.aborted
 *  · 成功 ⇒ 不 abort；定时器清理
 */
import { describe, it, expect, vi } from 'vitest';
import { withDeadlineFactory, DeadlineExceededError, withDeadline } from '../../server/lib/deadline_race.ts';

describe('B5670 · withDeadlineFactory', () => {
  it('预算 <=0 ⇒ 工厂不被调用', async () => {
    const factory = vi.fn(async () => 1);
    await expect(withDeadlineFactory(factory, 0, 'x')).rejects.toBeInstanceOf(DeadlineExceededError);
    expect(factory).not.toHaveBeenCalled();
  });

  it('超时 ⇒ abort 触发，错误带 aborted=true', async () => {
    let aborted = false;
    const p = withDeadlineFactory((signal) => new Promise<number>((resolve) => {
      signal.addEventListener('abort', () => { aborted = true; resolve(-1); });
      setTimeout(resolve, 10_000, 1);
    }), 30, 'slow');
    await expect(p).rejects.toBeInstanceOf(DeadlineExceededError);
    expect(aborted).toBe(true);
    const err = await p.catch((e) => e as DeadlineExceededError & { aborted?: boolean });
    expect(err.aborted).toBe(true);
  });

  it('成功 ⇒ 不 abort、结果原样返回', async () => {
    let aborted = false;
    const v = await withDeadlineFactory((signal) => {
      signal.addEventListener('abort', () => { aborted = true; });
      return Promise.resolve(42);
    }, 1000, 'ok');
    expect(v).toBe(42);
    expect(aborted).toBe(false);
  });

  it('工厂同步抛错 ⇒ 原样 reject（不吞）', async () => {
    await expect(withDeadlineFactory(() => { throw new Error('boom'); }, 1000, 'x')).rejects.toThrow('boom');
  });

  it('旧签名仍可用（向后兼容）', async () => {
    await expect(withDeadline(Promise.resolve(7), 1000, 'old')).resolves.toBe(7);
    await expect(withDeadline(new Promise(() => {}), 20, 'old')).rejects.toBeInstanceOf(DeadlineExceededError);
  });
});
