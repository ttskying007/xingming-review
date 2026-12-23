/**
 * B5622 —— **风水键名/值中文名的单一真源**。
 *
 * 为什么从 `report_section_content.ts` 抽出来：这张表原来只服务**导出**，
 * 而面板的「详细数据」泛渲染（`YangResultCards`）直接 `Object.entries(details)` 印键名
 * ⇒ 屏幕上出现 `chart` / `provenanceNote` / `mingGuaProvenance` 这类英文（B5621 修的是导出侧同样的 86 个）。
 * 现在导出与面板**共用一份**；新增键只改这里，两处同时生效（`fsKeyLabel` 兜底仍是原键，
 * 由 `b5622` 锁 + `audit_export_text_leaks` 的裸键判据盯住）。
 */

/** 键名 → 中文名（覆盖阳宅各派 details / 阴宅详情 / 通用摘要） */
export const FS_KEY_LABEL: Record<string, string> = {
  /* B5622：各派自身的 details 顶层键（面板「X派」卡片标题下的那一行） */
  sanhe: '四大局', fangua: '翻卦九星', jinsuo: '砂水分布', qimen: '奇门盘',
  heluo: '河洛数理', luantou: '峦头特征', mingli: '命理分析',
  bbox: '分析范围', width: '宽', height: '高', resolution: '分辨率', effectiveResolutionM: '有效分辨率',
  metadata: '元数据', source: '来源', synthetic: '合成数据', actualResolution: '实际分辨率', validRate: '有效率',
  degraded: '已降级', degradationReason: '降级原因', warning: '提示',
  score: '评分', rawWeightedScore: '原始加权分', guaPosition: '卦位', notes: '备注',
  /* B5383：穴位对象上的朝向/坐向也要有中文名，避免 `facing：315` 直出 */
  facing: '朝向角', sitting: '坐山', sittingFacing: '坐向', facingMountainName: '朝山', sittingMountainName: '坐山',
  area: '面积', shape: '形态', openness: '开阔度', innerArea: '内明堂面积',
  curtainSpreadBasis: '明堂展开依据', fortressCoverageDeg: '要塞覆盖角度', gorgeBasis: '峡口依据',
  dragonPattern: '龙格', dragonPatternBasis: '龙格依据', starPeaks: '星峰', sevenEssentials: '七要',
  waterMouthSands: '水口砂', guanGuiQinYao: '关鬼禽曜', tuoxie: '脱卸', fortress: '要塞',
  fortressOutline: '要塞轮廓', sanShiSanLuo: '三势三落', dragonRoute: '行龙路线',
  outerArea: '外明堂面积', slopeAvg: '平均坡度', resolved: '已解析', contractVersion: '契约版本', sandCount: '砂数',
  /* B5525：阳宅各派 details 的高频键（此前 raw key 上纸） */
  gender: '性别', mingGua: '命卦', houseGua: '宅卦', birthYear: '出生年', dayMaster: '日主',
  favorable: '喜用', unfavorable: '忌', bureau: '局', method: '方法', sittingStage: '坐山长生',
  facingStage: '朝向长生', yearStar: '年星', yearStarName: '年星名', sittingDirection: '坐向',
  facingDirection: '朝向', sittingElement: '坐山五行', facingElement: '朝向五行',
  totalMatched: '匹配总数', auspiciousCount: '吉数', inauspiciousCount: '凶数', currentPeriod: '当前元运',
  sittingYinyang: '坐山阴阳', facingYinyang: '朝向阴阳', sittingGua: '坐卦', facingGua: '向卦',
  juType: '局型', juNumber: '局数', timeSource: '时间来源',
  /* B5589：阳宅导出实测仍在纸上出现的 37 个 raw key（逐条从渲染结果里抽出来的，不是猜的） */
  houseType: '宅型', ownerType: '命主类型', isMatch: '是否匹配', mingGuaName: '命卦名', assumedBirthYear: '出生年（推定）',
  assumedGender: '性别（推定）', birthMonth: '出生月', floor: '楼层', period: '元运',
  isReplacement: '是否替卦', wangShanWangXiang: '旺山旺向', shangShanXiaShui: '上山下水',
  shuangXingDaoZuo: '双星到坐', shuangXingDaoXiang: '双星到向', hasChengMen: '有城门',
  shuangXingHuiXiang: '双星会向', shuangXingHuiZuo: '双星会坐', element: '五行', luck: '吉凶',
  xiantianGua: '先天卦', houtianGua: '后天卦', relation: '关系', pure: '纯净格', detail: '明细',
  name: '名称', upper: '上卦', lower: '下卦', yun: '运', gua: '卦', wuxing: '五行',
  provenance: '取值来源', door: '门位', master: '主位', stove: '灶位', status: '状态',
  type: '类型', description: '说明', note: '备注', auspicious: '吉',
  /* B5596：导出改为全量后，原先被截断在尾部、从未上纸的 16 个键 */
  age: '年龄', direction: '方位', ganzhi: '干支', guaName: '卦名', hetuNumber: '河图数',
  isFacing: '是否向首', isSitting: '是否坐山', luoshuNumber: '洛书数', needs: '需求',
  palace: '宫位', position: '位置', shaAdvice: '煞位提示', star: '星', starName: '星名',
  startYear: '起始年', waterAdvice: '水法提示',
  /* B5595b：报告里带出的引擎内部映射表（不是结论，但不能以英文键出现） */
  CLASH_MAP: '冲合映射（内部表）', GAN_MAP: '天干映射（内部表）', GAN_CLASH_MAP: '天干冲合（内部表）',
  /**
   * B5621 —— **阳宅各派 details 的 86 个键**（实测导出正文里裸出英文键名）。
   *
   * 为什么 B5589 没抓到：那批的判据只看 `key=value` 形态，而这里走的是
   * `summarizeUnknown` 的**表格行**（`<td>chart</td><td>嵌套 9 项…</td>`），
   * 键名单独成格、没有等号。判据已补 `findBareKeyCells`（按**单元格整格等于键名**比对）。
   */
  agreement: '合参', buildingShape: '建筑形体', chart: '宅盘', chengMen: '城门诀', combos: '组合',
  consistentBand: '一致区间', criticalPositions: '关键方位', directionAnalysis: '方位分析', directionMatch: '方位对应',
  doorMasterGroup: '门主组', dragon: '龙', elementRelation: '五行关系',
  facingAnimalJixiong: '向首生肖吉凶', facingHex: '向首卦', facingIndex: '向首序位', facingLuoshu: '向首洛书数',
  facingPalace: '向首宫', facingResult: '向法判定', facingStar: '向星', facingWuxing: '向首五行',
  facingXiantian: '向首先天数', facingYuan: '向首三元', fenjin: '分金', floorWuxing: '楼层五行',
  fourSymbolDirections: '四象方位', fourSymbolScores: '四象评分', fourSymbols: '四象',
  guaQiStatus: '卦气状态', guaResolved: '卦名已解析', inputDefaults: '输入缺省', isJian: '兼向',
  isStrong: '身强', jishen: '忌神', lingZheng: '零正神', majorLucks: '大运', matchedCount: '命中数',
  matchedPatterns: '命中格局', mingGuaProvenance: '命卦来源', mingliProvenance: '命理来源',
  moveInYear: '入住年', moveInYearProvenance: '入住年来源', naJia: '纳甲', ninePalaces: '九宫',
  opposite: '对冲', overallHarmony: '整体和谐度', ownerWuxing: '命主五行', palaceDetails: '宫位明细',
  palaceStars: '宫位星曜', palaces: '宫位', patterns: '格局', provenanceNote: '推定说明', sameYuan: '同元',
  sanBanGua: '三般卦', sand: '砂', sandWater24: '二十四山砂水', sanyaoProvenance: '三要来源',
  sittingAnimalJixiong: '坐山生肖吉凶', sittingFacingRelation: '坐向关系', sittingHex: '坐山卦',
  sittingIndex: '坐山序位', sittingLuoshu: '坐山洛书数', sittingPalace: '坐山宫', sittingStar: '山星',
  sittingWuxing: '坐山五行', sittingXiantian: '坐山先天数', sittingYuan: '坐山三元', startGua: '起卦',
  tiyongRelation: '体用关系', twelveStages: '十二长生', twelveStages24: '二十四山长生',
  unresolvedFacing: '向首未解析', unresolvedSitting: '坐山未解析', usedBaziEngine: '采用八字引擎',
  water: '水', xiantian: '先天', xishen: '喜神', xuankong: '玄空', xuankongFeatures: '玄空特征',
  xue: '穴', yearRelation: '流年关系', yearWuxing: '流年五行', yiGuaChunQing: '一卦纯清',
  youxing: '游星', yuan: '元运', yuanResolved: '三元已解析',
};


/** 值 → 中文（仅通用摘要；键与值要分别映射，例如 `houseType: east4` 与 `ownerType: east4` 同值不同义） */
export const FS_VALUE_LABEL: Record<string, Record<string, string>> = {
  gender: { male: '男', female: '女' },
  method: { 'parallel-average': '两派均值', 'priority': '优先级', 'single': '单派' },
  /* B5589：八宅"东四/西四"是**值**不是键；宅型与命主类型同值不同义，分开映射 */
  houseType: { east4: '东四宅', west4: '西四宅' },
  ownerType: { east4: '东四命', west4: '西四命' },
  provenance: { 'assumed-facing': '推定·朝向', 'assumed-sitting': '推定·坐山', 'assumed-ke': '推定·刻' },
  door: { 'assumed-facing': '推定·朝向' },
  master: { 'assumed-sitting': '推定·坐山' },
  stove: { 'assumed-ke': '推定·刻' },
};

/** 键名的唯一出口（导出 + 面板共用）；未登记时回退原键 —— 由锁与闸门盯住"不许裸出英文" */
export function fsKeyLabel(key: string): string {
  return FS_KEY_LABEL[key] ?? key;
}
