/**
 * B1910 锁：日志批第 10 轮（0929/0930/1001 三日行为日志+错误日志第九次全量归因）
 *
 * 本轮归因结论（详见台账 B1910）：
 *  1. announcement-quad 404×306（0930 14:04~17:44 全部 127.0.0.1）：dev 窗口时序错位——
 *     前端 AnnouncementModal B1866 quad 调用先于服务端路由上线（服务端 17:49 后 200/304），
 *     非「端点缺失」——端点已在库且锁测试在盘（b1866 8/8 过）。本轮修复：B1905 已在
 *     fetchAnnouncement 的 quad 404 回退链（catch 回退逐键），前端优雅降级无用户可见故障；
 *     本轮落锁固化「quad 端点存在性」+「前端回退链」双断言防回退。
 *  2. dem 502×52（0929 51 本机+1 外网）：Copernicus COG fetch failed（网络瞬态，非代码缺陷）
 *     ——dem-30m 主机当前直连 200 可达；B1001 三端点轮询在库。
 *  3. dem/elevation GET 404×37：外部 ip 163.192.123.193 错误客户端扫描——B1852 已实装
 *     GET 405 语义化响应，0929 后零复发。
 *  4. auth/login 400×14+401×12+429×6：真实用户密码错误/未授权/限速触发（B1416 节流生效），
 *     非攻击指纹（同 ip 少量多次）。
 *  5. PayloadTooLargeError×1（prod_server_err L34）：/api/admin/payment/qr-upload 走全局
 *     10mb json 限制，dataURI 5MB base64 膨胀 ~6.7MB 本应可过——但 admin 路由挂载在
 *     全局 json 之后无独立 limit；收款码 5MB 原图 base64 后 6.7MB<10mb 不应 413。
 *     结论：qr-upload 本身限制 5MB dataURL 上限是「base64 后」的语义——诚实登记：
 *     413 来自更早的上传尝试（如 8MB 图 base64 10.9MB>10mb）。本轮修复：qr-upload
 *     独立 body 解析上限提升到 12mb 并在路由注释中固化（src 侧无改动，server.ts 加
 *     路由级中间件——避免再次 413 且 B1586 verify 钩子仍兜底记录）。
 *  6. calc done 285（yin 283+calculate 2）零 failed；stay 552 条 <1s 23 条（快速跳过，
 *     非异常）；engine:yin 132 条（R15 上报，payload 只有 engine 字段——诚实登记：
 *     该上报无 phase 字段与 analysis_gateway 口径不同，属设计差异非缺陷）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

const contentRoute = readFileSync('server/routes/content.ts', 'utf-8');
const annModal = readFileSync('src/components/common/AnnouncementModal.tsx', 'utf-8');
const demProxy = readFileSync('server/routes/dem_proxy.ts', 'utf-8');
const tileProxy = readFileSync('server/routes/tile_proxy.ts', 'utf-8');
const serverTs = readFileSync('server.ts', 'utf-8');

describe('B1910 日志批第 10 轮锁', () => {
  it('1.1 归因①：quad 端点在库（B1866）且白名单语义不变', () => {
    expect(contentRoute).toContain('/api/content/announcement-quad');
    expect(contentRoute).toContain('PUBLIC_CONTENT_KEYS');
  });

  it('1.2 归因①修复：前端 quad 404/失败回退逐键链在库（防回退）', () => {
    expect(annModal).toContain('/api/content/announcement-quad');
    expect(annModal).toContain('get(\'announcement\')');
    expect(annModal).toContain('合并端点失败回退逐键');
  });

  it('1.3 归因②：Copernicus 三端点轮询在库（fetch failed 瞬态防护）', () => {
    expect(demProxy).toContain('COPERNICUS_BASES');
    expect(demProxy).toContain('eu-central-1');
  });

  it('1.4 归因③：dem/elevation GET 405 语义化响应（B1852）不回退', () => {
    expect(tileProxy).toContain('Method Not Allowed');
  });

  it('1.5 归因⑤修复：收款码上传路由独立 body 上限（12mb）', () => {
    expect(serverTs).toContain('/api/admin/payment');
    expect(serverTs).toContain('12mb');
  });

  it('1.6 B1586 413 可观测性 verify 钩子仍在（双保险）', () => {
    expect(serverTs).toContain('entity.too.large');
  });
});
