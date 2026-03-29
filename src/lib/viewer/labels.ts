import type { ColormapType, StretchType } from "../fits/types";

export const STRETCH_I18N_KEYS: Record<StretchType, string> = {
  linear: "viewer.stretchLinear",
  sqrt: "viewer.stretchSqrt",
  log: "viewer.stretchLog",
  asinh: "viewer.stretchAsinh",
  power: "viewer.stretchPower",
  zscale: "viewer.stretchZscale",
  minmax: "viewer.stretchMinmax",
  percentile: "viewer.stretchPercentile",
};

export const COLORMAP_I18N_KEYS: Record<ColormapType, string> = {
  grayscale: "viewer.colormapGrayscale",
  inverted: "viewer.colormapInverted",
  heat: "viewer.colormapHeat",
  cool: "viewer.colormapCool",
  thermal: "viewer.colormapThermal",
  rainbow: "viewer.colormapRainbow",
  jet: "viewer.colormapJet",
  viridis: "viewer.colormapViridis",
  plasma: "viewer.colormapPlasma",
  magma: "viewer.colormapMagma",
  inferno: "viewer.colormapInferno",
  cividis: "viewer.colormapCividis",
  cubehelix: "viewer.colormapCubehelix",
  red: "viewer.colormapRed",
  green: "viewer.colormapGreen",
  blue: "viewer.colormapBlue",
};

type TFunction = (key: string) => string;

export function getStretchLabel(t: TFunction, value: StretchType) {
  return t(STRETCH_I18N_KEYS[value]);
}

export function getColormapLabel(t: TFunction, value: ColormapType) {
  return t(COLORMAP_I18N_KEYS[value]);
}
