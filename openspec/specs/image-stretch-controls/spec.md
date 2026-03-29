# image-stretch-controls Specification

## Purpose
Define configurable stretch-mode parameters and consistent auto-stretch behavior across Viewer, Compare, and Convert so image rendering is reproducible and no longer relies on hard-coded stretch internals.
## Requirements
### Requirement: Stretch modes expose required parameters
The system SHALL allow users to configure stretch-mode-specific parameters and apply them to image rendering.

#### Scenario: Asinh softening control is available and affects rendering
- **WHEN** the user selects the `asinh` stretch mode
- **THEN** the UI MUST expose an Asinh softening control with a numeric value
- **THEN** changing the Asinh softening value MUST update the rendered image output using the new softening value

#### Scenario: Power exponent control is available and affects rendering
- **WHEN** the user selects the `power` stretch mode
- **THEN** the UI MUST expose a Power exponent control with a numeric value
- **THEN** changing the Power exponent value MUST update the rendered image output using the new exponent value

#### Scenario: Percentile bounds controls are available and affect normalization
- **WHEN** the user selects the `percentile` stretch mode
- **THEN** the UI MUST allow configuring both the low and high percentile bounds
- **THEN** the system MUST ensure the effective low percentile is strictly less than the effective high percentile
- **THEN** the stretch normalization range MUST be derived from the configured percentile bounds

#### Scenario: ZScale contrast control is available and affects normalization
- **WHEN** the user selects the `zscale` stretch mode
- **THEN** the UI MUST expose a ZScale contrast control with a numeric value
- **THEN** the stretch normalization range MUST be derived using the configured ZScale contrast value

### Requirement: Stretch parameter defaults are stable
The system SHALL apply conservative default stretch parameter values when the user has not customized them.

#### Scenario: Default parameter values are used when unset
- **WHEN** an image is rendered and no explicit stretch parameters are provided
- **THEN** the default Asinh softening value MUST be `10`
- **THEN** the default Power exponent value MUST be `0.5`
- **THEN** the default Percentile low bound MUST be `1`
- **THEN** the default Percentile high bound MUST be `99`
- **THEN** the default ZScale contrast value MUST be `0.25`

### Requirement: Parameter changes are reflected in the histogram UI where applicable
The system SHALL keep histogram-derived input ranges consistent with the active stretch mode and its parameters.

#### Scenario: Percentile parameter changes update histogram input range
- **WHEN** the active stretch mode is `percentile` and the user changes the low/high percentile bounds
- **THEN** the histogram input range used for level handle positioning MUST update to match the effective percentile-derived range

#### Scenario: ZScale parameter changes update histogram input range
- **WHEN** the active stretch mode is `zscale` and the user changes the contrast value
- **THEN** the histogram input range used for level handle positioning MUST update to match the effective zscale-derived range

### Requirement: Auto Stretch applies the computed midtone
The system SHALL apply Auto Stretch results to black point, white point, and midtone.

#### Scenario: Auto Stretch updates black/white and midtone
- **WHEN** the user triggers Auto Stretch for an image with finite pixel data
- **THEN** the system MUST compute Auto Stretch results from the image pixels
- **THEN** the system MUST apply the computed black point and white point to the current viewer adjustments
- **THEN** the system MUST apply the computed midtone to the current viewer adjustments

### Requirement: Stretch parameters are included in presets and exports
The system SHALL preserve stretch parameters when saving/restoring presets and when exporting images.

#### Scenario: Viewer preset captures and restores stretch parameters
- **WHEN** the user saves a viewer preset after changing stretch parameters
- **THEN** the saved preset MUST include those stretch parameters
- **THEN** restoring the preset MUST restore and apply those same parameter values

#### Scenario: Convert/Export uses the configured stretch parameters
- **WHEN** the user exports an image with non-default stretch parameters configured in Convert/Export options
- **THEN** the exported image MUST be rendered using the same effective stretch parameters
