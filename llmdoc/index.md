# Cobalt FITS Viewer Documentation

Welcome to the Cobalt FITS Viewer documentation. This site covers the architecture, APIs, and workflows of a cross-platform FITS file viewer and astronomical image processor built with React Native and Expo.

## Overview

- [Project Overview](overview/project-overview.md) — Identity, tech stack, key modules, and data models
- [Core Viewing Overview](overview/core-viewing-overview.md) — FITS parsing, GPU rendering, and gallery management
- [Infrastructure Overview](overview/infrastructure-overview.md) — Stores, routing, and i18n infrastructure
- [Processing Overview](overview/processing-overview.md) — Image stacking, conversion, and astrometry
- [Utilities Overview](overview/utilities-overview.md) — Shared utilities and helpers

## Architecture

- [App Routing](architecture/app-routing.md) — Expo Router file-based routing and navigation structure
- [Core Viewing Architecture](architecture/core-viewing-architecture.md) — FITS layer, viewer layer, and gallery layer
- [FITS Module](architecture/fits-module.md) — FITS file parsing, metadata, and writing
- [Viewer Module](architecture/viewer-module.md) — GPU-accelerated image rendering and interaction
- [Stacking Module](architecture/stacking-module.md) — Image alignment, calibration, and stacking algorithms
- [Gallery & Albums](architecture/gallery-albums.md) — Album management, smart rules, and thumbnail caching
- [Target Management](architecture/target-management.md) — Observation target tracking and coordinate handling
- [Sessions Module](architecture/sessions-module.md) — Observation session logging and calendar integration
- [Astrometry Module](architecture/astrometry-module.md) — Plate solving via Astrometry.net and WCS export
- [Infrastructure Architecture](architecture/infrastructure-architecture.md) — State management, routing, and i18n patterns
- [Processing Architecture](architecture/processing-architecture.md) — Target, session, stacking, and astrometry subsystems
- [Utilities Architecture](architecture/utilities-architecture.md) — Shared utilities and pixel math

## How-To Guides

- [Add a New Screen](how-to/add-new-screen.md) — Step-by-step guide for adding routes with Expo Router
- [Add a Translation](how-to/add-translation.md) — Adding new languages and translation keys
- [Add a FITS Feature](how-to/add-fits-feature.md) — Extending FITS parsing or viewer capabilities
- [View a FITS Image](how-to/view-fits-image.md) — Using the viewer with stretch, colormap, and overlays
- [Manage the Gallery](how-to/manage-gallery.md) — Albums, smart rules, batch operations
- [Convert Images](how-to/convert-images.md) — Format conversion and batch processing
- [Set Up Backup](how-to/setup-backup.md) — Cloud backup configuration
- [Stack Images](how-to/stack-images.md) — Frame selection, calibration, and stacking workflows
- [Manage Observations](how-to/manage-observations.md) — Targets, sessions, and observation planning

## Reference

- [Data Models](reference/data-models.md) — Core entity definitions and relationships
- [FITS Data Models](reference/fits-data-models.md) — FITS-specific types and metadata structures
- [Observation Data Models](reference/observation-data-models.md) — Target, session, and plan data models
- [State Management](reference/state-management.md) — Zustand store catalog and patterns
- [i18n Keys](reference/i18n-keys.md) — Translation key reference and naming conventions
- [Export Formats](reference/export-formats.md) — Supported import/export formats and conventions
- [Coding Conventions](reference/coding-conventions.md) — TypeScript, ESLint, and Prettier configuration
- [Git Conventions](reference/git-conventions.md) — Commit conventions, branch naming, and CI workflow
