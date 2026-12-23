/**
 * floorplan_ai.ts 纯函数单元测试（不依赖 ONNX 模型）
 *
 * 覆盖:
 * 1. preprocessAI - 缩放 + 居中 padding + 值域(-1~1 归一化)
 * 2. postprocessAI - 房间/门/窗/墙的连通域提取与坐标还原
 * 3. zhangSuenThinning - 骨架化
 * 4. 碎片合并规则 - 小 Other 判定/部分重叠收缩/完全包含吸收/类型保底
 */
import { describe, it, expect } from 'vitest';
import {
  preprocessAI,
  postprocessAI,
  zhangSuenThinning,
  rot90CHW,
  AI_INPUT_SIZE,
  type PostprocessInput,
  type AIPreprocessResult,
} from '../../src/engine/fengshui/yang/floorplan_ai';

describe('preprocessAI', () => {
    it('等比缩放 + 居中 padding，值域归一化到 -1~1', () => {
    const w = 256, h = 128;
    const rgb = new Uint8Array(w * h * 3);
    // 左上角红色，其余黑色
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 3;
        rgb[i] = x < 10 && y < 10 ? 255 : 0;
        rgb[i + 1] = 0;
        rgb[i + 2] = 0;
      }
    }
    const pp = preprocessAI(rgb, w, h, 64);
    // 128x256 → scale = 64/256 = 0.25 → outW=64, outH=32, padX=0, padY=16
    expect(pp.scale).toBeCloseTo(0.25, 5);
    expect(pp.outW).toBe(64);
    expect(pp.outH).toBe(32);
    expect(pp.padX).toBe(0);
    expect(pp.padY).toBe(16);
    // padding 区域应为 1（归一化后白色）
    expect(pp.tensor[0]).toBe(1);
    // 有效图区域值域 -1~1（官方 2*(x/255)-1 归一化）
    const valid = pp.tensor.slice(16 * 64, (16 + 32) * 64);
    const max = Math.max(...valid);
    const min = Math.min(...valid);
    expect(max).toBeLessThanOrEqual(1);
    expect(min).toBeGreaterThanOrEqual(-1);
    // 红色像素缩放后仍偏红（R 通道归一化后 1.0，高于其他通道）
    expect(max).toBeGreaterThan(0.5);
  });

  it('正方形图不产生 padding', () => {
    const w = 128, h = 128;
    const rgb = new Uint8Array(w * h * 3).fill(128);
    const pp = preprocessAI(rgb, w, h, 64);
    expect(pp.padX).toBe(0);
    expect(pp.padY).toBe(0);
    expect(pp.outW).toBe(64);
    expect(pp.outH).toBe(64);
  });
});

describe('rot90CHW', () => {
  it('顺时针旋转 90° 后坐标正确', () => {
    const c = 1, h = 4, w = 4;
    const src = new Float32Array(c * h * w);
    // 点 (x=2, y=0) 顺时针 90° → (nx=h-1-y=3, ny=x=2)
    src[0 * w + 2] = 1;
    const dst = rot90CHW(src, c, h, w, 1);
    expect(dst[2 * w + 3]).toBe(1);
  });

  it('旋转 4 次回到原图', () => {
    const c = 2, h = 4, w = 4;
    const src = new Float32Array(c * h * w);
    for (let i = 0; i < src.length; i++) src[i] = i * 1.5;
    const dst = rot90CHW(rot90CHW(rot90CHW(rot90CHW(src, c, h, w, 1), c, h, w, 1), c, h, w, 1), c, h, w, 1);
    expect(Array.from(dst)).toEqual(Array.from(src));
  });

  it('负次数按模 4 处理（k=-1 等价 3 次顺时针）', () => {
    const c = 1, h = 4, w = 4;
    const src = new Float32Array(c * h * w);
    src[1 * w + 0] = 1; // 点 (x=0, y=1)
    const dst = rot90CHW(src, c, h, w, -1);
    // 3 次顺时针: (0,1) → (2,0) → (3,2) → (1,3)
    expect(dst[3 * w + 1]).toBe(1);
  });
});

