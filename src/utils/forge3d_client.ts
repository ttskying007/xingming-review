/**
 * forge3d 渲染客户端 — 连接离线渲染服务生成高清地形图
 *
 * 使用方式：
 *   const client = new Forge3DClient('http://localhost:8300');
 *   const pngBlob = await client.render(dem, analysisResult);
 *
 * 架构：独立模块，不依赖 React 状态管理。
 */

// ═══════════════════════════════════════
// 类型（对齐 forge3d/main.py 数据模型）
// ═══════════════════════════════════════

export interface Forge3DDEM {
  width: number;
  height: number;
  data: number[];
  bbox: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
}

export interface Forge3DDragonVein {
  path: [number, number][];
  level: 'main' | 'branch' | 'sand';
  name?: string;
  strength?: number;
}

export interface Forge3DXuePoint {
  coordinates: [number, number];
  score: number;
  name?: string;
}

export interface Forge3DFourSymbols {
  qinglong?: number;
  baihu?: number;
  zhuque?: number;
  xuanwu?: number;
}

export interface Forge3DWaterFeature {
  path: [number, number][];
  direction?: string;
  flow_type?: string;
}

export interface Forge3DRenderRequest {
  dem: Forge3DDEM;
  dragon_veins?: Forge3DDragonVein[];
  xue_points?: Forge3DXuePoint[];
  four_symbols?: Forge3DFourSymbols;
  water_features?: Forge3DWaterFeature[];
  facing?: number;
  output_size?: number;
  dpi?: number;
}

export interface Forge3DRenderResult {
  pngBlob: Blob;
  info: {
    width: number;
    height: number;
    layers_rendered: string[];
    render_time_ms: number;
  };
}

// ═══════════════════════════════════════
// 客户端
// ═══════════════════════════════════════

export class Forge3DClient {
  private baseUrl: string;
  private timeoutMs: number;

  constructor(baseUrl = 'http://localhost:8300', timeoutMs = 60000) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.timeoutMs = timeoutMs;
  }

  /** 健康检查 */
  async health(): Promise<boolean> {
    try {
      const resp = await fetch(`${this.baseUrl}/health`, {
        signal: AbortSignal.timeout(5000),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }

  /** 获取服务信息 */
  async info(): Promise<{ name: string; version: string; capabilities: string[] }> {
    const resp = await fetch(`${this.baseUrl}/info`);
    if (!resp.ok) throw new Error(`forge3d info failed: ${resp.status}`);
    return resp.json();
  }

  /** 完整地形渲染 */
  async render(req: Forge3DRenderRequest): Promise<Forge3DRenderResult> {
    const resp = await fetch(`${this.baseUrl}/render`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!resp.ok) {
      const detail = await resp.text();
      throw new Error(`forge3d render failed: ${resp.status} ${detail}`);
    }

    const pngBlob = await resp.blob();
    const infoStr = resp.headers.get('X-Render-Info');
    const info = infoStr ? JSON.parse(infoStr) : { width: 0, height: 0, layers_rendered: [], render_time_ms: 0 };

    return { pngBlob, info };
  }

  /** 仅地形渲染（无分析叠加） */
  async renderTerrain(dem: Forge3DDEM): Promise<Forge3DRenderResult> {
    const resp = await fetch(`${this.baseUrl}/render/terrain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dem),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!resp.ok) throw new Error(`forge3d terrain render failed: ${resp.status}`);

    const pngBlob = await resp.blob();
    const infoStr = resp.headers.get('X-Render-Info');
    const info = infoStr ? JSON.parse(infoStr) : { width: 0, height: 0, layers_rendered: [], render_time_ms: 0 };

    return { pngBlob, info };
  }

  /** 渲染并下载 PNG */
  async renderAndDownload(req: Forge3DRenderRequest, filename = 'forge3d_terrain.png'): Promise<void> {
    const { pngBlob } = await this.render(req);
    const url = URL.createObjectURL(pngBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
