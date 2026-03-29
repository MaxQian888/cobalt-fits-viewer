# folder-aware-import Specification

## Purpose
Define import-time destination selection and optional source-folder preservation so folder and ZIP imports land in predictable File Group structures instead of always falling back to the root view.
## Requirements
### Requirement: User can choose an import destination folder

The system SHALL allow the user to choose a destination “Folder” (File Group) for an import operation. Successfully imported files SHALL be assigned to the chosen destination. If the destination is “root” (ungrouped), the system SHALL not create or modify File Group assignments for the imported files.

#### Scenario: Import to root (ungrouped)

- **WHEN** the user imports one or more files with destination set to root
- **THEN** the system SHALL import the files normally
- **THEN** the system SHALL leave the imported files ungrouped

#### Scenario: Import to an existing folder

- **WHEN** the user imports one or more files and selects an existing destination folder
- **THEN** the system SHALL assign each successfully imported file to that folder

#### Scenario: Skipped or failed entries are not assigned

- **WHEN** an import batch includes files that are skipped (duplicate/unsupported) or fail to import
- **THEN** the system SHALL NOT create File Group assignments for those skipped/failed entries

### Requirement: Folder and ZIP imports can preserve source folder structure

For folder and ZIP imports, the system SHALL provide a “preserve folder structure” option. When enabled, the system SHALL map source directories (relative to the chosen import root) into nested File Groups under the chosen destination root, and assign successfully imported files to the matching group.

#### Scenario: Preserve structure creates nested folders and assigns files

- **WHEN** the user imports a folder/ZIP with preserve structure enabled and the source contains subdirectories
- **THEN** the system SHALL create nested File Groups representing the relative directory path segments
- **THEN** the system SHALL assign each successfully imported file to the File Group matching its relative directory path

#### Scenario: Preserve structure disabled imports into destination root only

- **WHEN** the user imports a folder/ZIP with preserve structure disabled and selects a destination folder
- **THEN** the system SHALL assign successfully imported files directly to the destination folder
- **THEN** the system SHALL NOT create nested groups derived from source subdirectories

### Requirement: Structure preservation is bounded

When preserve structure is enabled, the system SHALL bound the number and depth of File Groups created during a single import. If the source folder structure exceeds those limits, the system SHALL flatten deeper paths into the nearest representable destination group while still importing files successfully.

#### Scenario: Excess depth is flattened

- **WHEN** a source folder’s relative directory path exceeds the configured maximum nesting depth
- **THEN** the system SHALL assign imported files to the deepest representable group on that path
- **THEN** the system SHALL NOT create groups beyond the maximum depth

#### Scenario: Excess group count is flattened

- **WHEN** preserving structure for an import would exceed the configured maximum number of groups to create
- **THEN** the system SHALL stop creating additional groups and assign remaining files to the closest available group

### Requirement: Import options are sticky

The system SHALL persist the last-used import destination and the last-used preserve-structure toggle state, and use them as defaults for subsequent imports of the same type.

#### Scenario: Destination persists across app restarts

- **WHEN** the user completes an import with a chosen destination folder
- **THEN** the system SHALL preselect that destination folder as the default for the next import after an app restart

#### Scenario: Preserve-structure toggle persists for folder/ZIP imports

- **WHEN** the user changes the preserve-structure toggle during a folder/ZIP import
- **THEN** the system SHALL default to that toggle state for the next folder/ZIP import

### Requirement: Destination is validated and falls back safely

Before starting an import that uses a stored default destination folder, the system SHALL validate that the destination still exists. If it does not exist, the system SHALL fall back to importing into root (ungrouped).

#### Scenario: Default destination folder was deleted

- **WHEN** the stored default destination folder no longer exists
- **THEN** the system SHALL import into root (ungrouped) unless the user selects a different destination
