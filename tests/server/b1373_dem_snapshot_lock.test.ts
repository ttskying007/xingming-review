/**
 * B1373 永久锁：帝陵坐向跑批 DEM 快照固定层（B1359 定因遗留收口）。
 *
 * 背景：scripts/duipai_tomb_batch.ts 每次在线拉取 Copernicus DEM，上游数据/插值
 * 跨批漂移（±3 例噪声带，见 docs/定因报告_B1359_层2坐向离群两假设证伪.md），
 * 层②坐向对拍基线跨批不可比——算法改动收益无法与数据漂移区分。
 * 机制：按墓 id 落盘 DEM 快照（tests/fixtures/dem_snapshots/，含 elevations+
 * sha256 校验和+坐标一致性防陈旧命中）；DUIPAI_DEM_MODE=auto（默认快照优先，
 * 缺则在线+落盘）/refresh（强制在线覆写）/readonly（离线 CI，缺快照报
 * DEM_NO_SNAPSHOT 跳过）。
 * 本锁以临时目录注入纯 IO 函数，不触网、不写 fixtures。
 */
import { describe, it, expect } from 'vitest';
import { mkdtempSync, existsSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  demChecksum, demSnapshotPath, readDemSnapshot, writeDemSnapshot,
  type DemSnapshot,
} from '../../scripts/duipai_tomb_batch';

const COORD: [number, number] = [34.2345, 108.9876];
const fakeDem = (seed: number) => ({ width: 4, height: 4, bbox: { a: 1 }, resolution: 30.5, data: Float32Array.from({ length: 16 }, (_, i) => 1000 + ((i * seed) % 97)) });

describe('B1373 跑批 DEM 快照固定层', () => {
  it('锁1：写快照→读回逐项一致 + 校验和稳定可复算', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b1373-'));
    const dem = fakeDem(3);
    const snap = writeDemSnapshot(dir, 'QIANLING', COORD, dem);
    expect(snap.checksum).toBe(demChecksum(dem.data));
    expect(snap.checksum).toMatch(/^[0-9a-f]{64}$/);
    // 同数据复算校验和一致（浮点文本化稳定）
    expect(demChecksum(Float32Array.from(dem.data))).toBe(snap.checksum);
    // 文件落盘于 dem_snapshots 语义路径
    expect(existsSync(demSnapshotPath(dir, 'QIANLING'))).toBe(true);
    // 读回逐项一致
    const back = readDemSnapshot(dir, 'QIANLING', COORD);
    expect('error' in back).toBe(false);
    const s = back as DemSnapshot;
    expect(s.width).toBe(4);
    expect(s.height).toBe(4);
    expect(s.elevations).toEqual(Array.from(dem.data));
    expect(s.checksum).toBe(snap.checksum);
    expect(s.coord).toEqual(COORD);
  });

  it('锁2：缺快照=no_snapshot；校验和篡改=checksum_mismatch；坐标漂移=coord_mismatch（防陈旧命中）', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b1373-'));
    // 缺快照
    expect(readDemSnapshot(dir, 'NONE', COORD)).toEqual({ error: 'no_snapshot' });
    // 校验和篡改
    writeDemSnapshot(dir, 'T1', COORD, fakeDem(5));
    const f = demSnapshotPath(dir, 'T1');
    const j = JSON.parse(readFileSync(f, 'utf-8')) as DemSnapshot;
    j.elevations[0] += 50; // 模拟上游 DEM 漂移后被读出
    require('fs').writeFileSync(f, JSON.stringify(j), 'utf-8');
    expect(readDemSnapshot(dir, 'T1', COORD)).toEqual({ error: 'checksum_mismatch' });
    // tomb_presets 坐标改动后快照陈旧 → 拒用（独立快照保持校验和有效，隔离 coord 断言）
    writeDemSnapshot(dir, 'T2', COORD, fakeDem(5));
    expect(readDemSnapshot(dir, 'T2', [COORD[0] + 0.001, COORD[1]])).toEqual({ error: 'coord_mismatch' });
  });

  it('锁3：特殊字符 id 安全化文件名（不逃逸快照目录）', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b1373-'));
    writeDemSnapshot(dir, '../evil/id with 空格', COORD, fakeDem(7));
    // 写入被清洗到目录内，且可读回
    const back = readDemSnapshot(dir, '../evil/id with 空格', COORD);
    expect('error' in back).toBe(false);
  });
});
