# Convert 3D Gaussian Splatting .ply → antimatter15 .splat for @react-three/drei <Splat />
# Source: https://github.com/antimatter15/splat/blob/main/convert.py
#
# Usage:
#   python map3d/scripts/convert_ply_to_splat.py input.ply -o map3d/public/splats/banagiri.splat
#
# Requires: pip install plyfile numpy

from __future__ import annotations

import argparse
from io import BytesIO

import numpy as np
from plyfile import PlyData


def process_ply_to_splat(ply_file_path: str) -> bytes:
    plydata = PlyData.read(ply_file_path)
    vert = plydata["vertex"]
    sorted_indices = np.argsort(
        -np.exp(vert["scale_0"] + vert["scale_1"] + vert["scale_2"])
        / (1 + np.exp(-vert["opacity"]))
    )
    buffer = BytesIO()
    for idx in sorted_indices:
        v = plydata["vertex"][idx]
        position = np.array([v["x"], v["y"], v["z"]], dtype=np.float32)
        scales = np.exp(
            np.array([v["scale_0"], v["scale_1"], v["scale_2"]], dtype=np.float32)
        )
        rot = np.array(
            [v["rot_0"], v["rot_1"], v["rot_2"], v["rot_3"]],
            dtype=np.float32,
        )
        SH_C0 = 0.28209479177387814
        color = np.array(
            [
                0.5 + SH_C0 * v["f_dc_0"],
                0.5 + SH_C0 * v["f_dc_1"],
                0.5 + SH_C0 * v["f_dc_2"],
                1 / (1 + np.exp(-v["opacity"])),
            ]
        )
        buffer.write(position.tobytes())
        buffer.write(scales.tobytes())
        buffer.write((color * 255).clip(0, 255).astype(np.uint8).tobytes())
        buffer.write(
            ((rot / np.linalg.norm(rot)) * 128 + 128)
            .clip(0, 255)
            .astype(np.uint8)
            .tobytes()
        )
    return buffer.getvalue()


def main() -> None:
    parser = argparse.ArgumentParser(description="Convert 3DGS PLY to .splat for drei")
    parser.add_argument("input", help="Input final_output.ply from streetview-to-3dgs")
    parser.add_argument("-o", "--output", required=True, help="Output .splat path")
    args = parser.parse_args()
    data = process_ply_to_splat(args.input)
    with open(args.output, "wb") as f:
        f.write(data)
    print(f"Wrote {args.output} ({len(data)} bytes, {len(data) // 32} splats)")


if __name__ == "__main__":
    main()
