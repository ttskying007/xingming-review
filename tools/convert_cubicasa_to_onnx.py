# -*- coding: utf-8 -*-
"""
CubiCasa5k 官方模型 model_best_val_loss_var.pkl → ONNX 转换脚本
==============================================================
用途: 户型图识别 AI 通道的模型产物。转换后由 Node 端 onnxruntime-node 加载推理。

模型来源: https://github.com/cubicasa/cubicasa5k (ICCV 2019, Kalervo et al.)
- 权重: models/model_best_val_loss_var.pkl (Google Drive, 208MB)
- 结构: hg_furukawa_original (堆叠沙漏 Hourglass, 输出 n_classes=44)
  - [0:21]  墙/门窗 junction heatmaps (sigmoid)
  - [21:33] 房间语义分割 12 类 (softmax): Background/Outdoor/Wall/Kitchen/LivingRoom/
            Bedroom/Bath/Entry/Railing/Storage/Garage/Other
  - [33:44] 图标语义分割 11 类 (softmax): Empty/Window/Door/Closet/Electr.Appl./
            Toilet/Sink/SaunaBench/FirePlace/Bathtub/Chimney

用法:
  python tools/convert_cubicasa_to_onnx.py [--size 512] [--input models/model_best_val_loss_var.pkl] [--output models/cubicasa_floorplan.onnx]

说明:
  原始 forward 中 `out[:, :21] = self.sigmoid(out[:, :21])` 为切片赋值,
  ONNX 导出不支持, 已改写为 torch.cat 形式, 语义完全一致。
"""
import argparse
import os

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F


# ─────────────────────────────────────────────
# 模型定义 (与 cubicasa5k/floortrans/models/hg_furukawa_original.py 一致)
# ─────────────────────────────────────────────
class Residual(nn.Module):
    def __init__(self, numIn, numOut):
        super(Residual, self).__init__()
        self.numIn = numIn
        self.numOut = numOut
        self.bn = nn.BatchNorm2d(self.numIn)
        self.relu = nn.ReLU(inplace=True)
        self.conv1 = nn.Conv2d(self.numIn, int(self.numOut / 2), bias=True, kernel_size=1)
        self.bn1 = nn.BatchNorm2d(int(self.numOut / 2))
        self.conv2 = nn.Conv2d(int(self.numOut / 2), int(self.numOut / 2), bias=True, kernel_size=3, stride=1, padding=1)
        self.bn2 = nn.BatchNorm2d(int(self.numOut / 2))
        self.conv3 = nn.Conv2d(int(self.numOut / 2), self.numOut, bias=True, kernel_size=1)
        if self.numIn != self.numOut:
            self.conv4 = nn.Conv2d(self.numIn, self.numOut, bias=True, kernel_size=1)

    def forward(self, x):
        residual = x
        out = self.bn(x)
        out = self.relu(out)
        out = self.conv1(out)
        out = self.bn1(out)
        out = self.relu(out)
        out = self.conv2(out)
        out = self.bn2(out)
        out = self.relu(out)
        out = self.conv3(out)
        if self.numIn != self.numOut:
            residual = self.conv4(x)
        return out + residual


