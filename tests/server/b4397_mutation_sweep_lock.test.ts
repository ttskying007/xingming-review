/**
 * B4397 —— 把"先基线再变异"的扫描做成**可复用脚本**，并补掉它抓到的两个洞
 *
 * 由来：B4394 的第一版扫描只发目标字段 ⇒ 18 条全 400（大多来自"缺必填"，什么也没测到）。
 * 加上基线后连续两批在 5 条链上抓出 **4 个真 500 + 12 处"越界照算"**。于是把它固化成命令：
 * `npm run probe:mutation`（`scripts/probe_b4397_endpoint_mutation_sweep.mjs`）。
 *
 * 本批脚本自己又抓到 2 个：
 *  ① `POST /api/fengshui/floorplan/ai-recognize {image:'x'.repeat(400)}` ⇒ **500**
 *     （`Buffer.from(任意字符串,'base64')` 从不抛错 ⇒ 必须先验"它是不是图片"）；
 *  ② `POST /api/geo/amap-proxy {lat:999,radius:1000}` ⇒ 200 且**真的发给上游**（只判了 finite，没判范围）。
 *
 * 判据：
 *  ① 图片校验：垃圾/非图片魔数/非法字符 ⇒ 400；1×1 合法 PNG ⇒ 放行（422 由引擎给，语义不变）；
 *  ② amap：lat/lng/radius 越界 ⇒ 400；
 *  ③ 脚本：`--gate` 语义（全部 4xx/白名单 200 ⇒ exit 0；登录失败 ⇒ exit 3 而不是 0）；
 *  ④ npm 入口存在且带 `--gate`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import express from 'express';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';
import { validateFloorplanImage, validateAmapProxyParams } from '../../server/fengshui_input_validation.ts';

const PNG_1x1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('B4397 图片/amap 校验', () => {
  it('① 图片：垃圾 base64 / 非图片魔数 / 非法字符 / 太短 ⇒ 400 文案；1×1 合法 PNG 放行', () => {
    expect(validateFloorplanImage({ image: 'x'.repeat(400) })).toContain('不是 PNG/JPEG/WEBP');
    expect(validateFloorplanImage({ image: 'A'.repeat(400) })).toContain('不是 PNG/JPEG/WEBP');
    expect(validateFloorplanImage({ image: '!!!'.repeat(40) })).toContain('非法字符');
    expect(validateFloorplanImage({ image: 'x' })).toContain('长度不足 100');
    expect(validateFloorplanImage({ image: 123 })).toContain('缺少图片数据');
    expect(validateFloorplanImage({ image: PNG_1x1 })).toBeNull();
  });

  it('② amap：lat/lng/radius 范围（原来 lat:999 会发给上游）', () => {
    expect(validateAmapProxyParams({ lat: 999, lng: 109.27, radius: 1000 })).toContain('lat 超出');
    expect(validateAmapProxyParams({ lat: 34.38, lng: 999, radius: 1000 })).toContain('lng 超出');
    expect(validateAmapProxyParams({ lat: 34.38, lng: 109.27, radius: 0 })).toContain('radius 超出');
    expect(validateAmapProxyParams({ lat: 34.38, lng: 109.27, radius: 999999 })).toContain('radius 超出');
    expect(validateAmapProxyParams({ lat: 34.38, lng: 109.27, radius: 1000 })).toBeNull();
    expect(validateAmapProxyParams({})).toContain('缺少合法');
  });

  /**
   * 真反证（B4037 要求）：起一个"**什么坏值都回 200**"的桩服务，让扫描器无从判错
   * ⇒ 它必须 exit 1（"坏值被接受"），而不是一路绿灯。
   */
  it('③a 反证：桩服务对所有变异都回 200 ⇒ 扫描器必须 exit 1', async () => {
    const app = express();
    app.use(express.json());
    app.post('/api/auth/login', (_req, res) => { res.json({ token: 'stub' }); });
    app.post('/api/fengshui/luopan', (_req, res) => { res.json({ ok: true }); });
    const srv = await startFetchSafe(() => app.listen(0) as never);
    /**
     * 必须用**异步 spawn**：`execFileSync` 会阻塞父进程事件循环（B4352 的坑），
     * 桩服务就在同一进程里 ⇒ 子进程永远连不上 ⇒ 会得到 exit 3（"不适用"）而不是 exit 1。
     */
    const code = await new Promise<number>((resolve) => {
      const child = spawn(process.execPath, ['scripts/probe_b4397_endpoint_mutation_sweep.mjs', '--gate', '--only', 'luopan', '--url', srv.base], {
        env: { ...process.env, MUTATION_EVIDENCE: 'tests/fixtures/_b4397_refute.json' },
        stdio: 'ignore',
      });
      child.on('exit', (c) => resolve(c ?? 1));
    });
    await srv.close();
    fs.rmSync('tests/fixtures/_b4397_refute.json', { force: true });
    expect(code).toBe(1);
  }, 90000);

  it('③b 登录失败必须 exit 3（不适用），不许当成通过', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, ['scripts/probe_b4397_endpoint_mutation_sweep.mjs', '--gate', '--only', 'luopan'], {
        env: { ...process.env, PROBE_PASS: 'definitely-wrong', MUTATION_EVIDENCE: 'tests/fixtures/_b4397_badlogin.json' },
        stdio: 'pipe',
      });
    } catch (e: any) { code = e.status ?? 1; }
    expect(code).toBe(3);
    fs.rmSync('tests/fixtures/_b4397_badlogin.json', { force: true });
  }, 60000);

  it('④ npm 入口存在且带 --gate', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const cmd = String(pkg.scripts['probe:mutation'] ?? '');
    expect(cmd).toMatch(/--gate\s*$/);
    expect(cmd).toMatch(/mutation_sweep\.mjs/);
  });
});
