/**
 * KML/KMZ 地理数据导出引擎 v2.0
 * 
 * 功能:
 * 1. KML 标准格式生成 (Google Earth)
 * 2. KMZ 压缩打包
 * 3. 龙穴砂水向矢量标注
 * 4. 地形地貌 3D 标注
 * 
 * 架构位置：src/engine/fengshui/yang/kml_exporter.ts
 */

// 注：jszip 仅在 KMZ 压缩路径需要，在 compressKMZAsync 内动态 import（Vite 代码分割惰性加载），
// 避免顶层 import 导致主包体积膨胀；加载失败时降级返回未压缩 KML 并记录警告。

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface KMLOutputOptions {
  includeDragons: boolean;         // 包含龙脉线
  includePalaces: boolean;         // 包含宫位多边形
  includeStars: boolean;           // 包含飞星标注
  includeWaterFeatures: boolean;   // 包含水系
  includeAnnotations: boolean;     // 包含文字说明
  compressed?: boolean;            // 是否压缩为 KMZ
  styleSet: KMLStyleSet;           // 样式集配置
}

interface KMLStyleSet {
  dragons: KMLLineStyle;
  palaces: KMLPolyStyle;
  stars: KPMSIconStyle;
  water: KMLLineStyle;
  annotations: KMLLabelStyle;
}

interface KMLLineStyle {
  color: string;                   // #aabbccee (RGBA 十六进制)
  width: number;                   // 线宽像素
  dashPattern?: string;            // 虚线模式 "5 2" = 实 5 像素间隔 2
}

interface KMLPolyStyle {
  color: string;
  fill: boolean;
  outline: boolean;
}

interface KPMSIconStyle {
  iconUrl: string;                 // 图标 URL (本地或网络)
  scale: number;                   // 缩放比例
  hotSpot?: { x: number; y: number }; // 锚点坐标
}

interface KMLLabelStyle {
  color: string;
  scale: number;                   // 字体大小缩放
  fontWeight: 'normal' | 'bold';
}

export interface DragonSegment {
  id: string;
  name: string;                    // 龙脉名称
  start: { longitude: number; latitude: number; altitude: number };
  end: { longitude: number; latitude: number; altitude: number };
  starType: string;                // 九星类型 (贪狼/巨门等)
  quality: '上格' | '中格' | '下格'; // 龙脉品质
  description?: string;
}

export interface PalaceBoundary {
  id: string;
  palaceName: string;              // 宫位名称 (命宫/官禄宫等)
  vertices: Array<{
    longitude: number;
    latitude: number;
    altitude: number;
  }>;
  flyStar?: {
    number: number;                // 飞星号码 (1-9)
    element: '金' | '木' | '水' | '火' | '土';
  };
  boundaryColor?: string;          // 边界颜色 RGBA
  fillColor?: string;              // 填充颜色 RGBA
}

export interface StarMarker {
  id: string;
  name: string;                    // 星曜名称 (太阴/太阳等)
  position: { longitude: number; latitude: number; altitude: number };
  palaceId: string;                // 所属宫位 ID
  powerScore: number;              // 力量评分 0-100
  shenshas?: ShenShaMarker[];      // 同宫神煞列表
}

interface ShenShaMarker {
  name: string;                    // 神煞名称
  type: '吉' | '凶' | '中性';
  effect: string;                  // 作用描述
}

export interface WaterFeature {
  id: string;
  name: string;                    // 水系名称
  type: '河流' | '溪流' | '湖泊' | '池塘' | '水库';
  points: Array<{
    longitude: number;
    latitude: number;
    altitude: number;
  }>;
  flowDirection?: '流入' | '流出';  // 水流方向
  energyLevel?: number;            // 能量等级 1-10
}

export interface FengshuiAnnotation {
  id: string;
  text: string;                    // 标注文本
  position: { longitude: number; latitude: number; altitude: number };
  alignment: 'left' | 'center' | 'right';
  backgroundColor?: string;        // 背景色
}

// ═══════════════════════════════════════
// 主类定义
// ═══════════════════════════════════════

export class KMLExporter {
  private kmlContent: string;
  private features: Feature[] = [];
  
  constructor() {
    this.kmlContent = this.generateBaseKML();
  }
  
  /** 导出主入口 */
  export(
    dragons: DragonSegment[],
    palaces: PalaceBoundary[],
    stars: StarMarker[],
    options: KMLOutputOptions
  ): Uint8Array {
    
    this.features = [];
    
    if (options.includeDragons) {
      dragons.forEach(dragon => {
        this.addDragonLine(dragon);
      });
    }
    
    if (options.includePalaces) {
      palaces.forEach(palace => {
        this.addPalacePolygon(palace);
      });
    }
    
    if (options.includeStars) {
      stars.forEach(star => {
        this.addStarPlacemark(star);
      });
    }
    
    // 序列化 XML
    const xmlString = this.serializeKML();
    
    // 可选择压缩为 KMZ
    if (options.compressed === true) {
      return this.compressKMZ(xmlString);
    }
    
    // 返回未压缩字节
    return new TextEncoder().encode(xmlString);
  }
  