class hg_furukawa_original(nn.Module):
    def __init__(self, n_classes):
        super(hg_furukawa_original, self).__init__()
        self.conv1_ = nn.Conv2d(3, 64, bias=True, kernel_size=7, stride=2, padding=3)
        self.bn1 = nn.BatchNorm2d(64)
        self.relu1 = nn.ReLU(inplace=True)
        self.r01 = Residual(64, 128)
        self.maxpool = nn.MaxPool2d(kernel_size=2, stride=2)
        self.r02 = Residual(128, 128)
        self.r03 = Residual(128, 128)
        self.r04 = Residual(128, 256)

        self.maxpool1 = nn.MaxPool2d(kernel_size=2, stride=2)
        self.r11_a = Residual(256, 256)
        self.r12_a = Residual(256, 256)
        self.r13_a = Residual(256, 256)

        self.maxpool2 = nn.MaxPool2d(kernel_size=2, stride=2)
        self.r21_a = Residual(256, 256)
        self.r22_a = Residual(256, 256)
        self.r23_a = Residual(256, 256)

        self.maxpool3 = nn.MaxPool2d(kernel_size=2, stride=2)
        self.r31_a = Residual(256, 256)
        self.r32_a = Residual(256, 256)
        self.r33_a = Residual(256, 256)

        self.maxpool4 = nn.MaxPool2d(kernel_size=2, stride=2)
        self.r41_a = Residual(256, 256)
        self.r42_a = Residual(256, 256)
        self.r43_a = Residual(256, 256)
        self.r44_a = Residual(256, 512)
        self.r45_a = Residual(512, 512)
        self.upsample4 = nn.ConvTranspose2d(512, 512, kernel_size=2, stride=2)

        self.r41_b = Residual(256, 256)
        self.r42_b = Residual(256, 256)
        self.r43_b = Residual(256, 512)

        self.r4_ = Residual(512, 512)
        self.upsample3 = nn.ConvTranspose2d(512, 512, kernel_size=2, stride=2)

        self.r31_b = Residual(256, 256)
        self.r32_b = Residual(256, 256)
        self.r33_b = Residual(256, 512)

        self.r3_ = Residual(512, 512)
        self.upsample2 = nn.ConvTranspose2d(512, 512, kernel_size=2, stride=2)

        self.r21_b = Residual(256, 256)
        self.r22_b = Residual(256, 256)
        self.r23_b = Residual(256, 512)

        self.r2_ = Residual(512, 512)
        self.upsample1 = nn.ConvTranspose2d(512, 512, kernel_size=2, stride=2)

        self.r11_b = Residual(256, 256)
        self.r12_b = Residual(256, 256)
        self.r13_b = Residual(256, 512)

        self.conv2_ = nn.Conv2d(512, 512, bias=True, kernel_size=1)
        self.bn2 = nn.BatchNorm2d(512)
        self.relu2 = nn.ReLU(inplace=True)
        self.conv3_ = nn.Conv2d(512, 256, bias=True, kernel_size=1)
        self.bn3 = nn.BatchNorm2d(256)
        self.relu3 = nn.ReLU(inplace=True)
        self.conv4_ = nn.Conv2d(256, 44, bias=True, kernel_size=1)
        self.upsample = nn.ConvTranspose2d(44, 44, kernel_size=4, stride=4)
        self.sigmoid = nn.Sigmoid()

    def forward(self, x):
        out = self.conv1_(x)
        out = self.bn1(out)
        out = self.relu1(out)
        out = self.maxpool(out)
        out = self.r01(out)
        out = self.r02(out)
        out = self.r03(out)
        out = self.r04(out)

        out1a = self.maxpool1(out)
        out1a = self.r11_a(out1a)
        out1a = self.r12_a(out1a)
        out1a = self.r13_a(out1a)

        out1b = self.r11_b(out)
        out1b = self.r12_b(out1b)
        out1b = self.r13_b(out1b)

        out2a = self.maxpool2(out1a)
        out2a = self.r21_a(out2a)
        out2a = self.r22_a(out2a)
        out2a = self.r23_a(out2a)

        out2b = self.r21_b(out1a)
        out2b = self.r22_b(out2b)
        out2b = self.r23_b(out2b)

        out3a = self.maxpool3(out2a)
        out3a = self.r31_a(out3a)
        out3a = self.r32_a(out3a)
        out3a = self.r33_a(out3a)

        out3b = self.r31_b(out2a)
        out3b = self.r32_b(out3b)
        out3b = self.r33_b(out3b)

        out4a = self.maxpool4(out3a)
        out4a = self.r41_a(out4a)
        out4a = self.r42_a(out4a)
        out4a = self.r43_a(out4a)
        out4a = self.r44_a(out4a)
        out4a = self.r45_a(out4a)

        out4b = self.r41_b(out3a)
        out4b = self.r42_b(out4b)
        out4b = self.r43_b(out4b)

        out4_ = self.upsample4(out4a)
        out4 = self._upsample_add(out4_, out4b)
        out4 = self.r4_(out4)

        out3_ = self.upsample3(out4)
        out3 = self._upsample_add(out3_, out3b)
        out3 = self.r3_(out3)

        out2_ = self.upsample2(out3)
        out2 = self._upsample_add(out2_, out2b)
        out2 = self.r2_(out2)

        out1_ = self.upsample1(out2)
        out = self._upsample_add(out1_, out1b)

        out = self.conv2_(out)
        out = self.bn2(out)
        out = self.relu2(out)
        out = self.conv3_(out)
        out = self.bn3(out)
        out = self.relu3(out)
        out = self.conv4_(out)
        out = self.upsample(out)
        # 原实现为切片赋值 out[:, :21] = sigmoid(out[:, :21])，导出 ONNX 需改写
        heat, rest = torch.split(out, [21, 23], dim=1)
        out = torch.cat((self.sigmoid(heat), rest), dim=1)
        return out

    def _upsample_add(self, x, y):
        _, _, H, W = y.size()
        if y.shape != x.shape:
            return F.interpolate(x, size=(H, W), mode='bilinear', align_corners=False) + y
        return x + y


