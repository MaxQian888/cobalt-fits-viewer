# component-style-customization Specification

## Purpose
Define reliable component style customization behavior for theme variables, disabled opacity, and preview rollback so appearance changes apply consistently across platforms and can be safely previewed.
## Requirements
### Requirement: Disabled opacity preset is applied across platforms
The system MUST apply the selected Disabled Opacity preset by updating the runtime theme variable `--opacity-disabled` for both `light` and `dark` themes.

The applied value MUST be safe and consistent across platforms:
- On iOS/Android the value MUST be applied as a numeric opacity value (to avoid React Native/Fabric type crashes).
- On Web the value MUST remain unitless (MUST NOT become `px`-suffixed).

#### Scenario: User changes disabled opacity preset
- **WHEN** the user selects a Disabled Opacity preset in Appearance settings
- **THEN** `--opacity-disabled` MUST be updated at runtime and disabled HeroUI components MUST reflect the new opacity without crashing

### Requirement: Theme preview includes disabled-state examples
The system SHALL include disabled-state component examples in the Appearance "Theme Preview" section so users can visually validate Disabled Opacity and other component style settings.

#### Scenario: Preview shows disabled components
- **WHEN** the user opens Appearance settings
- **THEN** the Theme Preview MUST include at least one disabled Button and one disabled Switch (or Input)

### Requirement: Mode switching and reset do not leave stale style overrides
The system MUST ensure that changing `themeColorMode` (preset/accent/custom) and using "Reset Style" does not leave stale runtime CSS variable overrides from the previous mode.

This includes base/surface tokens and any derived tokens that were overridden while in custom mode (for example: background/surface/muted/border/separator/shadows).

#### Scenario: Leaving custom mode clears custom background and derived tokens
- **WHEN** the user applies a custom theme that overrides background/surface AND then switches `themeColorMode` to `preset` (or uses Reset Style)
- **THEN** the runtime theme variables MUST match the selected mode and MUST NOT continue using the previously applied custom background/surface (or derived) values

### Requirement: Custom theme editing supports reversible live preview (optional)
The system SHALL provide an optional "Live Preview" mode for custom theme token editing.

When Live Preview is enabled:
- Draft token edits MUST be applied to runtime after a debounce delay without persisting settings.
- The preview MUST be reversible: leaving the screen, cancelling, or disabling Live Preview MUST restore the previously saved theme.

#### Scenario: Live preview does not persist without confirmation
- **WHEN** Live Preview is enabled and the user edits a custom token but does not confirm/apply it
- **THEN** the UI MUST preview the change while editing, and the persisted theme MUST remain unchanged after navigating away and returning
