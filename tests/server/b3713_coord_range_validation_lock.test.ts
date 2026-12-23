/**
 * B3713 锁：**经纬度要校验范围**（`latitude:999, longitude:999` 不再算出一份阴宅报告）
 *
 * 由来（B3711/B3712 同批扫描第四轮）：
 *   `/api/fengshui/yin {latitude:999,longitude:999}` → **200**（真算了 857–986ms）
 *   `/api/analyze/qizheng {longitude:999,latitude:-999}` → **200**
 *   `/api/analyze {longitude:'x',latitude:null}` → **200**（静默用默认 120/30，这一条**保留**为既有契约）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { validateCoordinates, coordinateProblem } from '../../server/geo_input_validation.ts';

const serverSrc = () => fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');

describe('B3713 经纬度范围校验', () => {
  it('锁1：越界必须拒（经度 ±180 / 纬度 ±90）', () => {
    expect(validateCoordinates({ longitude: 999, latitude: 999 }).ok).toBe(false);
    expect(validateCoordinates({ longitude: 181, latitude: 0 }).ok).toBe(false);
    expect(validateCoordinates({ longitude: 0, latitude: 91 }).ok).toBe(false);
    expect(validateCoordinates({ longitude: -181, latitude: 0 }).ok).toBe(false);
    expect(validateCoordinates({ longitude: 0, latitude: -91 }).ok).toBe(false);
  });

  it('锁2：**边界值与 0 都合法**（赤道 / 本初子午线 / 日界线）', () => {
    expect(validateCoordinates({ longitude: 0, latitude: 0 }).ok).toBe(true);
    expect(validateCoordinates({ longitude: 180, latitude: 90 }).ok).toBe(true);
    expect(validateCoordinates({ longitude: -180, latitude: -90 }).ok).toBe(true);
    expect(validateCoordinates({ longitude: 109.2541, latitude: 34.3819 }).ok).toBe(true);
  });

  it('锁3：**缺省仍合法**（既有契约：不传经纬度走默认 120/30），但"传了非数字"要拒', () => {
    expect(validateCoordinates({}).ok).toBe(true);
    expect(validateCoordinates({ longitude: undefined, latitude: undefined }).ok).toBe(true);
    expect(validateCoordinates({ longitude: 'abc', latitude: 30 }).ok).toBe(false);
    expect(validateCoordinates({ longitude: null, latitude: 30 }).ok).toBe(true);  // null = 未提供
    expect(validateCoordinates({ longitude: NaN, latitude: 30 }).ok).toBe(false);
  });

  it('锁4：数字字符串按数字处理（表单常见）', () => {
    const v = validateCoordinates({ longitude: '109.25', latitude: '34.38' });
    expect(v.ok).toBe(true);
    expect(v.longitude).toBeCloseTo(109.25);
    expect(v.latitude).toBeCloseTo(34.38);
  });

  it('锁5：两处阴宅入口 + 分析入口都接线', () => {
    const s = serverSrc();
    expect(s).toContain('validateCoordinates(body ?? {})');       // readBirthParams（分析入口）
    const yinSites = s.match(/const coords = validateCoordinates\(input\);/g) ?? [];
    expect(yinSites.length).toBe(2);                              // /api/fengshui/yin 与 /yin/correct
  });

  it('锁6：400 文案面向用户（kind=bad_request + detail 指出字段）', () => {
    const p = coordinateProblem({ longitude: 999, latitude: 0 });
    expect(p.kind).toBe('bad_request');
    expect(p.error).toContain('经纬度不合法');
    expect(p.detail).toContain('longitude');
  });
});