def main():
    parser = argparse.ArgumentParser(description="CubiCasa5k → ONNX")
    parser.add_argument("--size", type=int, default=512, help="推理输入边长 (256/512/1024)")
    parser.add_argument("--input", type=str, default=os.path.join(os.path.dirname(__file__), "..", "models", "model_best_val_loss_var.pkl"))
    parser.add_argument("--output", type=str, default=os.path.join(os.path.dirname(__file__), "..", "models", "cubicasa_floorplan.onnx"))
    parser.add_argument("--skip-verify", action="store_true", help="跳过 onnxruntime 一致性校验 (free-threaded Python 下 ort 不可用时的变通)")
    args = parser.parse_args()

    ckpt_path = os.path.abspath(args.input)
    out_path = os.path.abspath(args.output)
    print(f"[1/4] 加载权重: {ckpt_path}")
    # 官方权重来自 cubicasa5k 官方仓库(GitHub/Google Drive)，可信来源。
    # 优先 weights_only 加载；老式 pickle 格式失败时回退完整 pickle。
    try:
        checkpoint = torch.load(ckpt_path, map_location="cpu", weights_only=True)
    except Exception:
        checkpoint = torch.load(ckpt_path, map_location="cpu", weights_only=False)
    state = checkpoint["model_state"] if isinstance(checkpoint, dict) and "model_state" in checkpoint else checkpoint
    print(f"      state_dict keys: {len(state)}")

    print("[2/4] 构建模型并加载权重")
    model = hg_furukawa_original(n_classes=44)
    model.load_state_dict(state)
    model.eval()

    print(f"[3/4] 导出 ONNX (输入 1x3x{args.size}x{args.size})")
    dummy = torch.zeros((1, 3, args.size, args.size))
    with torch.no_grad():
        torch.onnx.export(
            model,
            dummy,
            out_path,
            input_names=["image"],
            output_names=["prediction"],
            opset_version=14,
            do_constant_folding=True,
            dynamic_axes={"image": {0: "batch"}, "prediction": {0: "batch"}},
        )
    print(f"      → {out_path} ({os.path.getsize(out_path) / 1024 / 1024:.1f} MB)")
    data_path = out_path + ".data"
    if os.path.exists(data_path):
        print(f"      (权重存于 external data: {data_path} ({os.path.getsize(data_path) / 1024 / 1024:.1f} MB)，需与 .onnx 同目录)")

    print("[4/4] 校验: ONNX Runtime 推理一致性")
    if args.skip_verify:
        print("      --skip-verify 跳过 (由 Node 端 onnxruntime-node 负责校验)")
    else:
        import onnxruntime as ort

        sess = ort.InferenceSession(out_path, providers=["CPUExecutionProvider"])
        x = np.random.rand(1, 3, args.size, args.size).astype(np.float32)
        ort_out = sess.run(["prediction"], {"image": x})[0]
        with torch.no_grad():
            torch_out = model(torch.from_numpy(x)).numpy()
        diff = np.abs(ort_out - torch_out).max()
        # torch 2.13 新 exporter 含图优化(如 BN 融合)，深层网络 fp32 数值波动 ~1e-3 属正常；
        # 对下游 softmax/argmax 无实质影响
        print(f"      最大差异: {diff:.6f} ({'PASS' if diff < 5e-3 else 'FAIL'})")
        assert diff < 5e-3, "ONNX 输出与 PyTorch 不一致!"

    print("完成 ✅")


if __name__ == "__main__":
    main()
