/**
 * Ambient type declarations for third-party modules without type definitions
 */

declare module 'ephemeris' {
  export function getAllPlanets(jd: number, latitude?: number, longitude?: number): unknown;
  const _default: Record<string, unknown>;
  export default _default;
}

declare module 'react-dom/client' {
  import type { ReactNode } from 'react';
  export function createRoot(container: Element | DocumentFragment): {
    render(children: ReactNode): void;
    unmount(): void;
  };
}

declare module 'react-dom' {
  import type { ReactNode } from 'react';
  export function createPortal(children: ReactNode, container: Element | DocumentFragment): ReactNode;
}

declare module 'pngjs' {
  export class PNG {
    static sync: {
      read(buffer: Buffer): { width: number; height: number; data: Buffer };
    };
  }
}

declare module 'jpeg-js' {
  export function decode(
    buffer: Buffer,
    opts?: { useTArray?: boolean; maxMemoryUsageInMB?: number },
  ): { width: number; height: number; data: Uint8Array };
}

/** 静态资源导入（vite 构建产物路径）——leaflet marker 图标本地化（f9a：发布场景 unpkg CDN 不可达） */
declare module '*.png' {
  const src: string;
  export default src;
}

/** Vite 环境变量类型（supabase_client 等使用 import.meta.env） */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly [key: string]: string | boolean | undefined;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** B3411：maplibre worker 以 Vite 的 ?worker&url 方式引入（构建器打包 worker 并返回 URL） */
declare module 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url' {
  const url: string;
  export default url;
}
