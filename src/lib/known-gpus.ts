/**
 * Memory and speed of GPUs and Mac chips that have no page of their own in `src/data/devices.json`.
 * Without this list their owners would be shown a similar product with a different memory size.
 *
 * Sources: nvidia.com (GeForce compare table and laptop page), apple.com tech specs, and the
 * Wikipedia lists of NVIDIA, AMD and Intel GPUs and Apple chips, read on 2026-12-26.
 * - When one name was sold with several memory sizes, the smaller one is listed: promising too
 *   little costs a model, promising too much costs a failed download. (RX 580: almost all are 8 GB.)
 * - TFLOPS follow the catalogue: FP16 at boost clock, twice FP32. GTX 10 cards list FP32.
 * - Bandwidth of integrated graphics is the usual one; it depends on the installed RAM.
 */

export type KnownGpuKind = 'desktop' | 'laptop' | 'any' | 'integrated' | 'apple';

export interface KnownGpu {
  /** Name the way `normalizeRendererString` + brand stripping leaves it. */
  name: string;
  kind: KnownGpuKind;
  memoryGB: number;
  bandwidthGBs: number;
  fp16Tflops: number;
}

type Row = readonly [name: string, memoryGB: number, bandwidthGBs: number, fp16Tflops: number];

const DESKTOP: readonly Row[] = [
  ['rtx 5090 d v2', 24, 1344, 209],
  ['rtx 5090 d', 32, 1792, 209],
  ['rtx 5060 ti', 8, 448, 47],
  ['rtx 5060', 8, 448, 38],
  ['rtx 5050', 8, 320, 26],
  ['rtx 4090 d', 24, 1008, 147],
  ['rtx 4070 ti', 12, 504, 80],
  ['rx 9070 gre', 12, 432, 69],
  ['rx 9060 xt', 8, 320, 51],
  ['rx 9060', 8, 288, 43],
  ['rx 9050', 4, 144, 21],
  ['rx 7900 gre', 16, 576, 92],
  ['rx 7700', 16, 624, 50],
  ['rx 7650 gre', 8, 288, 44],
  ['rx 7600 xt', 16, 288, 45],
  ['rx 7400', 8, 173, 32],
  ['rx 6950 xt', 16, 576, 47],
  ['rx 6900 xt', 16, 512, 46],
  ['rx 6750 gre', 10, 320, 23],
  ['rx 6700', 10, 320, 23],
  ['rx 6500 xt', 4, 144, 12],
  ['rx 6400', 4, 128, 7],
  ['rx 5700 xt', 8, 448, 20],
  ['rx 5700', 8, 448, 16],
  ['rx 5600 xt', 6, 288, 14],
  ['rx 5500 xt', 4, 224, 10],
  ['rx 590', 8, 256, 7],
  ['rx 580', 8, 256, 6],
  ['rx 570', 4, 224, 5],
  ['rx 560', 4, 112, 3],
  ['rx 550', 2, 112, 1],
  ['arc a750', 8, 512, 34],
  ['arc a580', 8, 512, 21],
  ['arc a380', 6, 186, 8],
  ['arc a310', 4, 124, 6],
  ['arc b570', 10, 380, 23],
  ['arc pro b50', 16, 224, 21],
  ['arc pro b60', 24, 456, 25],
  ['arc pro b65', 32, 608, 25],
  ['arc pro b70', 32, 608, 46],
  ['rtx pro 6000', 96, 1792, 220],
  ['rtx pro 5000', 48, 1344, 147],
  ['rtx pro 4500', 32, 896, 110],
  ['rtx pro 4000 blackwell sff', 24, 432, 48],
  ['rtx pro 4000', 24, 672, 94],
  ['rtx pro 2000', 16, 288, 34],
  ['rtx 6000 ada', 48, 960, 182],
  ['rtx 5000 ada', 32, 576, 131],
  ['rtx 4500 ada', 24, 432, 79],
  ['rtx 4000 sff ada', 20, 280, 38],
  ['rtx 4000 ada', 20, 360, 53],
  ['rtx 2000 ada', 16, 224, 24],
  ['rtx a6000', 48, 768, 77],
  ['rtx a5500', 24, 768, 68],
  ['rtx a5000', 24, 768, 56],
  ['rtx a4500', 20, 640, 47],
  ['rtx a4000', 16, 448, 38],
  ['rtx a2000', 6, 288, 16],
];

