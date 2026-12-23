/**
 * R7-1 历史名墓预置数据（item6 阴宅寻龙校验基线）
 *
 * ≥20 个中国历史名墓，含经纬度坐标、朝代、坐向（若有史料记载）。
 * 坐标取权威来源（维基百科/国保单位/考古调查报告），精度到 4 位小数（~10m）。
 *
 * 用途：
 *  1. 阴宅面板"历史名墓"下拉 → 设 selectedPoint + 飞到坐标 + 触发寻龙
 *  2. 系统识别结果（龙/砂/水/穴）与史料对照 → 准确性回归样例
 *  3. 阴宅分析结果缓存 key 基准
 */

export interface TombPreset {
  /** 唯一 id（英文下划线，用于缓存 key 与 UI 选项 value） */
  id: string;
  /** 陵墓名称 */
  name: string;
  /** 朝代 */
  dynasty: string;
  /** 墓主 */
  occupant: string;
  /** 坐标 [lat, lng] */
  coord: [number, number];
  /** 坐向（度，正北0°顺时针）若史料有记载
   *  B1225 口径：坐山方位角＝陵寝建筑轴线指向靠山方向的地理方位角（真北）。
   *  数据源分级标注见 sittingFacingSource；无可信记载不设此字段（诚实留空）
   *  B1226 v2 口径说明：Magli 原文（arXiv:1804.00264 Table 1）azimuth 为**无向轴线**
   *  （朝山口径，唐陵 "looking along the path in the direction of the mountain"）——
   *  引擎对拍/校验须取共线最小差 min(d(f,t), d(f,t+180))，不得当有向向方单侧比。 */
  sittingFacing?: number;
  /** 坐向数据来源分级（B1225）：「卫星判读实测（学术）」= Magli 2018/2019 论文
   *  Google Earth 卫星影像 AutoCAD 量测（含现场精密罗盘抽检校正）；
   *  「史料明确记载」「考古实测」「推断」为预留等级。无来源不得填坐向 */
  sittingFacingSource?: string;
  /** 简介 */
  description: string;
  /** 史料关键词（用于系统识别结果对照） */
  historicalTags: string[];
}

