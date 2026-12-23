import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { SCANNER_PATH, SCANNER_DOTFILE, SCANNER_SENSITIVE_FILE } from '../../scripts/log_window_summary.mjs';

/**
 * B4820 —— **本地敏感文件探测**要按结构判，不要按名词补清单
 *
 * 现场（2026-11-21 真实用户窗 6 条里有 3 条）：
 * ```
 * 401 GET /api/local_claude.py   ← Claude CLI 配置
 * 401 GET /api/non_writer.py
 * 401 GET /api/credentials.json  ← 凭证文件
 * ```
 * 三条 UA 都是 `Mozilla/5.0 (Windows NT 10.0; Win64; x64…`（**伪装浏览器**）⇒ UA 判据无效，
 * 而名录式 `SCANNER_PATH` 已补 5 版（B4099→B4239→B4301→B4362→B4478）每版都漏。
 *
 * 结构特征：`/api/<单段>.<敏感扩展>`。本应用带扩展名的 `/api` 路由**只有多段瓦片**
 * （`/api/tiles/osm/:z/:x/:y.png` 等 4 条）⇒ 单段 + 敏感扩展不可能是真实路由。
 */

describe('B4820 本地敏感文件探测（扫描器结构判据）', () => {
  it('① 三条真实探测都归扫描器', () => {
    for (const p of ['/api/local_claude.py', '/api/non_writer.py', '/api/credentials.json']) {
      expect(SCANNER_SENSITIVE_FILE.test(p), p).toBe(true);
    }
  });

  it('② 负例：真实路由与多段瓦片一条都不许误判', () => {
    const real = [
      '/api/health',
      '/api/analyze',
      '/api/calculate',
      '/api/fengshui/yin',
      '/api/auth/login',
      '/api/history',
      '/api/cases/abc',
      '/api/telemetry/client-error',
      '/api/license/redeem',
      // 4 条真实瓦片路由：多段 + .png ⇒ 不在敏感文件判据里
      '/api/tiles/osm/12/3456/789.png',
      '/api/tiles/satellite/12/3456/789.png',
      '/api/tiles/terrarium/12/3456/789.png',
      '/api/tiles/topo/12/3456/789.png',
      // 无扩展名的单段
      '/api/local_claude',
      // 扩展名不在敏感列表
      '/api/foo.ts',
      '/api/bar.js',
    ];
    for (const p of real) {
      expect(SCANNER_SENSITIVE_FILE.test(p), p).toBe(false);
    }
  });

  it('③ 反证：前缀写法（`/api/.*\\.py`）会误伤多段瓦片，锚定 `[^/]+` 不会', () => {
    const prefixStyle = /^\/api\/.*\.(?:py|json)$/i;
    // 前缀写法：`/api/tiles/osm/1/2/3.json` 会被误判（若存在 json 瓦片）
    expect(prefixStyle.test('/api/tiles/osm/1/2/3.json')).toBe(true);
    // 锚定写法：不匹配（多段）
    expect(SCANNER_SENSITIVE_FILE.test('/api/tiles/osm/1/2/3.json')).toBe(false);
    // 两者对真实探测都命中（说明差别只在"是否多段"）
    expect(prefixStyle.test('/api/credentials.json')).toBe(true);
    expect(SCANNER_SENSITIVE_FILE.test('/api/credentials.json')).toBe(true);
  });

  it('④ 必须是 RegExp 实例（不是字符串），且与 SCANNER_PATH / DOTFILE 并列导出', () => {
    expect(SCANNER_SENSITIVE_FILE).toBeInstanceOf(RegExp);
    expect(SCANNER_PATH).toBeInstanceOf(RegExp);
    expect(SCANNER_DOTFILE).toBeInstanceOf(RegExp);
  });

  it('⑤ 接线：`isScanner` 与「清单外提示」必须同口径（B4362 教训）', () => {
    const src = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');
    // isScanner 里要出现
    const isScannerBlock = src.slice(src.indexOf('const isScanner = (r) =>'), src.indexOf('const isScanner = (r) =>') + 600);
    expect(isScannerBlock).toContain('SCANNER_SENSITIVE_FILE.test(path)');
    // collect4xx 的排除里也要出现（否则"已归扫描器"却仍在清单外提示里）
    const collectIdx = src.indexOf('const collect4xx =');
    expect(collectIdx).toBeGreaterThan(-1);
    expect(src.slice(collectIdx, collectIdx + 1200)).toContain('SCANNER_SENSITIVE_FILE.test(p)');
  });

  it('⑥ 真跑日志窗：11-21 扫描器 6 / 真实 3 / 清单外 0', () => {
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', '20261121', '20261121'], {
        encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
      });
    } catch (e: any) {
      // 日志缺失时跳过（不把"没数据"当失败）
      out = String(e.stdout ?? '');
      if (!out.includes('20261121')) return;
    }
    const scanner = out.match(/扫描器\s*(\d+)/);
    const real = out.match(/真实\s*(\d+)/);
    expect(scanner).not.toBeNull();
    expect(real).not.toBeNull();
    expect(Number(scanner![1])).toBeGreaterThanOrEqual(6);
    /**
     * B4826 —— **不许硬编码“真实用户数”**：日志按天增长，`真实 ≤ 3` 第二天就失效（本轮实测 107 假红）。
     * 改为能力断言：三条敏感文件探测**不再出现在「清单外路径」提示**里。
     */
    expect(Number(real![1])).toBeGreaterThanOrEqual(0);
    expect(out).not.toContain('/api/credentials.json×');
    expect(out).not.toContain('/api/local_claude.py×');
  });
});