const LAPTOP: readonly Row[] = [
  ['rtx 5090', 24, 896, 91],
  ['rtx 5080', 16, 896, 70],
  ['rtx 5070 ti', 12, 672, 52],
  ['rtx 5070', 8, 384, 43],
  ['rtx 5060', 8, 384, 33],
  ['rtx 5050', 8, 384, 27],
  ['rtx 3080 ti', 16, 512, 47],
  ['rtx 3080', 8, 448, 38],
  ['rtx 3050 ti', 4, 192, 14],
  ['rtx 3050', 4, 192, 11],
  ['gtx 1660 ti', 6, 288, 10],
  ['rx 7900 m', 16, 576, 77],
  ['rx 7800 m', 12, 432, 72],
  ['rx 7600 m xt', 8, 288, 43],
  ['rx 7600 m', 8, 256, 35],
  ['rx 6850 m xt', 12, 432, 26],
  ['rx 6800 m', 12, 384, 24],
  ['rx 6800 s', 8, 256, 18],
  ['rx 6700 m', 10, 320, 21],
  ['rx 6700 s', 8, 224, 16],
  ['rx 6650 m', 8, 256, 18],
  ['rx 6600 m', 8, 224, 18],
  ['rx 6500 m', 4, 128, 10],
  ['arc a770 m', 16, 512, 34],
  ['arc a730 m', 12, 336, 25],
  ['arc a370 m', 4, 112, 8],
  ['rtx pro 5000', 24, 896, 64],
  ['rtx pro 4000', 16, 896, 46],
  ['rtx pro 3000', 12, 672, 34],
  ['rtx pro 2000', 8, 448, 19],
  ['rtx 5000 ada', 16, 576, 82],
  ['rtx 4000 ada', 12, 432, 49],
  ['rtx 3500 ada', 12, 432, 32],
  ['rtx 3000 ada', 8, 256, 31],
  ['rtx 2000 ada', 8, 256, 26],
  ['rtx a5000', 16, 448, 39],
  ['rtx a4000', 8, 384, 34],
  ['rtx a3000', 6, 264, 20],
  ['rtx a2000', 4, 192, 17],
];

/** Sold for desktops and laptops under one name and with one memory size. */
const ANY: readonly Row[] = [
  ['titan rtx', 24, 672, 33],
  ['rtx 2080 ti', 11, 616, 27],
  ['rtx 2080 super', 8, 448, 22],
  ['rtx 2080', 8, 448, 20],
  ['rtx 2070 super', 8, 448, 18],
  ['rtx 2070', 8, 448, 15],
  ['rtx 2060 super', 8, 448, 14],
  ['rtx 2060', 6, 336, 13],
  ['rtx 2050', 4, 112, 12],
  ['gtx 1650 super', 4, 192, 9],
  ['gtx 1650 ti', 4, 192, 6],
  ['gtx 1650', 4, 128, 6],
  ['gtx 1630', 4, 96, 4],
  ['gtx 1080 ti', 11, 484, 11],
  ['gtx 1080', 8, 320, 9],
  ['gtx 1070 ti', 8, 256, 8],
  ['gtx 1070', 8, 256, 6],
  ['gtx 1060', 6, 192, 4],
  ['gtx 1050 ti', 4, 112, 2],
  ['gtx 1050', 2, 112, 2],
  ['gtx 980 ti', 6, 337, 6],
  ['gtx 980', 4, 224, 5],
  ['gtx 970', 4, 196, 4],
];

/** Memory here is the smallest system RAM such a computer ships with (0 = unknown). */
const INTEGRATED: readonly Row[] = [
  ['8060 s', 32, 256, 30],
  ['8050 s', 32, 256, 23],
  ['880 m', 0, 120, 4.5],
  ['860 m', 0, 120, 3],
  ['840 m', 0, 120, 1.5],
  ['760 m', 0, 90, 2.7],
  ['740 m', 0, 90, 1.4],
  ['680 m', 0, 77, 3.4],
  ['660 m', 0, 77, 1.5],
  ['arc 140 v', 16, 136, 4],
  ['arc 130 v', 16, 136, 3.3],
  ['arc 140 t', 0, 120, 4.5],
  ['arc 130 t', 0, 120, 4],
  ['arc b390', 16, 153, 7.5],
  ['arc b370', 16, 153, 6],
];

/** Memory here is the smallest unified memory the chip was sold with; a pasted scan gives the real one. */
const APPLE: readonly Row[] = [
  ['m1 pro', 16, 200, 10.4],
  ['m1 max', 32, 400, 16],
  ['m1 ultra', 64, 800, 32],
  ['m2 pro', 16, 200, 11.4],
  ['m2 max', 32, 400, 21],
  ['m2 ultra', 64, 800, 54],
  ['m3 max', 36, 300, 21],
  ['m3 ultra', 96, 800, 42],
  ['m5', 16, 153, 9],
  ['m5 pro', 24, 307, 18],
  ['m5 max', 36, 460, 30],
  ['m5 ultra', 96, 1228, 60],
  ['m6', 16, 153, 10],
];

const toKnown =
  (kind: KnownGpuKind) =>
  ([name, memoryGB, bandwidthGBs, fp16Tflops]: Row): KnownGpu => ({ name, kind, memoryGB, bandwidthGBs, fp16Tflops });

export const KNOWN_GPUS: readonly KnownGpu[] = [
  ...DESKTOP.map(toKnown('desktop')),
  ...LAPTOP.map(toKnown('laptop')),
  ...ANY.map(toKnown('any')),
  ...INTEGRATED.map(toKnown('integrated')),
  ...APPLE.map(toKnown('apple')),
];
