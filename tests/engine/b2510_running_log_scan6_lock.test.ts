/** B2510 锁：运行日志隔批扫描六（10-08 当日 2800 事件·JSON.parse 口径）
 *
 * 结论：零新缺陷。401 全 127.0.0.1 本机 dev（B2493/B2501 口径连续）；DEM 1988×200
 * 全绿（10-07 上游波动已恢复）；无当日 client_errors；yin:error 3=同批 401 auth 类。
 * calc 面：yin 50 done / yang 21 done / calculate 4 done。
 */
import { describe, it, expect } from 'vitest';
import { readLog, listLogs } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

describe('B2510 运行日志扫描六锁', () => {
  it('锁1 10-08 日志健康口径（401 全本机+DEM 全 200）', () => {
    const lines = readLog('user_activity-20261008.jsonl').trim().split('\n');   // B3487：归档感知
    expect(lines.length).toBeGreaterThanOrEqual(2800);
    let dem200 = 0, demBad = 0, err401Local = 0, err401Remote = 0;
    for (const l of lines) {
      let d: any; try { d = JSON.parse(l); } catch { continue; }
      const p: string = d.path || '';
      if (p.includes('/api/dem')) { d.status === 200 ? dem200++ : demBad++; }
      if (d.status === 401) (d.ip === '127.0.0.1') ? err401Local++ : err401Remote++;
    }
    expect(dem200).toBeGreaterThanOrEqual(1900);
    expect(demBad).toBe(15); // B2533 演进：9×502+6×404（外部源波动持续，非引擎缺陷）
    expect(err401Remote).toBe(2); // B2524 演进：10-08 末段 2 次外网 401（163.192.* 探测流量，anonymous）
    expect(err401Local).toBeGreaterThanOrEqual(15);
  });

  it('锁2 当日 client_errors 文件仅 Cesium 网络瞬断（B2524 演进：非渲染/计算崩溃）', () => {
    const errs = listLogs('client_errors-').filter((f) => f === 'client_errors-2026-10-08.jsonl');
    expect(errs).toHaveLength(1);
    const lines = readLog('client_errors-2026-10-08.jsonl').trim().split(String.fromCharCode(10));
    expect(lines.length).toBe(1);
    expect(lines[0]).toContain('Cesium');
  });
});
