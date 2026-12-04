# Vendor app QA, December 2026

Scope: the vendor mobile app in `mobile/` (Expo 51, expo-router). Written from a code-level review; the app was not run on a device in this pass, so every "verified" below means checked in code, by `tsc` and by the unit tests, not by eye.

## The frame (one product look)

| Piece | Rule | Where |
| --- | --- | --- |
| Tokens | Page `#F6F8FC`, card `#FFFFFF`, hairline `#E3E8F0`, ink `#0B1B3A`, muted `#5B6B8C`, brand `#0057FB`, success `#16A34A`, error `#DC2626`. Radii 16 / 12 / 999. Spacing 4/8/12/16/24/32. No amber. A unit test fails on any raw hex outside the theme. | `src/theme/tokens.ts` (`Layout`, `Motion` added) |
| Screen | `ScreenShell`: safe-area top and bottom, `AppHeader`, 16 px gutter, 12 px gaps (`page.body` / `Layout`), pull-to-refresh (`onRefresh`, `refreshing`), keyboard avoiding, sticky footer with bottom inset, error boundary, 200 ms fade and rise on focus (none with reduce motion) | `src/components/ScreenShell.tsx` |
| Header | 56 px bar plus top inset, 1 px hairline, 44 px back button, right actions slot, `ConnectionChip`; Home keeps the Glow Ring store bar | `src/components/AppHeader.tsx` |
| Tab bar | 64 px plus bottom inset, 1 px top hairline, 5 tabs, active pill, hidden on focused task screens and while the keyboard is open | `src/components/MobileBottomNav.tsx` |
| Components | Button (primary 52 px, secondary, ghost, destructive, loading, disabled), Card, Row, Chip, Badge, Input, Select, EmptyState, ErrorState, Skeleton, Toast, ConnectionChip, SectionTitle | `src/ui/index.tsx` |
| Transitions | Stack: slide from right, 250 ms; session router and approved shell: fade; reduce motion: none | `src/ui/motion.ts`, the three `_layout.tsx` files |

The older per-feature kits (`features/money/ui`, `features/orders/ui`, `features/catalog/ui`, `features/onboarding/kit`) already draw from the same tokens and measurements, so screens look alike today. `src/ui` is the canonical set for new work; the new screens and the Not available yet card use it. Moving the rest over is a follow-up, not done here.

## Network

One client, `src/services/vendorApi/http.ts`: 12 s timeout; GETs retried twice with exponential backoff and jitter; 429 honours `Retry-After` (capped at 8 s); writes are never retried, except the presence heartbeat (`retry: true`). Every good GET is saved (memory and AsyncStorage, per account); when GlowVai cannot be reached the saved copy is returned, so Orders, Inventory, Earnings, Alerts and Profile keep their data. The header shows a small chip ("Saved data" or "Offline") instead of a red banner. A full-screen error appears only when nothing is saved. Polling already stops in the background (`features/orders/sync.ts`). The cache is wiped on sign-out.

## Routing

- Every literal route is checked against files by `tests/unit/routes.test.ts`. New tests: no orphan screens, every secondary screen maps to a tab, every secondary screen has a back button, every vendor screen is inside the frame, shared animations are set, no raw hex colours, native modules load lazily.
- Fixed: the seven "coming later" screens had no link into them; they are now listed under Profile, "More from GlowVai".
- Fixed: `product-request` had no tab section, so the wrong tab could light up.
- Android back: tab other than Home goes to Home, Home exits, a deeper screen goes back one screen, and a deeper screen opened with no history (notification, link) goes to its own tab.
- Session gating (unchanged, checked): signed out to sign in; not approved, suspended, paused or in review to the status screen; approved to Home; GlowVai unreachable shows a Retry card, never a blank screen.

## Push and location: never crash a screen

`expo-notifications` and `expo-location` are loaded with `require` inside try/catch when first needed. A build without the native module (the old APK that crashed Alerts with "Cannot find native module ExpoPushTokenManager") now opens Alerts normally; turning on updates says they are not available on this build. A unit test blocks top-level imports of both modules.

## Store location, pincodes, opening hours (parity with the website)

