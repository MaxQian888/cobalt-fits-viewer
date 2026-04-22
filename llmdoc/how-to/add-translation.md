# How to Add a Translation

A step-by-step guide for adding new languages or translation keys to Cobalt FITS Viewer.

## Add a New Language

### 1. Create Locale File

Create a new file in `src/i18n/locales/` (e.g., `ja.ts` for Japanese):

```typescript
export default {
  common: {
    goHome: "ホームへ",
    cancel: "キャンセル",
    // ... copy structure from en.ts
  },
  tabs: {
    files: "ファイル",
    gallery: "ギャラリー",
    // ...
  },
  // ... all namespaces
} as const;
```

**Important:** The new locale must have the **exact same key structure** as `en.ts` and `zh.ts`. Missing keys will fall back to English silently.

### 2. Export the Locale

Add the export to `src/i18n/locales/index.ts`:

```typescript
export { default as en } from "./en";
export { default as zh } from "./zh";
export { default as ja } from "./ja"; // Add this line
```

### 3. Register in i18n Config

Update `src/i18n/index.ts` to include the new locale:

```typescript
import { en, zh, ja } from "./locales";

const i18n = new I18n({ en, zh, ja });
const SUPPORTED_LOCALES = ["en", "zh", "ja"] as const;
```

### 4. Update Settings

Add the new language option to the language picker in `src/app/settings/appearance.tsx` (or wherever language selection is offered).

### 5. Verify

```bash
pnpm typecheck
pnpm test -- --testPathPattern="i18n"
```

## Add a New Translation Key

### 1. Add to All Locales

Add the same key path to **both** `src/i18n/locales/en.ts` and `src/i18n/locales/zh.ts`:

```typescript
// en.ts
viewer: {
  // existing keys...
  newFeature: "New Feature",
}

// zh.ts
viewer: {
  // existing keys...
  newFeature: "新功能",
}
```

### 2. Use in Component

```typescript
import { useI18n } from "../../i18n/useI18n";

function MyComponent() {
  const { t } = useI18n();
  return <Text>{t("viewer.newFeature")}</Text>;
}
```

### 3. Verify Key Parity

There is no build-time check for missing keys. Manually verify that `en.ts` and `zh.ts` have identical structures, or add a custom script to compare them.

## Translation Key Conventions

| Namespace      | Purpose                                        |
| -------------- | ---------------------------------------------- |
| `common.*`     | Shared strings (cancel, confirm, delete, etc.) |
| `tabs.*`       | Tab labels                                     |
| `files.*`      | File manager                                   |
| `gallery.*`    | Gallery and albums                             |
| `targets.*`    | Observation targets                            |
| `sessions.*`   | Observation sessions                           |
| `viewer.*`     | FITS viewer                                    |
| `header.*`     | FITS header inspector                          |
| `editor.*`     | Image editor                                   |
| `converter.*`  | Format converter                               |
| `settings.*`   | App settings                                   |
| `album.*`      | Album management                               |
| `astrometry.*` | Plate solving                                  |
| `backup.*`     | Cloud backup                                   |
| `onboarding.*` | First-launch guide                             |

## Tips

- Keep keys lowercase with camelCase.
- Use dot notation for nesting: `viewer.stretch.blackPoint`.
- Avoid deep nesting beyond 3 levels for readability.
- When adding pluralization, use `i18n-js` count syntax: `t("files.count", { count: 5 })`.