export const TOMB_PRESETS: TombPreset[] = [
  // ── 秦 ──
  {
    id: 'qinshihuang',
    name: '秦始皇陵',
    dynasty: '秦',
    occupant: '秦始皇嬴政',
    coord: [34.3817, 109.2785],
    sittingFacing: 182,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Royal mausoleums of the western Han and of the Song Chinese dynasties》（arXiv:1612.05985 Table 1）——封土纵向边方位角 182°（无向轴线，对拍取共线最小差）',
    description: '位于陕西省西安市临潼区骊山北麓，中国历史上规模最大的帝王陵墓。封土堆高约76米，陵园面积约56平方公里。',
    historicalTags: ['龙脉绵延', '骊山来龙', '渭水环绕', '封土为穴'],
  },
  // ── 汉 ──
  {
    id: 'hanmaoling',
    name: '汉茂陵',
    dynasty: '西汉',
    occupant: '汉武帝刘彻',
    coord: [34.3381, 108.5681],
    sittingFacing: 172,
    sittingFacingSource: '卫星判读实测（学术）：Magli（arXiv:1612.05985 Table 1）——封土纵向边方位角 172°（无向轴线）；坐标与 OSM「汉武帝茂陵」封土标注（34.3379,108.5693）互证',
    description: '位于陕西省咸阳市兴平市，西汉帝陵中规模最大的一座。陵园东西长约4公里，封土高46.5米。',
    historicalTags: ['渭北高原', '龙势雄壮', '陪葬墓群', '霍去病墓'],
  },
  {
    id: 'hanyangling',
    name: '汉阳陵',
    dynasty: '西汉',
    occupant: '汉景帝刘启',
    coord: [34.4419, 108.9356],
    sittingFacing: 179,
    sittingFacingSource: '卫星判读实测（学术）：Magli（arXiv:1612.05985 Table 1）——封土纵向边方位角 179°（无向轴线）；OSM「汉景帝阳陵」封土标注（34.4433,108.9423）互证',
    description: '位于陕西省咸阳市渭城区，西汉十一陵之一。考古发掘出土大量陶俑，是中国首个地下遗址博物馆。',
    historicalTags: ['渭河北岸', '平坦地势', '从葬坑', '帝陵规制'],
  },
  {
    id: 'hanchanglin',
    name: '汉长陵',
    dynasty: '西汉',
    occupant: '汉高祖刘邦',
    coord: [34.4348, 108.8766],
    sittingFacing: 167,
    sittingFacingSource: '卫星判读实测（学术）：Magli（arXiv:1612.05985 Table 1）——封土纵向边方位角 167°（无向轴线）；坐标改用 OSM「汉高祖长陵」封土标注（34.4348,108.8766，精度高于原 4 位粗略值）',
    description: '位于陕西省咸阳市渭城区，西汉开国皇帝陵墓。与吕后合葬，封土高约32米。',
    historicalTags: ['渭北台地', '帝后合葬', '开国气象'],
  },
  // B1238 新增：西汉平原封土型（Magli arXiv:1612.05985 Table 1 轴线真值；平原型弱区样本）
  {
    id: 'hananling',
    name: '汉安陵',
    dynasty: '西汉',
    occupant: '汉惠帝刘盈',
    coord: [34.4230, 108.8415],
    sittingFacing: 166,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Royal mausoleums of the western Han and of the Song Chinese dynasties》（arXiv:1612.05985 Table 1）——封土纵向边方位角 166°（无向轴线，对拍取共线最小差）；坐标维基 geohack（34.42295,108.84147）与 OSM「汉惠帝安陵」双源互证',
    description: '位于陕西省咸阳市渭城区，汉惠帝刘盈陵墓，与吕后合葬，规制同长陵。平原覆斗形封土。',
    historicalTags: ['渭北台地', '平原封土', '帝后合葬'],
  },
  {
    id: 'hanpingling',
    name: '汉平陵',
    dynasty: '西汉',
    occupant: '汉昭帝刘弗陵',
    coord: [34.3618, 108.6404],
    sittingFacing: 171,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Royal mausoleums of the western Han and of the Song Chinese dynasties》（arXiv:1612.05985 Table 1）——封土纵向边方位角 171°（无向轴线，对拍取共线最小差）；坐标OSM tomb 标注（34.36182,108.64036）与 en-wiki「Chinese pyramids」geohack（34.3618,108.6401）双源互证（<300m）',
    description: '位于陕西省咸阳市秦都区，汉昭帝陵墓，上官皇后合葬。平原覆斗形封土。',
    historicalTags: ['渭北台地', '平原封土', '上官皇后合葬'],
  },
  {
    id: 'handuling',
    name: '汉杜陵',
    dynasty: '西汉',
    occupant: '汉宣帝刘询',
    coord: [34.1810, 109.0227],
    sittingFacing: 180,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Royal mausoleums of the western Han and of the Song Chinese dynasties》（arXiv:1612.05985 Table 1）——封土纵向边方位角 180°（无向轴线，对拍取共线最小差）；坐标OSM archaeological_site 标注（34.18105,109.02268）与 en-wiki「Chinese pyramids」geohack（34.1811,109.0223）双源互证（<300m）',
    description: '位于陕西省西安市雁塔区少陵塬，汉宣帝陵墓。覆斗形封土，王皇后陵在其东南。',
    historicalTags: ['少陵塬', '平原封土', '宣帝中兴'],
  },
  {
    id: 'hanweiling',
    name: '汉渭陵',
    dynasty: '西汉',
    occupant: '汉元帝刘奭',
    coord: [34.3903, 108.7391],
    sittingFacing: 179,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Royal mausoleums of the western Han and of the Song Chinese dynasties》（arXiv:1612.05985 Table 1）——封土纵向边方位角 179°（无向轴线，对拍取共线最小差）；坐标 en-wiki「Chinese pyramids」geohack 单源（34.3903,108.7391），九陵经度序列自洽交叉验证，双源待补',
    description: '位于陕西省咸阳市渭城区周陵街道新庄村，汉元帝陵墓，王皇后陵在其西北。平原覆斗形封土（170x170米）。',
    historicalTags: ['渭北台地', '平原封土', '王皇后合葬'],
  },
  {
    id: 'hanyanling',
    name: '汉延陵',
    dynasty: '西汉',
    occupant: '汉成帝刘骜',
    coord: [34.3749, 108.6980],
    sittingFacing: 170,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Royal mausoleums of the western Han and of the Song Chinese dynasties》（arXiv:1612.05985 Table 1）——封土纵向边方位角 170°（无向轴线，对拍取共线最小差）；坐标 en-wiki「Chinese pyramids」geohack 单源（34.3749,108.6980），九陵经度序列自洽交叉验证，双源待补',
    description: '位于陕西省咸阳市周陵镇，汉成帝陵墓，许皇后（废）陵、班婕妤陵在其东西。平原覆斗形封土（160x160米）。',
    historicalTags: ['渭北台地', '平原封土', '赵飞燕疑陵'],
  },
  {
    id: 'hanyiling',
    name: '汉义陵',
    dynasty: '西汉',
    occupant: '汉哀帝刘欣',
    coord: [34.4009, 108.7646],
    sittingFacing: 180,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Royal mausoleums of the western Han and of the Song Chinese dynasties》（arXiv:1612.05985 Table 1）——封土纵向边方位角 180°（无向轴线，对拍取共线最小差）；坐标 en-wiki「Chinese pyramids」geohack 单源（34.4009,108.7646），九陵经度序列自洽交叉验证，双源待补',
    description: '位于陕西省咸阳市渭城区，汉哀帝陵墓，傅皇后陵在其东北。平原覆斗形封土（160x160米）。',
    historicalTags: ['渭北台地', '平原封土', '傅皇后合葬'],
  },
  {
    id: 'hankangling',
    name: '汉康陵',
    dynasty: '西汉',
    occupant: '汉平帝刘衎',
    coord: [34.3978, 108.7124],
    sittingFacing: 180,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Royal mausoleums of the western Han and of the Song Chinese dynasties》（arXiv:1612.05985 Table 1）——封土纵向边方位角 180°（无向轴线，对拍取共线最小差）；坐标 en-wiki「Chinese pyramids」geohack 单源（34.3978,108.7124），九陵经度序列自洽交叉验证，双源待补',
    description: '位于陕西省咸阳市渭城区，汉平帝陵墓，王皇后陵在其西侧。平原覆斗形封土（225x225米，西汉诸陵中最大）。',
    historicalTags: ['渭北台地', '平原封土', '王皇后合葬'],
  },
  // ── 唐 ──
  {
    id: 'tangqianling',
    name: '唐乾陵',
    dynasty: '唐',
    occupant: '唐高宗李治与武则天合葬',
    coord: [34.5764, 108.2222],
    sittingFacing: 354,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角',
    description: '位于陕西省咸阳市乾县梁山，唐十八陵中唯一未被盗掘的帝陵。以山为陵，气势磅礴。',
    historicalTags: ['以山为陵', '梁山主峰', '天然龙穴', '双帝合葬', '六十一蕃臣像'],
  },
  {
    id: 'tangzhaoling',
    name: '唐昭陵',
    dynasty: '唐',
    occupant: '唐太宗李世民',
    coord: [34.5906, 108.4572],
    sittingFacing: 190,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角；特殊：神道自北向南近山（190°），唐陵孤例，地形所迫',
    description: '位于陕西省咸阳市礼泉县九嵕山，唐太宗陵墓。开创了"以山为陵"的先河，陪葬墓多达180余座。',
    historicalTags: ['九嵕山', '以山为陵', '昭陵六骏', '龙脉正结'],
  },
  // ── 宋 ──
  {
    id: 'songling',
    name: '宋陵（巩义皇陵群）',
    dynasty: '北宋',
    occupant: '北宋七帝（太祖至哲宗）',
    coord: [34.7556, 113.0139],
    description: '位于河南省巩义市，北宋帝王陵墓群。七帝八陵分布于青龙山北麓，依山面水。',
    historicalTags: ['青龙山', '帝陵群', '南面嵩山', '洛水环绕'],
  },
  // B1238 新增：北宋七陵单陵条目（Magli arXiv:1612.05985 Table 2 神道轴线真值；
  // 坐标维基 geohack + OSM tomb 双源互证；平原/阶地型弱区样本）
  {
    id: 'songyongchang',
    name: '宋永昌陵',
    dynasty: '北宋',
    occupant: '宋太祖赵匡胤',
    coord: [34.6654, 112.9546],
    sittingFacing: 183,
    sittingFacingSource: '卫星判读实测（学术）：Magli（arXiv:1612.05985 Table 2）——神道轴线方位角 183°（无向轴线，对拍取共线最小差）；坐标维基 geohack（34.66542,112.95455）与 OSM tomb 标注（34.66544,112.95456）双源互证',
    description: '位于河南省巩义市西村镇，宋太祖赵匡胤陵墓。平原神道型帝陵，石像生神道笔直向南。',
    historicalTags: ['巩义皇陵', '神道石像生', '平原封土'],
  },
  {
    id: 'songyongxi',
    name: '宋永熙陵',
    dynasty: '北宋',
    occupant: '宋太宗赵光义',
    coord: [34.6717, 112.9445],
    sittingFacing: 185,
    sittingFacingSource: '卫星判读实测（学术）：Magli（arXiv:1612.05985 Table 2）——神道轴线方位角 185°（无向轴线，对拍取共线最小差）；坐标维基 geohack（34.67167,112.94454）与 OSM tomb 标注（34.67406,112.94481）双源互证',
    description: '位于河南省巩义市，宋太宗赵光义陵墓。七陵中神道方位最偏西（185°）。',
    historicalTags: ['巩义皇陵', '神道石像生', '平原封土'],
  },
  {
    id: 'songyongding',
    name: '宋永定陵',
    dynasty: '北宋',
    occupant: '宋真宗赵恒',
    coord: [34.7018, 112.9744],
    sittingFacing: 184,
    sittingFacingSource: '卫星判读实测（学术）：Magli（arXiv:1612.05985 Table 2）——神道轴线方位角 184°（无向轴线，对拍取共线最小差）；坐标维基 geohack（34.70176,112.97437）与 OSM tomb 标注（34.70490,112.97460）双源互证',
    description: '位于河南省巩义市芝田镇，宋真宗陵墓（附刘娥皇后陵，其神道方位约 185°）。',
    historicalTags: ['巩义皇陵', '神道石像生', '平原封土'],
  },
  {
    id: 'songyongzhao',
    name: '宋永昭陵',
    dynasty: '北宋',
    occupant: '宋仁宗赵祯',
    coord: [34.7421, 112.9799],
    sittingFacing: 184,
    sittingFacingSource: '卫星判读实测（学术）：Magli（arXiv:1612.05985 Table 2）——神道轴线方位角 184°（无向轴线，对拍取共线最小差）；坐标维基 geohack（34.74213,112.97989）与 OSM tomb 标注（34.74448,112.98006）双源互证',
    description: '位于河南省巩义市区，宋仁宗赵祯陵墓，神道石像生格局保存完整。',
    historicalTags: ['巩义皇陵', '神道石像生', '平原封土'],
  },
  {
    id: 'songyonghou',
    name: '宋永厚陵',
    dynasty: '北宋',
    occupant: '宋英宗赵曙',
    coord: [34.7455, 112.9727],
    sittingFacing: 184,
    sittingFacingSource: '卫星判读实测（学术）：Magli（arXiv:1612.05985 Table 2）——神道轴线方位角 184°（无向轴线，对拍取共线最小差）；坐标维基 geohack（34.74545,112.97261）与 OSM tomb 标注（34.74650,112.97270）双源互证',
    description: '位于河南省巩义市，宋英宗赵曙陵墓，与永昭陵相邻。',
    historicalTags: ['巩义皇陵', '神道石像生', '平原封土'],
  },
  {
    id: 'songyongyu',
    name: '宋永裕陵',
    dynasty: '北宋',
    occupant: '宋神宗赵顼',
    coord: [34.6494, 112.9160],
    sittingFacing: 183,
    sittingFacingSource: '卫星判读实测（学术）：Magli（arXiv:1612.05985 Table 2）——神道轴线方位角 183°（无向轴线，对拍取共线最小差）；坐标维基 geohack（34.64939,112.91600）与 OSM tomb 标注（34.65174,112.91600）双源互证',
    description: '位于河南省巩义市，宋神宗赵顼陵墓。神道末端弯曲至 178°。',
    historicalTags: ['巩义皇陵', '神道石像生', '平原封土'],
  },
  {
    id: 'songyongtai',
    name: '宋永泰陵',
    dynasty: '北宋',
    occupant: '宋哲宗赵煦',
    coord: [34.6516, 112.9079],
    sittingFacing: 180,
    sittingFacingSource: '卫星判读实测（学术）：Magli（arXiv:1612.05985 Table 2）——神道轴线方位角 180°（无向轴线，对拍取共线最小差）；坐标维基 geohack（34.65156,112.90790）与 OSM tomb 标注（34.65403,112.90786）双源互证',
    description: '位于河南省巩义市，宋哲宗赵煦陵墓，北宋八陵中最后建成的一座。',
    historicalTags: ['巩义皇陵', '神道石像生', '平原封土'],
  },
  // ── 明 ──
  {
    id: 'mingxiaoling',
    name: '明孝陵',
    dynasty: '明',
    occupant: '明太祖朱元璋与马皇后',
    coord: [32.0589, 118.8478],
    sittingFacing: 0,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角',
    description: '位于江苏省南京市玄武区紫金山南麓，明朝开国皇帝陵墓。世界文化遗产，神道石刻闻名。',
    historicalTags: ['紫金山', '龙盘虎踞', '神道石刻', '宝顶封土', '明陵之祖'],
  },
  {
    id: 'mingchanglin',
    name: '明长陵',
    dynasty: '明',
    occupant: '明成祖朱棣',
    coord: [40.3000, 116.2467],
    sittingFacing: 6,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角',
    description: '位于北京市昌平区天寿山南麓，明十三陵之首陵。建筑规模宏大，祾恩殿为金丝楠木大殿。',
    historicalTags: ['天寿山', '十三陵首陵', '龙脉正穴', '祾恩殿'],
  },
  {
    id: 'mingdingling',
    name: '明定陵',
    dynasty: '明',
    occupant: '明神宗万历帝',
    coord: [40.2951194, 116.2162583],
    sittingFacing: 299,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角；坐标 B1234 更新为 Wikipedia/geohack 精确值',
    description: '位于北京市昌平区明十三陵区域内，唯一经考古发掘的明代帝陵。地宫已对外开放。',
    historicalTags: ['十三陵', '地宫发掘', '万历帝', '金井穴位'],
  },
  // ── B1234 明十三陵补全（Magli Table 2 azimuth + Wikipedia/geohack 坐标）──
  {
    id: 'mingxianling',
    name: '明献陵',
    dynasty: '明',
    occupant: '明仁宗洪熙帝',
    coord: [40.3050333, 116.2376694],
    sittingFacing: 16,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack',
    description: '位于北京市昌平区天寿山下，明十三陵第二陵，仁宗陵。前殿后寝，玉案山近案。',
    historicalTags: ['十三陵', '洪熙帝', '谳黄山'],
  },
  {
    id: 'mingjingling',
    name: '明景陵',
    dynasty: '明',
    occupant: '明宣宗宣德帝',
    coord: [40.2983722, 116.2523667],
    sittingFacing: 51,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack',
    description: '位于北京市昌平区，明十三陵之一，宣宗陵。东北向轴线，明代帝陵中偏角最大者之一。',
    historicalTags: ['十三陵', '宣德帝', '东北向'],
  },
  {
    id: 'mingyuling',
    name: '明裕陵',
    dynasty: '明',
    occupant: '明英宗正统帝',
    coord: [40.3137028, 116.2321000],
    sittingFacing: 17,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack',
    description: '位于北京市昌平区，明十三陵之一，英宗陵（两次在位，夺门之变后复位）。',
    historicalTags: ['十三陵', '正统帝', '天顺帝'],
  },
  {
    id: 'mingmaoling',
    name: '明茂陵',
    dynasty: '明',
    occupant: '明宪宗成化帝',
    coord: [40.3143333, 116.2267139],
    sittingFacing: 11,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack',
    description: '位于北京市昌平区，明十三陵之一，宪宗陵。',
    historicalTags: ['十三陵', '成化帝'],
  },
  {
    id: 'mingtailing',
    name: '明泰陵',
    dynasty: '明',
    occupant: '明孝宗弘治帝',
    coord: [40.3231472, 116.2166389],
    sittingFacing: 346,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack。注意与清西陵泰陵区分',
    description: '位于北京市昌平区笔架山东南，明十三陵之一，孝宗陵（弘治中兴之主）。',
    historicalTags: ['十三陵', '弘治帝', '笔架山'],
  },
  {
    id: 'mingkangling',
    name: '明康陵',
    dynasty: '明',
    occupant: '明武宗正德帝',
    coord: [40.3194528, 116.2037222],
    sittingFacing: 292,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack',
    description: '位于北京市昌平区莲花山下，明十三陵之一，武宗陵。西向轴线，十三陵中唯一大偏西者。',
    historicalTags: ['十三陵', '正德帝', '莲花山', '西向'],
  },
  {
    id: 'mingyongling',
    name: '明永陵',
    dynasty: '明',
    occupant: '明世宗嘉靖帝',
    coord: [40.2883583, 116.2516806],
    sittingFacing: 50,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack',
    description: '位于北京市昌平区阳翠岭南麓，明十三陵之一，世宗陵。规模仅次于长陵，享殿楠木柱。',
    historicalTags: ['十三陵', '嘉靖帝', '阳翠岭'],
  },
  {
    id: 'mingzhaoling',
    name: '明昭陵',
    dynasty: '明',
    occupant: '明穆宗隆庆帝',
    coord: [40.2913222, 116.2107083],
    sittingFacing: 320,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack',
    description: '位于北京市昌平区大峪山东麓，明十三陵之一，穆宗陵。西北向轴线。',
    historicalTags: ['十三陵', '隆庆帝', '大峪山', '西北向'],
  },
  {
    id: 'mingqingling',
    name: '明庆陵',
    dynasty: '明',
    occupant: '明光宗泰昌帝',
    coord: [40.3081750, 116.2337000],
    sittingFacing: 14,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack',
    description: '位于北京市昌平区黄山寺二岭，明十三陵之一，光宗陵（在位一月而崩）。',
    historicalTags: ['十三陵', '泰昌帝', '黄山寺'],
  },
  {
    id: 'mingdeling',
    name: '明德陵',
    dynasty: '明',
    occupant: '明天启帝',
    coord: [40.2875028, 116.2599750],
    sittingFacing: 84,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack',
    description: '位于北京市昌平区潭峪岭东麓，明十三陵最后一座帝陵（思陵除外），熹宗陵。东向轴线，十三陵独例。',
    historicalTags: ['十三陵', '天启帝', '潭峪岭', '东向'],
  },
  {
    id: 'mingsiling',
    name: '明思陵',
    dynasty: '明',
    occupant: '明思宗崇祯帝',
    coord: [40.2690806, 116.1924000],
    sittingFacing: 358,
    sittingFacingSource: '卫星判读实测（学术）：Magli Table 2（同上口径），轴线指向靠山方位角；坐标 Wikipedia/geohack',
    description: '位于北京市昌平区鹿马山南麓，明思宗崇祯帝自缢后由清廷以妃墓规制改建，十三陵中最简陋者。近平正北轴线（平原起冢孤例）。',
    historicalTags: ['十三陵', '崇祯帝', '鹿马山', '平原孤例'],
  },
  // ── 清 ──
  {
    id: 'qingxiaoling',
    name: '清东陵·孝陵',
    dynasty: '清',
    occupant: '清世祖顺治帝',
    coord: [40.1833, 117.6500],
    sittingFacing: 334,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角',
    description: '位于河北省遵化市马兰峪，清东陵首陵。背依昌瑞山，面临金星山，天然龙穴。',
    historicalTags: ['昌瑞山', '马兰峪', '天然龙穴', '清陵之祖', '风水宝地'],
  },
  {
    id: 'qingtaoling',
    name: '清西陵·泰陵',
    dynasty: '清',
    occupant: '清世宗雍正帝',
    coord: [39.3717, 115.3642],
    sittingFacing: 347,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角',
    description: '位于河北省易县永宁山下，清西陵首陵。雍正帝因东陵"地脉不佳"另辟西陵。',
    historicalTags: ['永宁山', '另辟陵区', '帝陵风水', '龙脉转换'],
  },
  {
    id: 'qingzhaoling_shenyang',
    name: '清昭陵（沈阳北陵）',
    dynasty: '清',
    occupant: '清太宗皇太极',
    coord: [41.8517, 123.4333],
    sittingFacing: 357,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角',
    description: '位于辽宁省沈阳市皇姑区，关外三陵中最大的一座。后金/清初帝王陵墓。',
    historicalTags: ['关外三陵', '盛京龙脉', '满族陵制', '隆恩殿'],
  },
  {
    id: 'qingfuling',
    name: '清福陵（沈阳东陵）',
    dynasty: '清',
    occupant: '清太祖努尔哈赤',
    coord: [41.8333, 123.5333],
    sittingFacing: 344,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角',
    description: '位于辽宁省沈阳市浑南区，清太祖努尔哈赤陵墓。依山势而建，一百单八磴闻名。',
    historicalTags: ['关外首陵', '依山建陵', '一百单八磴', '龙兴之地'],
  },
  // ── 上古 / 传说 ──
  {
    id: 'huangdiling',
    name: '黄帝陵',
    dynasty: '上古',
    occupant: '黄帝轩辕氏',
    coord: [35.5978, 109.2561],
    description: '位于陕西省延安市黄陵县桥山，中华民族始祖轩辕黄帝的陵墓。历代祭祀之地。',
    historicalTags: ['桥山', '龙脉始祖', '沮水环绕', '中华祖陵', '古柏参天'],
  },
  {
    id: 'qiaoling',
    name: '桥陵',
    dynasty: '唐',
    occupant: '唐睿宗李旦',
    coord: [35.0369, 109.4139],
    sittingFacing: 356,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角；另与 Qiming & Koch 2002 高精度测绘交叉验证',
    description: '位于陕西省渭南市蒲城县丰山，唐代帝陵中以山为陵的典型代表。',
    historicalTags: ['丰山', '以山为陵', '盛唐石刻', '风水上佳'],
  },
  // ── 特殊名墓 ──
  {
    id: 'chengjisihan',
    name: '成吉思汗陵',
    dynasty: '元',
    occupant: '成吉思汗铁木真',
    coord: [39.3636, 109.8425],
    description: '位于内蒙古鄂尔多斯市伊金霍洛旗，蒙古族祭祀成吉思汗的圣地。现为纪念性陵园。',
    historicalTags: ['蒙古陵制', '草原龙脉', '伊金霍洛', '衣冠冢'],
  },
  {
    id: 'guanlin',
    name: '关林',
    dynasty: '三国·明建',
    occupant: '关羽（首级葬处）',
    coord: [34.6183, 112.4583],
    description: '位于河南省洛阳市洛龙区，埋葬关羽首级之处。历代加封扩建，是中国唯一的"冢、庙、林"三祀合一古建筑群。',
    historicalTags: ['武圣陵', '洛阳龙脉', '庙陵合一', '古柏林'],
  },
  {
    id: 'xixia_wangling',
    name: '西夏王陵',
    dynasty: '西夏',
    occupant: '西夏历代帝王',
    coord: [38.4256, 105.9072],
    description: '位于宁夏银川市西郊贺兰山东麓，西夏九座帝陵和253座陪葬墓。被誉为"东方金字塔"。',
    historicalTags: ['贺兰山', '西夏陵', '东方金字塔', '荒漠龙脉'],
  },
  {
    id: 'yongling_wangjian',
    name: '永陵（王建墓）',
    dynasty: '五代·前蜀',
    occupant: '前蜀高祖王建',
    coord: [30.6736, 104.0511],
    description: '位于四川省成都市金牛区，五代十国时期前蜀开国皇帝王建墓。是中国唯一地上寝陵。',
    historicalTags: ['地上寝陵', '成都平原', '二十四伎乐', '石刻艺术'],
  },
  {
    id: 'xianling',
    name: '显陵',
    dynasty: '明',
    occupant: '明睿宗朱祐杬（嘉靖帝之父）',
    coord: [31.2056, 112.6011],
    sittingFacing: 31,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角',
    description: '位于湖北省钟祥市纯德山，明世宗嘉靖帝为其父追尊修建的帝陵。世界文化遗产。',
    historicalTags: ['纯德山', '一陵两冢', '龙脉南下', '大礼议产物'],
  },
  {
    id: 'zhuling',
    name: '明祖陵',
    dynasty: '明',
    occupant: '朱元璋祖父、曾祖、高祖',
    coord: [33.3167, 118.4500],
    sittingFacing: 2,
    sittingFacingSource: '卫星判读实测（学术）：Magli《Astronomy and Feng Shui in the project of the Tang, Ming and Qing royal mausoleums》（Google Earth 卫星影像 AutoCAD 量测，现场精密罗盘抽检校正），轴线指向靠山方位角',
    description: '位于江苏省淮安市盱眙县洪泽湖西岸，朱元璋追封三代祖先的陵墓。曾被湖水淹没数百年。',
    historicalTags: ['水下陵墓', '洪泽湖', '追封三代', '龙脉追溯'],
  },
];

/** 按朝代分组 */
export function getTombsByDynasty(): Record<string, TombPreset[]> {
  const map: Record<string, TombPreset[]> = {};
  for (const t of TOMB_PRESETS) {
    if (!map[t.dynasty]) map[t.dynasty] = [];
    map[t.dynasty].push(t);
  }
  return map;
}

/** 按 id 查找 */
export function getTombById(id: string): TombPreset | undefined {
  return TOMB_PRESETS.find(t => t.id === id);
}
