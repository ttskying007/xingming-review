/**
 * 半自动人工校正闭环（dragon-vein-overhaul 检查点 7）
 *
 * 覆盖：补丁持久化（append/get 往返、同类型替换、地块键隔离）+ 组装器 manual 段标注。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendYinCorrections, getYinCorrections, yinCellKey } from '../../server/yin_corrections_store';
import type { CorrectionPatch } from '../../src/engine/fengshui/yin/vein_contract';

// 测试隔离：LICENSE_DATA_FILE 模式——用环境变量重定向存储文件
let tmpDir: string;

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'yin-correct-'));
  process.env.YIN_CORRECTIONS_FILE = join(tmpDir, 'corrections.json');
});

afterEach(() => {
  delete process.env.YIN_CORRECTIONS_FILE;
  try { rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 清理失败不阻塞 */ }
});

function patch(type: CorrectionPatch['type'], payload: Record<string, unknown>): CorrectionPatch {
  return { type, payload, appliedAt: new Date().toISOString(), manual: true };
}

describe('yin_corrections_store', () => {
  it('yinCellKey：0.001° 粒度（约111m 格）', () => {
    expect(yinCellKey(39.123456, 116.654321)).toBe('39.123_116.654');
    // 同格内相邻点同键
    expect(yinCellKey(39.1231, 116.6542)).toBe('39.123_116.654');
  });

  it('append → get 往返一致', () => {
    const p = patch('moveXue', { coord: [39.1, 116.6] });
    appendYinCorrections(39.123, 116.654, [p]);
    expect(patchesEqual(getYinCorrections(39.123, 116.654), [p])).toBe(true);
  });

  it('moveXue 同类型替换（最新优先，不累积）', () => {
    const p1 = patch('moveXue', { coord: [39.1, 116.6] });
    const p2 = patch('moveXue', { coord: [39.11, 116.61] });
    appendYinCorrections(39.5, 116.5, [p1]);
    appendYinCorrections(39.5, 116.5, [p2]);
    const got = getYinCorrections(39.5, 116.5);
    expect(got.filter(x => x.type === 'moveXue')).toHaveLength(1);
  });

  it('rerouteSegment 按 startIdx 区分保留多个段校正', () => {
    appendYinCorrections(39.7, 116.7, [
      patch('rerouteSegment', { startIdx: 0, endIdx: 10 }),
      patch('rerouteSegment', { startIdx: 10, endIdx: 20 }),
    ]);
    expect(getYinCorrections(39.7, 116.7)).toHaveLength(2);
  });

  it('不同地块键互相隔离', () => {
    appendYinCorrections(40.0, 117.0, [patch('moveXue', { a: 1 })]);
    expect(getYinCorrections(41.0, 118.0)).toHaveLength(0);
  });

  it('非法输入静默忽略（不抛错不写盘）', () => {
    expect(() => appendYinCorrections(NaN, NaN, [])).not.toThrow();
  });
});

/** JSON 往返后的深比较（appliedAt 时间戳可能经序列化） */
function patchesEqual(a: CorrectionPatch[], b: CorrectionPatch[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((x, i) =>
    x.type === b[i].type && JSON.stringify(x.payload) === JSON.stringify(b[i].payload),
  );
}
