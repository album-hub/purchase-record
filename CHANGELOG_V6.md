# Fansign Manager V6.0

## V6.2.1 — Single-Order Marketplace Link

- Added marketplace-link entry and one-tap copy actions to single orders in the Ready-to-Ship workspace.
- Saving a link also marks the marketplace step as complete and keeps the URL in local/cloud data and JSON backups.

## V6.2.0 — Packing & Ready-to-Ship Workspace

- Added editable album versions without changing the existing album type field.
- Added a standalone batch editor that lets users manually select any channel orders and update their album version together.
- New channel orders still suggest the latest version used by the same artist, batch, and album type.
- Added a Ready-to-Ship portal containing single orders and buyer bundles after marketplace creation.
- Added live pending-packing totals grouped by artist/version and benefit source, using a default 1:1 benefit ratio.
- Added packed/unpacked controls; packed quantities are immediately removed from the pending summary.
- Shipped orders automatically leave the workspace while remaining available in the original archive flow.

## V6.1.5 — Buyer Bundle Action Layout

- Placed the marketplace, ordered, and shipped controls in one row.
- Added three equal-width rectangular buttons with compact progress labels.
- Kept the three-button layout usable on narrow mobile screens.

## V6.1.4 — Buyer Bundle Order Control

- Added a unified ordered-status control to buyer bundles.
- The action marks or unmarks the ordered step on every original order in the bundle.
- Buyer bundles now show marketplace, ordered, and shipped progress together.

## V6.1.3 — Buyer Bundle Marketplace Control

- Added a unified marketplace status control to buyer bundles.
- The action marks or unmarks the marketplace step on every original order in the bundle.
- Added marketplace progress beside the existing unified shipping progress.

## V6.1.2 — Buyer Bundle Notes

- Added an optional note when creating a buyer bundle.
- Added quick add/edit note controls to active and archived bundle cards.
- Bundle searches now include note text, and old data is normalized safely.

## V6.1.1 — Arrival Reminder Quick Bundle

- Added a quick bundle action beside eligible all-arrived reminders.
- Prefills the buyer, bundle name, and every available order for the same artist.
- Excludes orders that already have a marketplace step completed or belong to a bundle with a marketplace URL.

## V6.1 — Account & Cloud Sync

- Added Supabase Email/Password registration, login, logout, and persistent sessions.
- Added one JSONB cloud snapshot per authenticated user with strict Row Level Security.
- Kept localStorage as the immediate offline cache and all existing JSON backup/restore tools.
- Added first-login local-data migration, explicit cloud/local conflict choices, versioned writes, Realtime updates, polling fallback, and debounced auto-sync.
- Added a Sunrise-compatible Account & Sync section in Settings.
- Kept Theme custom images and Music state device-local so existing UI and playback behavior are not overwritten.

## Dashboard
- Rebuilt the home dashboard with a Notion × Spotify × iOS visual direction.
- Added time-aware greeting, date, live order summary, clearer hierarchy, and responsive quick actions.
- Preserved every existing dashboard statistic and action.
- Updated cards, navigation, modals, colors, spacing, and responsive behavior with a soft lavender design system.

## Music system
- Added a fixed, collapsible mini player with cover, title, artist, previous, play/pause, next, progress, and volume controls.
- Added an expandable music library and recently played list.
- Added list loop, single-track loop, and shuffle playback modes.
- Added autoplay preference with browser-policy fallback messaging.
- Persisted volume, mode, selected track, progress, autoplay, collapsed state, and recent tracks in a separate LocalStorage key.
- Added `js/music-player.js` as an isolated module.
- Added `assets/music.json` as the only music catalog source.

## Compatibility
- Kept the existing order LocalStorage key and schema unchanged.
- No Theme Store, remote theme downloader, Welcome Voice, or pack installer was added.

## Sunrise UI
- Added a shared black, rose-gold and sunrise visual system across Home, Channel Orders, Buyer Orders, Search, Settings, dialogs and the music library.
- Added a responsive six-member artwork rail in the order Sowon, Yerin, Eunha, Yuju, SinB and Umji.
- Bundled the six user-provided GFRIEND C:ON portraits as the Sunrise Theme defaults while preserving the in-app replacement controls.
- Added `assets/theme/sunrise/theme.json` as the source of truth for logo, background, member artwork, default music cover and color tokens.
- Added `js/theme-loader.js` with theme-token application and future folder-based theme activation.
- Added per-member image replacement, immediate preview and reset controls in Settings.
- Stored resized custom member images as WebP Blobs in IndexedDB instead of embedding Base64 in source code or order data.
- Made the music player default to collapsed on first use at phone widths while preserving explicit user preference.
