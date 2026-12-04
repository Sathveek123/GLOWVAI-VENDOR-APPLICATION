/**
 * GlowVAI Vendor App — Production Blue & White Design Tokens
 * Single Source of Truth for Design System Colors, Typography & Spacing
 */

export const Colors = {
  // Brand Blue Tokens
  primary: '#0057FB',        // Royal Blue (Buttons, Active Tabs, Switches)
  primaryPressed: '#0046CC', // Pressed State Blue
  primaryLight: '#EEF4FF',   // Soft Blue Highlight (Selected Chips, Light Backings)
  primaryBorder: '#C7DAFE',  // Light Blue Borders
  storePin: '#0D9488',       // Map pin for a store (teal; rider pin is blue, customer pin is navy)

  // Canvas & Surfaces
  background: '#FFFFFF',     // Pure White Screen Background
  surface: '#F6F8FC',        // Flat page tint, same family as the vendor site
  card: '#FFFFFF',           // Crisp White Card Container
  canvas: '#F6F8FC',         // Flat page canvas behind white cards (same value as surface)
  border: '#E3E8F0',         // Hairline border
  borderStrong: '#CBD5E1',   // Secondary button outline, dividers that must stay visible

  // Typography Contrast (WCAG AA Compliant)
  textPrimary: '#0B1B3A',    // Ink (same as the vendor website)
  textSecondary: '#475569',  // Medium Slate Text
  textMuted: '#5B6B8C',      // Muted labels (5.6:1 on white, passes AA)
  textSubtle: '#5B6B8C',     // Helper text and placeholders (5.6:1 on white)
  inputBorder: '#8291A7',    // Input outline (3.2:1 on white, meets non-text contrast)
  textOnPrimary: '#FFFFFF',  // Text and icons on primary blue (5.6:1)
  onPrimaryMuted: 'rgba(255,255,255,0.85)', // Secondary text on a blue panel
  onPrimarySoft: 'rgba(255,255,255,0.16)',  // Tinted strip on a blue panel
  onPrimaryLine: 'rgba(255,255,255,0.28)',  // Divider on a blue panel

  // Disabled controls: readable text on a quiet grey (6.2:1)
  disabledBg: '#E2E8F0',
  disabledText: '#475569',

  // Status & Contextual Colors (Used strictly for functional status)
  success: '#16A34A',        // Green (Delivered, In Stock)
  successLight: '#F0FDF4',   // Green Tint
  successBorder: '#BBF7D0',
  successText: '#067647',    // Green text on white or green tint (AA)

  warning: '#475569',        // Neutral slate (no warm colours): cautions, timers
  warningLight: '#F1F5F9',   // Slate tint
  warningBorder: '#CBD5E1',
  warningText: '#334155',    // Slate text on slate tint (AA)

  danger: '#DC2626',         // Red (Cancel, Out of Stock, Rejection)
  dangerLight: '#FEF2F2',    // Red Tint
  dangerBorder: '#FCA5A5',
  dangerText: '#B42318',     // Red text on white or red tint (AA)

  // Order-state accents (cool colours only). Used through OrderStateStyle in src/features/orders/stateStyle.ts.
  indigo: '#4F46E5',         // Preparing
  indigoLight: '#EEF2FF',
  indigoBorder: '#C7D2FE',
  indigoText: '#3730A3',     // AA on indigoLight
  teal: '#0D9488',           // Packed, Ready for pickup
  tealLight: '#F0FDFA',
  tealBorder: '#99F6E4',
  tealText: '#0F766E',       // AA on tealLight
  slate: '#64748B',          // Declined, Expired, pending steps
  slateLight: '#F1F5F9',
  slateBorder: '#CBD5E1',
  slateText: '#475569',      // AA on slateLight

  infoText: '#1E3A8A',       // Blue text on primary tint (AA)

  // Scrim behind sheets and dialogs
  overlay: 'rgba(11, 27, 58, 0.45)',

  // Bin Coordinate Pill (Dark Store Warehouse Bins)
  binBg: '#EEF4FF',
  binText: '#0057FB',
  binBorder: '#C7DAFE',
};

/** Light tints and AA text colours of the order states (same hexes as the vendor website). Read through OrderStateStyles. */
export const StateTones = {
  blueText: '#0B3B8F',
  offerBg: '#EEF4FF',
  preparingBg: '#E8ECFF',
  preparingText: '#3730A3',
  preparingTint: '#EEF0FF',
  packedBg: '#E0F5F4',
  packedText: '#0F5F5C',
  packedTint: '#E8F7F6',
  riderBg: '#DCEBFF',
  riderTint: '#EAF2FF',
  deliveredText: '#136C3A',
  deliveredBg: '#E7F7EE',
  deliveredTint: '#EAF8F0',
  cancelledText: '#9B2418',
  cancelledBg: '#FDE8E6',
  cancelledTint: '#FEF0EE',
  slateBg: '#EEF1F6',
  overdueText: '#B42318',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const BorderRadii = {
  input: 12,
  button: 12,
  card: 16,
  sheet: 16,
  pill: 999,
};

/** Very soft card shadow used on white cards over the canvas. */
export const Shadows = {
  card: {
    shadowColor: '#0B1B3A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 2,
    elevation: 0,
  },
  raised: {
    shadowColor: '#0B1B3A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
} as const;

/** Layout breakpoints shared by the shell and screens. */
export const Breakpoints = {
  /** Below this width the layout is a phone layout. */
  tablet: 600,
  /** At or above this width the vendor shell shows the left sidebar instead of bottom tabs. */
  desktop: 1024,
} as const;

/** Page frame measurements shared by every screen (ScreenShell, AppHeader, tab bar). */
export const Layout = {
  gutter: 16,
  gap: 12,
  headerBar: 56,
  tabBar: 64,
  touch: 44,
  buttonHeight: 52,
  hairline: 1,
} as const;

/** Motion shared by navigators and small transitions. */
export const Motion = {
  screen: 250,
  fast: 150,
} as const;

export const Typography = {
  fontFamily: 'Roboto_400Regular',
  sizes: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 22,
    xxl: 28,
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
};

export default {
  Colors,
  Spacing,
  BorderRadii,
  Shadows,
  Breakpoints,
  Typography,
  Layout,
  Motion,
};
