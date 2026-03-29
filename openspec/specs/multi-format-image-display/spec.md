# multi-format-image-display Specification

## Purpose
Define format-aware image rendering so RGB-capable raster and scientific files display consistently across Viewer, Compare, Quick Look, and thumbnails with appropriate true-color and scientific-luminance defaults.
## Requirements
### Requirement: Render mode availability and defaulting
The system SHALL determine the available render modes for an imported image based on decoded content:

- If RGB data is available, the system SHALL support `true-color` and `scientific-luminance`.
- Otherwise, the system SHALL support only `scientific-luminance`.

When opening an image, the system SHALL select the default render mode using the following rules:

- Raster formats default to `true-color` when available.
- Scientific formats default to `scientific-luminance` unless the image is an RGB cube, in which case the default is `true-color`.

If the previously-selected render mode is not supported for the currently opened image, the system MUST fall back to the default supported mode for that image.

#### Scenario: Raster image opens in true-color mode by default
- **WHEN** the user opens a raster image that contains RGB data
- **THEN** the system selects `true-color` as the render mode

#### Scenario: Mono scientific image only supports luminance rendering
- **WHEN** the user opens a mono scientific image that does not contain RGB data
- **THEN** the system offers only `scientific-luminance` and renders the image using that mode

#### Scenario: Unsupported previously-selected mode is clamped
- **WHEN** the user previously selected `true-color` for an RGB-capable image and then opens a mono image
- **THEN** the system falls back to `scientific-luminance` for the mono image

### Requirement: True-color rendering uses RGB data and ignores colormaps
In `true-color` mode, the system SHALL render the image using RGB data such that:

- Raster sources SHALL render from decoded RGBA (or an equivalent RGB representation) without applying a colormap.
- Scientific RGB cube sources SHALL render a color composite from the R/G/B planes.
- The Viewer’s tone controls (e.g., brightness/contrast/output levels) SHALL apply to the rendered output.
- Colormap selection MUST NOT affect the `true-color` output.

#### Scenario: Colormap does not affect true-color output
- **WHEN** the user changes the colormap while viewing an image in `true-color` mode
- **THEN** the displayed colors remain unchanged because no colormap is applied

#### Scenario: RGB cube is composited as a color image
- **WHEN** the user opens a 3-plane scientific image that provides R/G/B channels and selects `true-color`
- **THEN** the system renders a color composite where differences between channels are visible

### Requirement: Scientific-luminance mode renders a scalar plane through stretch and colormap
In `scientific-luminance` mode, the system SHALL render a scalar plane through the existing stretch + colormap pipeline.

- For mono sources, the scalar plane SHALL be the decoded scientific pixels.
- For RGB-capable sources, the scalar plane SHALL be a deterministic luminance derived from RGB channels.

The system MUST apply the currently-selected stretch and colormap settings in `scientific-luminance` mode.

#### Scenario: Switching to scientific-luminance applies stretch and colormap
- **WHEN** the user switches from `true-color` to `scientific-luminance`
- **THEN** the image is re-rendered using the currently selected stretch and colormap settings

### Requirement: Viewer exposes a render mode toggle only when applicable
The Viewer screen SHALL expose a render mode toggle only when both `true-color` and `scientific-luminance` are supported for the current file.

Changing the toggle MUST switch render mode without modifying the underlying file content, and MUST trigger a re-render of the displayed image.

#### Scenario: Toggle is hidden for mono images
- **WHEN** the user opens an image that does not contain RGB data
- **THEN** the Viewer does not show the render mode toggle

#### Scenario: Toggle switches render mode for RGB-capable images
- **WHEN** the user selects `true-color` on an RGB-capable image
- **THEN** the Viewer re-renders using `true-color`

### Requirement: RGB cube navigation does not expose misleading frame controls in true-color mode
When an image is treated as an RGB cube and rendered in `true-color` mode, the system SHALL treat the image as a single frame for navigation controls.

The system MUST NOT show a frame selector that implies time-series navigation for the three RGB planes.

#### Scenario: Frame selector is disabled for RGB cube in true-color mode
- **WHEN** the user opens a 3-plane scientific cube and the Viewer renders it in `true-color` mode
- **THEN** the Viewer hides or disables the frame selector and renders a single composite image

### Requirement: Thumbnails for RGB-capable images follow the default render mode rules
When generating a thumbnail for an image with RGB data, the system SHALL use the same default render mode rules as the Viewer.

- Raster thumbnails SHALL reflect the `true-color` render.
- Scientific RGB cube thumbnails SHALL reflect a composited `true-color` render.

#### Scenario: RGB cube thumbnail is generated in color
- **WHEN** a thumbnail is generated for a scientific RGB cube image
- **THEN** the thumbnail displays a color composite rather than a single-channel grayscale render

### Requirement: Compare and Quick Look use the same render rules as Viewer
Any app surface that renders an image preview (including Compare and Quick Look) SHALL use the same render-mode defaulting and rendering rules as the Viewer.

#### Scenario: Compare view shows raster images in true color by default
- **WHEN** the user compares two raster images that contain RGB data
- **THEN** each image is rendered in `true-color` by default
