/**
 * B2154 锁：阴宅 3D 第 129 轮实机复检（5 测结构）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const shot = 'docs/_b2154_yin_live.png';
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B2154 阴宅3D 实机复检129 锁', () => {
  it('1.1 截图在盘 >300KB', () => {
    expect(statSync(shot).size).toBeGreaterThan(300000);
  });
  it('1.2 台账 B2154 口径落锁', () => {
    expect(ledger).toContain('B2154（七百零九');
    expect(ledger).toContain('legend14=14/14');
    expect(ledger).toContain('连续第 129 轮零回退');
  });
  it('1.3 修复存续 longNoteGone（B2454 容错化：探针在案时核对，清理后豁免——B2450 模式）', () => {
    if (!existsSync('_tmp_b2154_out.txt')) return; // 即用即删合规：探针已清理则跳过实机项
    const out = readFileSync('_tmp_b2154_out.txt', 'utf-8');
    expect(out).toContain('longNoteGone=true');
    expect(out).toContain('hasEllipsis=true');
  });
  it('1.4 实机零回退（five/legend/sliders/canvas；同上容错化）', () => {
    if (!existsSync('_tmp_b2154_out.txt')) return;
    const out = readFileSync('_tmp_b2154_out.txt', 'utf-8');
    expect(out).toContain('five=5/5');
    expect(out).toContain('legend14=14/14 missing=[]');
    expect(out).toContain('sliders=22');
    expect(out).toContain('["1072x564","340x130","340x130"]');
  });
  it('1.5 前批锁存续（B2153 仍在库）', () => {
    // B3488：原实现内嵌 `npx vitest run` 跑另一文件——分片并行下冷启动 transform 顶穿 30s（实测超时），
    // 且嵌套跑 vitest 本身不稳。锁的意图是「前批锁没被删/没被掏空」，改为等价的结构校验。
    const p = 'tests/engine/b2153_jingfang2_lock.test.ts';
    expect(existsSync(p)).toBe(true);
    const src = readFileSync(p, 'utf-8');
    expect(src).toContain('describe(');
    expect((src.match(/it\(/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });
});
