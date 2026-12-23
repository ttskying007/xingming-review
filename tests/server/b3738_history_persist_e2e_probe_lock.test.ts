/**
 * B3738 锁：历史保存的**端到端探针**必须保持"真跑真断言"（不是写在文档里的一句话）
 *
 * 为什么要它：线上探针账号被 B3662 **跳过写库**，所以"保存链路"从没被端到端验证过——
 * 而这条链路决定用户报告会不会丢。
 * 实测（临时 dist 服务 + 临时目录隔离）：两行 PUT → 索引两行都在、`resultFull` 已外置、
 * 索引文件仅 **319 字节**、blob 2 个、读回全文正常、删一行不影响另一行。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const PROBE = () => fs.readFileSync(path.join(process.cwd(), 'scripts', 'probe_b3738_history_persist_e2e.mjs'), 'utf8');

describe('B3738 历史保存端到端探针', () => {
  it('锁1：隔离红线——必须重定向 HISTORY_DATA_FILE / HISTORY_FULL_DIR / LICENSE_DATA_FILE / CONFIG_FILE', () => {
    const s = PROBE();
    for (const k of ['HISTORY_DATA_FILE', 'HISTORY_FULL_DIR', 'LICENSE_DATA_FILE', 'CONFIG_FILE']) {
      expect(s).toContain(k);
    }
    expect(s).toContain('mkdtempSync');
    expect(s).toContain('rmSync(dir, { recursive: true, force: true })');   // 跑完清理
  });

  it('锁2：跑完必须关掉临时服务（不留孤儿进程/端口）', () => {
    const s = PROBE();
    expect(s).toContain('proc.kill()');
    expect(s).toContain('finally');
  });

  it('锁3：断言覆盖写入/外置/读回/删除/索引体积五件事', () => {
    const s = PROBE();
    for (const k of ['bothPresent', 'externalized', 'hasFull', 'deletionKeptOther', 'idxSize']) {
      expect(s).toContain(k);
    }
    // 必须检查"索引文件本身很小"——外置是否生效的物理证据
    expect(s).toContain('readFileSync(HISTORY).length');
  });

  it('锁4：不得用 `probe-` 设备前缀（B3662 会跳过写库，探针会假失败）', () => {
    const s = PROBE();
    expect(s).not.toContain("deviceId: 'probe-b3738'");
    expect(s).toContain('e2e-b3738');
  });
});
