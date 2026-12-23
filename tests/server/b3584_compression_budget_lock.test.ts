/**
 * B3584 锁：**大 JSON 走 gzip，且压缩必须在路由之前**（用户真实流量口径）
 *
 * 动机：B3582 把 `/api/calculate` 从 19.46MB 瘦到 11.22MB，但我一直用**未压缩字节**谈收益。
 * 这次实测线上：
 *   - `Accept-Encoding: gzip` → **200 / 622,586 B / 27.2s**（11.22MB 压成 0.62MB，**18.0×**）
 *   - 不带 Accept-Encoding  → 200s 内只传了 7.95MB（裸传输在本链路下 >200s 传不完）
 * 结论：移动端真实到手 ≈0.62MB；**压缩是主链路第一道瘦身**，一旦被误删/挪到路由之后，
 * 用户会立刻从"0.6MB/27s"掉回">200s 传不完"——这是必须被锁住的能力。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SERVER = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
const EVIDENCE = path.join(ROOT, 'docs', 'evidence', '_tmp_b3584_live_gzip.json');

describe('B3584 主链路压缩预算', () => {
  it('锁1：compression 必须在 /api/calculate 之前注册（否则大 JSON 裸传）', () => {
    const compAt = SERVER.indexOf('compression({');
    const calcAt = SERVER.indexOf('/api/calculate');
    expect(compAt).toBeGreaterThan(-1);
    expect(calcAt).toBeGreaterThan(-1);
    expect(compAt).toBeLessThan(calcAt);
  });

  it('锁2：级别与阈值是"隧道带宽敏感"的设定（level 8 / threshold ≤ 1024B）', () => {
    const block = SERVER.slice(SERVER.indexOf('compression({'), SERVER.indexOf('compression({') + 900);
    expect(block).toMatch(/level:\s*8/);
    const th = /threshold:\s*(\d+)/.exec(block);
    expect(th, 'threshold 必须显式设置').toBeTruthy();
    expect(Number(th![1])).toBeLessThanOrEqual(1024);
  });

  it('锁3：SSE（text/event-stream）必须排除，其余交给 compression.filter', () => {
    const block = SERVER.slice(SERVER.indexOf('compression({'), SERVER.indexOf('compression({') + 900);
    expect(block).toContain('text/event-stream');
    expect(block).toContain('return false');
    expect(block).toContain('compression.filter(req, res)');
  });

  it('锁4：线上实测证据在库，且压缩率 ≥ 10×（能力不达标就该重新审视配置）', () => {
    expect(fs.existsSync(EVIDENCE)).toBe(true);
    const j = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8'));
    expect(j.endpoint).toBe('POST /api/calculate');
    expect(j.measurements.gzip.http).toBe(200);
    expect(j.measurements.gzip.transferBytes).toBeGreaterThan(0);
    const ratio = j.uncompressedJsonBytes / j.measurements.gzip.transferBytes;
    expect(ratio).toBeGreaterThanOrEqual(10);
    expect(j.config.sseExcluded).toBe(true);
  });
});
