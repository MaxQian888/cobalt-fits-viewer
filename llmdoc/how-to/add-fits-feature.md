# How to Add a FITS Feature

A step-by-step guide for extending FITS parsing, viewer rendering, or image processing capabilities.

## Prerequisites

- Familiarity with FITS standard (<https://fits.gsfc.nasa.gov/>)
- Understanding of the module structure in `src/lib/fits/`

## Add a New Stretch Algorithm

### 1. Update Types

Add the new stretch type to `src/lib/fits/types.ts`:

```typescript
export type StretchType =
  | "linear"
  | "sqrt"
  | "log"
  | "asinh"
  | "power"
  | "zscale"
  | "minmax"
  | "percentile"
  | "myStretch"; // Add here
```

### 2. Implement Algorithm

Add the implementation in `src/lib/converter/stretchAlgorithms.ts` (or the relevant processing file):

```typescript
export function applyMyStretch(
  pixels: Float32Array,
  params: StretchParams
): Float32Array {
  const result = new Float32Array(pixels.length);
  // Your algorithm here
  for (let i = 0; i < pixels.length; i++) {
    result[i] = /* transformation */;
  }
  return result;
}
```

### 3. Wire into Processing Pipeline

Update `src/hooks/viewer/useImageProcessing.ts` to call the new algorithm:

```typescript
switch (stretch) {
  case "linear":
    return applyLinearStretch(pixels, params);
  // ...
  case "myStretch":
    return applyMyStretch(pixels, params);
}
```

### 4. Update UI

Add the option to `src/components/fits/ViewerControlPanel.tsx`:

```typescript
const stretchOptions: { value: StretchType; label: string }[] = [
  { value: "linear", label: t("viewer.stretch.linear") },
  // ...
  { value: "myStretch", label: t("viewer.stretch.myStretch") },
];
```

### 5. Add Translations

Add labels to `src/i18n/locales/en.ts` and `src/i18n/locales/zh.ts`:

```typescript
viewer: {
  stretch: {
    myStretch: "My Stretch",
  }
}
```

### 6. Verify

```bash
pnpm typecheck
pnpm test -- --testPathPattern="stretch|processing"
```

## Add a New Colormap

### 1. Update Types

Add to `src/lib/fits/types.ts`:

```typescript
export type ColormapType =
  | "grayscale"
  | "inverted"
  // ...
  | "myColormap";
```

### 2. Add LUT

Add the lookup table in `src/lib/converter/colormaps.ts`:

```typescript
export const COLORMAPS: Record<ColormapType, ColormapLUT> = {
  // ...
  myColormap: {
    name: "My Colormap",
    lut: new Uint8Array([
      // 256 * 3 bytes (R, G, B)
    ]),
  },
};
```

### 3. Update UI and Translations

Follow the same pattern as stretch algorithms.

## Add a New FITS Header Parser

### 1. Update Metadata Extraction

In `src/lib/fits/parser.ts`, extend `extractMetadata`:

```typescript
export function extractMetadata(fits: FITS, file: FileInfo): Partial<FitsMetadata> {
  const metadata: Partial<FitsMetadata> = {
    // existing fields...
    myNewField: getHeaderValue(fits, "MYKEYW") as string,
  };
  return metadata;
}
```

### 2. Update Type

Add the field to `FitsMetadata` in `src/lib/fits/types.ts`:

```typescript
interface FitsMetadata {
  // existing fields...
  myNewField?: string;
}
```

### 3. Update UI (Optional)

Display the new field in `src/app/header/[id].tsx` or `src/components/fits/ImageInfoMetricsCard.tsx`.

## Add a New Frame Type

### 1. Update Types

```typescript
export type BuiltinFrameType =
  | "light"
  | "dark"
  | "flat"
  | "bias"
  | "darkflat"
  | "unknown"
  | "myFrame";
```

### 2. Update Classifier

Extend `src/lib/gallery/frameClassifier.ts` to detect the new type from headers or filenames.

### 3. Update UI

Add the new frame type to filter chips and classification UI.

## Testing Checklist

- [ ] `pnpm typecheck` passes
- [ ] Unit tests added for new algorithm/parser logic
- [ ] Translation keys added to both `en.ts` and `zh.ts`
- [ ] UI renders correctly in light and dark modes
- [ ] Manual test on a real FITS file
