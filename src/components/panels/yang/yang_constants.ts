/**
 * 阳宅面板常量与地理编码辅助（阶段2 W4 瘦身：自 FengshuiYangPanel.tsx 原样平移）
 */

import { viteEnv } from '../../../utils/vite_env';
import type { FengshuiSchool } from '../../../engine/fengshui/types';

export async function geocodeAddress(address: string): Promise<{ lat: number; lng: number; displayName: string } | null> {
  // 发布架构：服务端为唯一出站出口，优先走服务端 geocode（高德 → nominatim fallback，客户端零直连）；
  // 客户端用户可能没有代理，浏览器侧 nominatim 直连默认关闭（VITE_GEO_DIRECT_FALLBACK=true 显式开启才允许兜底）
  const useProxy = viteEnv().VITE_TILE_PROXY_ENABLED !== 'false';
  const directFallback = viteEnv().VITE_GEO_DIRECT_FALLBACK === 'true';
  if (useProxy) {
    try {
      const resp = await fetch(`/api/geo/geocode?q=${encodeURIComponent(address)}`);
      if (resp.ok) {
        const data = await resp.json();
        if (data && typeof data.lat === 'number' && typeof data.lng === 'number') {
          return { lat: data.lat, lng: data.lng, displayName: data.displayName || address };
        }
      }
    } catch {
      // 代理网络失败：继续下方直连兑底
    }
    if (!directFallback) return null;
  }
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`,
      { headers: { 'Accept-Language': 'zh-CN' } },
    );
    const data = await response.json();
    if (Array.isArray(data) && data.length > 0) {
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon), displayName: data[0].display_name || address };
    }
    return null;
  } catch {
    return null;
  }
}

export const YANG_SCHOOLS_PRIMARY: FengshuiSchool[] = [
  'bazhai', 'xuankong', 'qimen', 'heluo', 'sanhe', 'fangua', 'jinsuo', 'luantou', 'mingli',
];
export const YANG_SCHOOLS_SECONDARY: FengshuiSchool[] = [
  'xingxiang', 'xingfa', 'dayuanyuan', 'yanggong', 'jiangxuankong',
  'zhengwuxing', 'jiuxingfeipo', 'nianshantou', 'xingxiu', 'xinsanhe',
  'xuankongdagua', 'bagua', 'yangzhai_sanyao_pai', 'sanyuansanhe',
];
export const YANG_SCHOOLS: FengshuiSchool[] = [...YANG_SCHOOLS_PRIMARY, ...YANG_SCHOOLS_SECONDARY];

export const SCHOOL_DESC: Record<string, string> = {
  bazhai: '东西四宅吉凶', xuankong: '飞星九宫运盘', qimen: '奇门遁甲方位',
  heluo: '河图洛书数理', sanhe: '四大局水法', fangua: '翻卦九星',
  jinsuo: '金锁玉关砂水', luantou: '形势龙砂水穴', mingli: '宅主命卦配合',
  xingxiang: '星象方位吉凶', xingfa: '形法方位断验', dayuanyuan: '大三元水法',
  yanggong: '杨公古法风水', jiangxuankong: '蒋大鸿玄空秘', zhengwuxing: '正五行生克',
  jiuxingfeipo: '九星飞泊断法', nianshantou: '廿四山头吉凶', xingxiu: '二十八星宿',
  xinsanhe: '新三合派理气', xuankongdagua: '玄空大卦六十四卦', bagua: '八卦方位理气',
  yangzhai_sanyao_pai: '阳宅三要门主灶',
  sanyuansanhe: '三元玄空+三合综合断',
};

export const EVENT_TYPES = ['结婚', '生育', '晋升', '置业', '健康', '灾祸'];