describe('zhangSuenThinning', () => {
  it('水平直线细化后为单像素宽', () => {
    const w = 20, h = 20;
    const mask = new Uint8Array(w * h);
    // 第 10 行 4..15 列 3 像素粗
    for (let y = 9; y <= 11; y++) {
      for (let x = 4; x <= 15; x++) mask[y * w + x] = 1;
    }
    const skel = zhangSuenThinning(mask, w, h);
    let count = 0, minY = 99, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (skel[y * w + x]) {
          count++;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    expect(count).toBeGreaterThan(0);
    expect(maxY - minY).toBeLessThanOrEqual(1); // 单像素宽
  });
});

describe('postprocessAI', () => {
  const ORIG_W = 256, ORIG_H = 256;
  const SCALE = 2, PAD = 128;

  /** 构造假 pred: [44, size, size]，指定区域填高 logits */
  function makePred(size: number): Float32Array {
    const pred = new Float32Array(44 * size * size);
    // 简化：直接把指定 channel 的区域设为 +10（softmax 后接近 1）
    const fill = (channel: number, x0: number, y0: number, x1: number, y1: number) => {
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          pred[channel * size * size + y * size + x] = 10;
        }
      }
    };
    // 假想 256x256 原图 → 512 输入: scale=2, outW=outH=256, padX=padY=128
    const o = PAD;
    fill(21 + 4, o + 20, o + 20, o + 80, o + 80);   // rooms: LivingRoom 左上 (60px→原图30px)
    fill(21 + 3, o + 100, o + 100, o + 140, o + 140); // rooms: Kitchen 右下
    fill(21 + 2, o + 20, o + 100, o + 60, o + 102); // rooms: Wall 横线
    fill(33 + 2, o + 36, o + 16, o + 46, o + 22);   // icons: Door 在左上块北边
    return pred;
  }

  function makePre(): AIPreprocessResult {
    return {
      tensor: new Float32Array(3 * 512 * 512),
      size: 512, scale: SCALE, padX: PAD, padY: PAD, outW: ORIG_W, outH: ORIG_H,
    };
  }

  function makeInput(pred: Float32Array): PostprocessInput {
    return { pred, size: 512, origW: ORIG_W, origH: ORIG_H, preprocess: makePre() };
  }

  it('提取房间连通域并映射类型/坐标', () => {
    const result = postprocessAI(makeInput(makePred(512)));

    const types = result.floorPlan.rooms.map((r) => r.type).sort();
    // 左上 LivingRoom、右下 Kitchen
    expect(types).toContain('living');
    expect(types).toContain('kitchen');

    const living = result.floorPlan.rooms.find((r) => r.type === 'living')!;
    // (20,20)-(80,80) 块 → 原图坐标 (10,10)-(40,40)
    expect(living.x).toBeGreaterThanOrEqual(9);
    expect(living.y).toBeGreaterThanOrEqual(9);
    expect(living.width).toBeLessThanOrEqual(32);
    expect(living.height).toBeLessThanOrEqual(32);

    // 墙段至少 1 条
    expect(result.walls.length).toBeGreaterThanOrEqual(1);
    // 门 1 个（icons Door 块 → 方向贴北边）
    expect(result.doors).toHaveLength(1);
    expect(result.doors[0].direction).toBe('north');
  });

  it('置信度在 0-1 之间', () => {
    const result = postprocessAI(makeInput(makePred(512)));
    expect(result.confidence).toBeGreaterThan(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });

  it('Other 类(11)映射为 storage 房间', () => {
    const pred = makePred(512);
    const o = PAD;
    // Other 块放在 Kitchen 右下角之外（60px 以上才过最小块过滤），避免重叠
    for (let y = o + 160; y < o + 220; y++) {
      for (let x = o + 160; x < o + 220; x++) {
        pred[(21 + 11) * 512 * 512 + y * 512 + x] = 10;
      }
    }
    const result = postprocessAI(makeInput(pred));
    // class 11 (Other=洗衣房/杂物间) → storage：living + kitchen + storage 共 3 个房间
    expect(result.floorPlan.rooms).toHaveLength(3);
    expect(result.floorPlan.rooms.map((r) => r.type).sort()).toEqual(['kitchen', 'living', 'storage']);
  });

  /** 构造假 pred：自定义块集合（channel 需含 21 偏移；logit 默认 10） */
  function makePred2(size: number, blocks: { ch: number; x0: number; y0: number; x1: number; y1: number; logit?: number }[]): Float32Array {
    const pred = new Float32Array(44 * size * size);
    for (const b of blocks) {
      for (let y = b.y0; y < b.y1; y++) {
        for (let x = b.x0; x < b.x1; x++) {
          pred[b.ch * size * size + y * size + x] = b.logit ?? 10;
        }
      }
    }
    return pred;
  }

  it('7a: 小 Other 碎片与房间重叠率>0.5 丢弃，独立碎片保留', () => {
    const o = PAD;
    // 碎片 logit 需高于主体（否则重叠区域 argmax 归主体，碎片 mask 为空）
    const pred = makePred2(512, [
      { ch: 21 + 5, x0: o + 20, y0: o + 20, x1: o + 140, y1: o + 140 },   // Bedroom 主体 logit10
      { ch: 21 + 11, x0: o + 40, y0: o + 40, x1: o + 75, y1: o + 75, logit: 15 },    // Other 碎片：完全在卧室内 → 丢弃
      { ch: 21 + 11, x0: o + 160, y0: o + 160, x1: o + 195, y1: o + 195, logit: 15 }, // Other 碎片：独立 → 保留
    ]);
    const result = postprocessAI(makeInput(pred));
    const dbg = result.debugInfo.join('\n');
    expect(dbg).toContain('丢弃重叠 Other: 1 个');
    expect(dbg).toContain('小Other保留');
    // 保留的小碎片 35px → 原图 17px < 20px 输出下限被过滤，仅剩卧室
    expect(result.floorPlan.rooms).toHaveLength(1);
    expect(result.floorPlan.rooms[0].type).toBe('bedroom');
  });

  it('7b: 部分重叠(15%-50%)房间沿重叠轴收缩，输出不重叠', () => {
    const o = PAD;
    const pred = makePred2(512, [
      { ch: 21 + 4, x0: o + 20, y0: o + 20, x1: o + 120, y1: o + 120 }, // Living 100x100
      { ch: 21 + 6, x0: o + 90, y0: o + 20, x1: o + 170, y1: o + 100 }, // Bath 80x80，重叠 29x80 (ratio 0.36/0.23)
    ]);
    const result = postprocessAI(makeInput(pred));
    expect(result.floorPlan.rooms).toHaveLength(2);
    const [a, b] = result.floorPlan.rooms;
    const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
    const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    expect(Math.max(ox, 0) * Math.max(oy, 0)).toBe(0); // 收缩后不重叠
  });

  it('7c: 完全包含碎片被合并吸收（高置信碎片先处理成为主体）', () => {
    const o = PAD;
    // Bedroom 碎片 logit 20 → avgProb≈0.99998 先处理成为主体；
    // Storage 主体 logit 9 → avgProb≈0.9994 后处理被完全包含吸收，并集保留类型
    const pred = makePred2(512, [
      { ch: 21 + 9, x0: o + 20, y0: o + 20, x1: o + 180, y1: o + 180, logit: 9 },    // Storage 主体
      { ch: 21 + 5, x0: o + 40, y0: o + 40, x1: o + 140, y1: o + 140, logit: 20 },   // Bedroom 碎片
    ]);
    const result = postprocessAI(makeInput(pred));
    const dbg = result.debugInfo.join('\n');
    expect(dbg).toContain('合并: Storage');
    expect(result.floorPlan.rooms).toHaveLength(1);
    expect(result.floorPlan.rooms[0].type).toBe('bedroom');
    expect(result.floorPlan.rooms[0].width).toBe(80); // 并集 160px / scale2
    expect(result.floorPlan.rooms[0].height).toBe(80);
  });

  it('类型保底: 主要房型碎片覆盖弱类主体类型', () => {
    const o = PAD;
    // Storage 主体 logit 12 无干扰 → avgProb≈0.9999 先处理成为主体(m=weak)；
    // Bedroom 碎片 logit 14 + 干扰 channel 13 → avgProb≈0.73 后处理(a=primary)；
    // 重叠区 argmax=bedroom（14>13>12）→ 碎片 mask 完整，满足合并+保底覆盖
    const pred = makePred2(512, [
      { ch: 21 + 9, x0: o + 20, y0: o + 20, x1: o + 180, y1: o + 180, logit: 12 },  // Storage 主体
      { ch: 0, x0: o + 40, y0: o + 40, x1: o + 140, y1: o + 140, logit: 13 },       // 干扰 Background（压低碎片 avgProb）
      { ch: 21 + 5, x0: o + 40, y0: o + 40, x1: o + 140, y1: o + 140, logit: 14 },  // Bedroom 碎片
    ]);
    const result = postprocessAI(makeInput(pred));
    const dbg = result.debugInfo.join('\n');
    expect(dbg).toContain('合并: Bedroom');
    expect(result.floorPlan.rooms).toHaveLength(1);
    expect(result.floorPlan.rooms[0].type).toBe('bedroom'); // 保底：weak(storage)→primary(bedroom)
    expect(result.floorPlan.rooms[0].width).toBe(80);       // 并集 160px / scale2
    expect(result.floorPlan.rooms[0].height).toBe(80);
  });

  it('7b+7c 兜底: 面积相近的房间重叠率低不合并(独立保留)', () => {
    const o = PAD;
    const pred = makePred2(512, [
      { ch: 21 + 4, x0: o + 20, y0: o + 20, x1: o + 120, y1: o + 120 }, // Living 100x100
      { ch: 21 + 6, x0: o + 160, y0: o + 160, x1: o + 240, y1: o + 240 }, // Bath 80x80，独立（需在有效区 [128,384) 内）
    ]);
    const result = postprocessAI(makeInput(pred));
    expect(result.floorPlan.rooms).toHaveLength(2);
    expect(result.floorPlan.rooms.map((r) => r.type).sort()).toEqual(['bathroom', 'living']);
  });

  it('6d: 远离所有房间 bbox 的悬空墙段被过滤（照片边缘误判横梁）', () => {
    const o = PAD;
    const pred = makePred2(512, [
      { ch: 21 + 4, x0: o + 200, y0: o + 200, x1: o + 300, y1: o + 300 },   // Living 右下（原图 36..86）
      { ch: 21 + 2, x0: o + 10, y0: o + 2, x1: o + 110, y1: o + 4 },        // Wall 横线贴顶（原图 y≈1，距房间>30px）
    ]);
    const result = postprocessAI(makeInput(pred));
    const dbg = result.debugInfo.join('\n');
    expect(dbg).toContain('AI 悬空墙段过滤: 移除 1 条');
    // 仅剩房间 bbox 四边增强墙（4 条），悬空 Wall 线已删
    expect(result.walls.length).toBe(4);
    expect(result.floorPlan.rooms).toHaveLength(1);
    expect(result.floorPlan.rooms[0].type).toBe('living');
  });

  it('7d: 紧贴图像边缘的小房间被过滤（照片边缘误判房间）', () => {
    const o = PAD;
    const pred = makePred2(512, [
      { ch: 21 + 5, x0: o + 60, y0: o + 60, x1: o + 160, y1: o + 160 },      // Bedroom 中央（原图 10..40）
      { ch: 21 + 9, x0: o + 1, y0: o + 1, x1: o + 41, y1: o + 41 },          // Storage 贴图顶角（原图 0..20，面积 1.6%）
    ]);
    const result = postprocessAI(makeInput(pred));
    const dbg = result.debugInfo.join('\n');
    expect(dbg).toContain('AI 边缘房间过滤: 移除 1 个');
    expect(result.floorPlan.rooms).toHaveLength(1);
    expect(result.floorPlan.rooms[0].type).toBe('bedroom');
  });
});
