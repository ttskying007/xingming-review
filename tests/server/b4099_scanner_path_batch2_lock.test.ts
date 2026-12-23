/**
 * B4099 — 扫描器路径**第二批** + "未登记路径"自动提示
 *
 * B4069 修了 `/api/actuator`、`/api/config`、`/api/env`；11-09 又冒出 10 条 401：
 * `/api/download`、`/api/swagger.json`、`/api/docker/config`、`/api/v1/openapi.json`、
 * `/api/redis`、`/api/mongo`、`/api/v1/models`、`/api/gql`、`/api/v1/namespaces/kube-system/…`
 *
 * 实测：扫描器 5→**17**、真实 23→**13**、真实错误 401×10 → **0**。
 *
 * 同批加了「未登记路径 Top」：新探测一出现就能看见，不必靠人翻日志。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');

function loadScannerPath(): RegExp {
  const m = SRC.match(/const SCANNER_PATH = (\/.*\/i);/);
  expect(m).toBeTruthy();
  return new RegExp(m![1].slice(1, m![1].lastIndexOf('/')), 'i');
}

describe('B4099 扫描器路径第二批', () => {
  it('锁1（行为）：11-09 实测的 10 类探测全部判扫描器', () => {
    const re = loadScannerPath();
    for (const p of [
      '/api/download', '/api/v1/download', '/api/download/file',
      '/api/docker/config', '/api/swagger.json', '/api/swagger-ui.html',
      '/api/openapi.json', '/api/v1/openapi.json',
      '/api/redis', '/api/mongo', '/api/v1/models', '/api/gql',
      '/api/v1/namespaces/kube-system/configmaps',
    ]) {
      expect(re.test(p), p).toBe(true);
    }
  });

  it('锁2（反证·不误伤）：本仓真实端点仍不判扫描器', () => {
    const re = loadScannerPath();
    for (const p of ['/api/analyze', '/api/calculate', '/api/health', '/api/auth/login', '/api/fengshui/yin', '/api/history', '/api/content/announcement']) {
      expect(re.test(p), p).toBe(false);
    }
  });

  it('锁3：有「未登记路径 Top」机制（自动提示该补清单）', () => {
    expect(SRC).toContain('unregisteredTop');
    expect(SRC).toContain('未登记路径');
  });

  it('锁4：未登记判据是"401/404 且未被 SCANNER_PATH 命中"（不是所有 4xx）', () => {
    expect(SRC).toMatch(/r\.status === 401 \|\| r\.status === 404/);
    expect(SRC).toContain('!SCANNER_PATH.test(p)');
  });

  it('锁5：留痕（两批实测数字）', () => {
    expect(SRC).toContain('扫描器 5→**17**');
    expect(SRC).toContain('真实 23→**13**');
  });
});