  /** 添加龙脉线段 */
  private addDragonLine(dragon: DragonSegment): void {
    const linestr = `
      <Placemark>
        <name>${this.escapeXml(dragon.name)}</name>
        <description>
          <![CDATA[
          <table border="0">
            <tr><td>龙脉:</td><td>${dragon.name}</td></tr>
            <tr><td>星体:</td><td>${dragon.starType}</td></tr>
            <tr><td>品质:</td><td>${dragon.quality}</td></tr>
            ${dragon.description ? `<tr><td>说明:</td><td>${this.escapeXml(dragon.description)}</td></tr>` : ''}
          </table>
          ]]>
        </description>
        <styleUrl>#dragon_style</styleUrl>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>
            ${dragon.end.longitude},${dragon.end.latitude},${dragon.end.altitude}
            ${dragon.start.longitude},${dragon.start.latitude},${dragon.start.altitude}
          </coordinates>
        </LineString>
      </Placemark>
    `;
    
    this.features.push({ type: 'kml', content: linestr, priority: 1 });
  }
  
  /** 添加宫位多边形 */
  private addPalacePolygon(palace: PalaceBoundary): void {
    const coords = palace.vertices
      .map(v => `${v.longitude},${v.latitude},${v.altitude}`)
      .join('\n');
    
    const polyStyle = palace.boundaryColor && palace.fillColor
      ? `<PolyStyle><color>${palace.fillColor.slice(0, 8)}</color></PolyStyle>`
      : '';
    
    const placemark = `
      <Placemark>
        <name>${this.escapeXml(palace.palaceName)}</name>
        <styleUrl>#palace_style</styleUrl>
        ${polyStyle}
        <Polygon>
          <outerBoundaryIs>
            <LinearRing>
              <coordinates>
                ${coords}
              </coordinates>
            </LinearRing>
          </outerBoundaryIs>
        </Polygon>
        ${palace.flyStar
          ? `<ExtendedData>
               <Data name="fly_star_number">
                 <value>${palace.flyStar.number}</value>
               </Data>
               <Data name="fly_star_element">
                 <value>${palace.flyStar.element}</value>
               </Data>
             </ExtendedData>`
          : ''}
      </Placemark>
    `;
    
    this.features.push({ type: 'kml', content: placemark, priority: 2 });
  }
  
  /** 添加星曜标注 */
  private addStarPlacemark(star: StarMarker): void {
    let shenshaDesc = '';
    if (star.shenshas && star.shenshas.length > 0) {
      shenshaDesc = '<br/><b>同宫神煞:</b><br/>' + 
        star.shenshas.map(ss => `${ss.type}${ss.name}: ${ss.effect}`).join('<br/>');
    }
    
    const placemark = `
      <Placemark>
        <name>${this.escapeXml(star.name)}</name>
        <description>
          <![CDATA[
          <b>星曜:</b>${star.name}<br/>
          <b>宫位:</b>${star.palaceId}<br/>
          <b>力量:</b>${star.powerScore}/100<br/>
          ${shenshaDesc}
          ]]>
        </description>
        <styleUrl>#star_style</styleUrl>
        <Point>
          <coordinates>${star.position.longitude},${star.position.latitude},${star.position.altitude}</coordinates>
        </Point>
      </Placemark>
    `;
    
    this.features.push({ type: 'kml', content: placemark, priority: 3 });
  }
  
