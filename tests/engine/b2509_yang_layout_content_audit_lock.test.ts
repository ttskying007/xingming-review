/** B2509 锁：阳宅布局内容审计（B⑥ 门店/居家布局内容与 UI 方向）
 *
 * 审计范围：residential_layout_engine（81.6k 字）/ shop_layout_engine / room_luck_map
 * 三引擎产出与 FengshuiHomeLayoutPanel / FengshuiStoreLayoutPanel 消费链。
 * 结论：①接线完整（designResidentialLayout/designShopLayout/computeRoomLuckMap
 * 三出口全消费）；②八宅真表契约（B505 calculateBazhai 兑底）在案；③内容=八宅游年星
 * +五黄警告+紫白+缺角检测+常识级 adviceMap（八宅明镜/阳宅十书通则级 paraphrase，
 * 非逐字古籍——诚实登记）；④门店引擎与住宅同源 PassageEvidence 出口。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const norm = (p: string) => readFileSync(p, 'utf-8').replace(/\r\n/g, '\n');

describe('B2509 阳宅布局内容审计锁', () => {
  it('锁1 三引擎导出+八宅真表契约不回退', () => {
    const resi = norm('src/engine/fengshui/yang/residential_layout_engine.ts');
    expect(resi).toContain('designResidentialLayout');
    expect(resi).toContain('calculateBazhai');
    expect(resi).toContain('BAZHAI_STAR_WEIGHT');
    expect(resi).toContain('五黄');
    const shop = norm('src/engine/fengshui/yang/shop_layout_engine.ts');
    expect(shop).toContain('designShopLayout');
    expect(shop).toContain('PassageEvidence');
    expect(norm('src/engine/fengshui/yang/room_luck_map.ts')).toContain('computeRoomLuckMap');
  });

  it('锁2 前端消费链完整（居家/门店双面板）', () => {
    const home = norm('src/components/panels/FengshuiHomeLayoutPanel.tsx');
    expect(home).toContain('designResidentialLayout');
    expect(home).toContain('detectMissingCorners');
    const store = norm('src/components/panels/FengshuiStoreLayoutPanel.tsx');
    expect(store).toContain('designShopLayout');
  });
});
