/**
 * OSM 地理要素标准化类型 — 风水选址/外煞分析共用
 *
 * 覆盖用户要求的地图矢量要素：
 * 河流水体 / 道路 / 铁道 / 村庄聚落 / 铁塔 / 风力发电塔
 *
 * 坐标约定：[lat, lng]（与 dem_client.ts 的 OSMRoad/OSMWaterBody 一致）
 */

/** 道路要素（含几何路径，供路冲/反弓几何分析） */
export interface RoadFeature {
  id: string;
  name: string;
  /** OSM highway 标签原值 */
  highway: string;
  lanes?: number;
  maxspeed?: string;
  /** 折线坐标 [lat, lng][] */
  coordinates: [number, number][];
  /** 到查询中心的最近距离（米） */
  distance: number;
  /** [south, west, north, east] */
  boundingBox: [number, number, number, number];
  /**
   * B1028：是否为**山路/步道**（OSM `track|path|footway|steps|bridleway|cycleway`）。
   * 用于渲染分级（细虚线、暖褐/橄榄色）与就近截断（乡野密度极高）。
   * 缺省 false（普通道路）。
   */
  isTrail?: boolean;
  /** B3284：OSM `bridge` 标签（桥/高架）——高架煞语义的直接证据 */
  bridge?: boolean;
  /** B3284：OSM `tunnel` 标签（隧道/下穿）——地形语义反向证据 */
  tunnel?: boolean;
  /** B3284：OSM `layer` 标签（层级；>0 为跨层/高架） */
  layer?: number;
  /** B3284：OSM `embankment` 标签（堤路/壁垒） */
  embankment?: boolean;
}

/** 水体要素 */
export interface WaterBodyFeature {
  id: string;
  name: string;
  /** river/stream/canal/lake/reservoir */
  waterType: 'river' | 'stream' | 'canal' | 'lake' | 'reservoir';
  coordinates: [number, number][];
  distance: number;
}

/** 铁路要素 */
export interface RailwayFeature {
  id: string;
  name: string;
  /** rail/light_rail/subway/tram */
  railType: string;
  coordinates: [number, number][];
  distance: number;
}

/** 建筑/聚落要素 */
export interface BuildingFeature {
  id: string;
  name: string;
  /** building 标签值或 place 值（village/hamlet/town） */
  buildingType: string;
  /** 面要素取质心，点要素取原点 [lat, lng] */
  center: [number, number];
  coordinates: [number, number][];
  distance: number;
  /** 建筑高度（米，OSM height/levels 推算，缺省 undefined） */
  height?: number;
}

/** 铁塔/风机等竖立构筑物（尖射煞源） */
export interface TowerFeature {
  id: string;
  name: string;
  /** pylon=输电铁塔 wind_generator=风力发电塔 tower=通信塔等 chimney=烟囱 water_tower=水塔 communications_tower=通信塔 */
  towerType: 'pylon' | 'wind_generator' | 'tower' | 'mast' | 'chimney' | 'water_tower' | 'communications_tower';
  position: [number, number];
  distance: number;
}

/** 桥体要素（道路桥/铁路桥，寻龙点穴优化 3.1 桥煞源） */
export interface BridgeFeature {
  id: string;
  name: string;
  /** road=公路桥 rail=铁路桥 */
  bridgeType: 'road' | 'rail';
  /** 公路等级（highway 原值；铁路桥无） */
  roadClass?: string;
  coordinates: [number, number][];
  distance: number;
}

/** 绿地要素 */
export interface GreenspaceFeature {
  id: string;
  name: string;
  greenType: string;
  coordinates: [number, number][];
  distance: number;
}

/** 统一查询结果包装 */
export interface OSMQueryResult<T> {
  features: T[];
  totalCount: number;
  source: 'overpass' | 'cache' | 'offline';
  warning?: string;
}

/** 地理要素汇总（fetchGeoSpatialData 输出） */
export interface TerrainFeatureSummary {
  center: [number, number];
  radius: number;
  roads: RoadFeature[];
  waterBodies: WaterBodyFeature[];
  railways: RailwayFeature[];
  buildings: BuildingFeature[];
  towers: TowerFeature[];
  greenspaces: GreenspaceFeature[];
  /** 桥体要素（带 bridge tag 的道路/铁路要素，同时保留在 roads/railways 中供既有消费方） */
  bridges: BridgeFeature[];
  /** overpass=OSM 权威源 domestic=国内 POI 兜底源 cache/offline=缓存/失败降级 */
  source: 'overpass' | 'domestic' | 'cache' | 'offline';
  warning?: string;
  /** 请求是否因网络/服务异常失败（区别于真无数据） */
  fetchFailed?: boolean;
}

/** 查询选项 */
export interface GeoSearchOptions {
  /** 查询半径（米），默认 1000 */
  radius?: number;
  /** 限定要素类别（缺省全查） */
  categories?: Array<'roads' | 'water' | 'railways' | 'buildings' | 'towers' | 'greenspaces' | 'pois' | 'bridges'>;
  /** 请求超时（毫秒），默认 20000 */
  timeoutMs?: number;
  /** 跳过缓存强制刷新 */
  forceRefresh?: boolean;
}