Profile now has rows for Set my store location, Delivery pincodes and Opening hours, each its own screen, saved with `PATCH /api/vendor/profile` (`coordinates`, `servicePincodes`, `operatingHours`). Location: explanation, permission, current position, coordinates plus Open in Maps, Save, saved state. A field the server marks locked (`lockedFields`) shows "Set by the GlowVai team" with a support button. Validation is in `features/profile/storeSettings.ts` with unit tests.

## Per-screen checklist

Legend: H header + back, S safe-area and margins (ScreenShell), St states (loading, empty, error, offline), B buttons wired, R routes, D real data only. The table comes from a code search and read-through of each screen (retry, refresh, loading, empty, back, route calls), not from running the app; treat it as a map for the on-device pass.

| Screen | H | S | St | B | R | D | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| index (session router) | n/a | yes | loading, slow, failed + Retry | yes | by vendor state | yes | own brand layout |
| login | own auth frame | yes | errors inline | yes | to `/` | yes | auth frame, not ScreenShell |
| register | own auth frame, back | yes | inline | yes | verify-email | yes | |
| verify-email | own auth frame | yes | inline | yes | to `/` | yes | |
| forgot-password | own auth frame, back | yes | inline | yes | login | yes | |
| otp | redirect | n/a | n/a | n/a | login | n/a | phone sign-in lives on login |
| step-a to step-d | seller frame, back | yes | draft saved, errors inline | yes | a to d, status | yes | |
| pending (status) | seller frame | yes | all application states | yes | by state | yes | |
| home | store bar + bell | yes | skeleton, empty, error, chip | yes | all tabs | yes | |
| orders | tab header | yes | skeleton, empty, error, chip | yes | detail | yes | |
| order-detail | back | yes | skeleton, error | yes | pack, pickup | yes | tab bar hidden (task screen) |
| pack-order | back | yes | skeleton, error | yes | pickup | yes | tab bar hidden |
| ready-pickup | back | yes | skeleton, error, refresh | yes | orders | yes | tab bar hidden |
| notifications | back | yes | skeleton, empty, error, refresh | yes | order detail | yes | push never crashes it now |
| catalog (Inventory) | tab header | yes | skeleton, empty, error, refresh | yes | add-sku, expiry, product-request | yes | |
| add-sku | back | yes | skeleton, empty, error | yes | catalog | yes | tab bar hidden |
| product-request | back | yes | skeleton, error, refresh | yes | catalog | yes | |
| expiry | back | yes | skeleton, empty | yes | catalog | yes | |
| earnings | tab header | yes | skeleton, empty, error, refresh | yes | payout-detail, tax-documents | yes | |
| payout-detail (Settlements) | back | yes | honest empty | yes | support | yes | no payouts yet |
| tax-documents | back | yes | honest empty | yes | support | yes | |
| bank-edit | back | yes | loading, error | yes | support | yes | read-only, changes via support |
| analytics | back | yes | skeleton, empty, error, refresh | yes | home | yes | |
| profile | tab header | yes | skeleton, error, refresh, chip | yes | all rows | yes | new location, pincodes, hours rows; More from GlowVai |
| store-location | back | yes | permission denied, no GPS, saved | yes | maps, support | yes | new |
| service-area | back | yes | skeleton, error, locked | yes | support | yes | new |
| opening-hours | back | yes | skeleton, error, locked | yes | support | yes | new |
| compliance | back | yes | loading, error | yes | support | yes | |
| security | back | yes | loading | yes | login | yes | |
| support | back | yes | loading, empty, error | yes | tickets | yes | |
| returns, reviews, promotions, recommended-skus, procurement, team, multi-store | back | yes | "Not available yet" card | Back (+ one action) | profile | none shown | one `ComingLater` component |

## Not done in this pass

- Not run on a device: layout, safe-area, animation feel and contrast were checked from code and tokens only.
- The four older UI kits are not merged into `src/ui` yet.
- Orders and Inventory lists are `ScrollView` plus `map`, not `FlatList` (a larger change to row state that needs on-device testing).
- Offline mode shows saved data for GETs; writes made offline fail with a clear message and are not queued.