  /** 生成基础 KML 模板 */
  private generateBaseKML(): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>风水龙穴砂水向分析图</name>
  <description>通过 AI 计算生成的传统风水地理数据</description>
  <Style id="dragon_style">
    <LineStyle>
      <color>ff0000ff</color>
      <width>3</width>
    </LineStyle>
  </Style>
  <Style id="palace_style">
    <PolyStyle>
      <color>7f0000ff</color>
      <fill>1</fill>
      <outline>1</outline>
    </PolyStyle>
  </Style>
  <Style id="star_style">
    <IconStyle>
      <color>ffff0000</color>
      <scale>1.2</scale>
      <Icon>
        <href>http://maps.google.com/mapfiles/kml/shapes/star.png</href>
      </Icon>
    </IconStyle>
  </Style>
  <Style id="label_style">
    <LabelStyle>
      <color>ffffffff</color>
      <scale>1.5</scale>
    </LabelStyle>
  </Style>
`;
  }
  
  /** 序列化 KML 内容 */
  private serializeKML(): string {
    // 按优先级排序
    const sortedFeatures = this.features.sort((a, b) => a.priority - b.priority);
    
    const featuresXML = sortedFeatures.map(f => f.content).join('\n');
    
    return this.kmlContent + featuresXML + '\n</Document>\n</kml>';
  }
  
  /** 转义 XML 特殊字符 */
  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
  
  /** 压缩为 KMZ 格式（同步接口无法等待 ZIP 压缩，降级返回未压缩 KML；需真压缩请用 compressKMZAsync） */
  private compressKMZ(kmlContent: string): Uint8Array {
    console.warn('[kml_exporter] 同步 export({compressed:true}) 无法真正压缩，已降级返回未压缩 KML；请改用 compressKMZAsync，且勿以 .kmz 后缀保存该结果');
    return new TextEncoder().encode(kmlContent);
  }
  
  /** 异步压缩为 KMZ 格式（jszip 动态 import 惰性加载，失败时降级返回未压缩 KML） */
  async compressKMZAsync(kmlContent: string): Promise<Uint8Array> {
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      zip.file('doc.kml', kmlContent);
      return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    } catch (e) {
      console.warn('[kml_exporter] jszip 加载失败，降级返回未压缩 KML（勿以 .kmz 后缀保存）:', (e as Error)?.message);
      return new TextEncoder().encode(kmlContent);
    }
  }
  
  /** 生成龙脉 Placemark */
  private generateDragonPlacemark(dragon: DragonSegment): string {
    return `
      <Placemark>
        <name>${this.escapeXml(dragon.name)}</name>
        <description><![CDATA[星体: ${dragon.starType}, 品质: ${dragon.quality}]]></description>
        <styleUrl>#custom_dragon</styleUrl>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>${dragon.start.longitude},${dragon.start.latitude},${dragon.start.altitude} ${dragon.end.longitude},${dragon.end.latitude},${dragon.end.altitude}</coordinates>
        </LineString>
      </Placemark>`;
  }
  
  /** 生成宫位 Placemark */
  private generatePalacePlacemark(palace: PalaceBoundary): string {
    const coords = palace.vertices.map(v => `${v.longitude},${v.latitude},${v.altitude}`).join('\n');
    return `
      <Placemark>
        <name>${this.escapeXml(palace.palaceName)}</name>
        <styleUrl>#custom_palace</styleUrl>
        <Polygon>
          <outerBoundaryIs><LinearRing><coordinates>${coords}</coordinates></LinearRing></outerBoundaryIs>
        </Polygon>
      </Placemark>`;
  }
  
  /** 生成星曜 Placemark */
  private generateStarPlacemark(star: StarMarker): string {
    return `
      <Placemark>
        <name>${this.escapeXml(star.name)}</name>
        <description><![CDATA[力量: ${star.powerScore}/100]]></description>
        <styleUrl>#star_style</styleUrl>
        <Point><coordinates>${star.position.longitude},${star.position.latitude},${star.position.altitude}</coordinates></Point>
      </Placemark>`;
  }
  
  /** 生成带样式的完整 KML */
  generateStyledKML(
    dragons: DragonSegment[],
    palaces: PalaceBoundary[],
    stars: StarMarker[],
    styles?: Partial<KMLStyleSet>
  ): string {
    
    const styleOverrides = this.generateStyleOverrides(styles || {});
    
    // 重新构建 KML 文档
    const base = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>风水布局定制版</name>
  ${styleOverrides}`;
    
    let content = base;
    
    dragons.forEach(dragon => {
      content += this.generateDragonPlacemark(dragon);
    });
    
    palaces.forEach(palace => {
      content += this.generatePalacePlacemark(palace);
    });
    
    stars.forEach(star => {
      content += this.generateStarPlacemark(star);
    });
    
    content += '</Document>\n</kml>';
    
    return content;
  }
  
  /** 生成自定义样式 */
  private generateStyleOverrides(styles: Partial<KMLStyleSet>): string {
    const items: string[] = [];
    
    if (styles.dragons) {
      const ls = styles.dragons;
      items.push(`
        <Style id="custom_dragon">
          <LineStyle>
            <color>${ls.color}</color>
            <width>${ls.width}</width>
            ${ls.dashPattern ? `<dash>${ls.dashPattern}</dash>` : ''}
          </LineStyle>
        </Style>`);
    }
    
    if (styles.palaces) {
      const ps = styles.palaces;
      items.push(`
        <Style id="custom_palace">
          <PolyStyle>
            <color>${ps.color}</color>
            <fill>${ps.fill ? 1 : 0}</fill>
            <outline>${ps.outline ? 1 : 0}</outline>
          </PolyStyle>
        </Style>`);
    }
    
    return items.join('\n');
  }
}

interface Feature {
  type: 'kml';
  content: string;
  priority: number;
}
