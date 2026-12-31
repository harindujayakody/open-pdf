# OpenPDF brand

The supplied OpenPDF brand kit is the source for the mark, launcher icons and splash artwork in this repository. The mark combines a circular form with a folded page. Use the supplied SVG paths rather than redrawing the mark.

## Assets

| Asset | Location |
| --- | --- |
| Horizontal lockup | [openpdf-lockup-horizontal.svg](assets/brand/logos/openpdf-lockup-horizontal.svg) |
| Reversed lockup | [openpdf-lockup-reversed.svg](assets/brand/logos/openpdf-lockup-reversed.svg) |
| Mark | [openpdf-mark.svg](assets/brand/logos/openpdf-mark.svg) and [public/mark.svg](public/mark.svg) |
| iOS icon master | [openpdf-icon-1024.png](assets/brand/app-icons/openpdf-icon-1024.png) |
| Splash masters | [Light](assets/brand/splash/openpdf-splash-light.svg) and [dark](assets/brand/splash/openpdf-splash-dark.svg) |
| Android launcher | `android/app/src/main/res/mipmap-*` and `drawable/ic_openpdf_*.xml` |

The README uses the horizontal lockup. The app header uses the mark with live text. Android includes adaptive and monochrome launcher layers. iOS uses the supplied 1024-pixel icon. The web launch screen uses the supplied splash illustrations. Native splash bitmaps are generated from the two SVG masters with `node assets.mjs`; the browser-based renderer preserves the image proportions and crops the edges on different aspect ratios.

## Color and type

| Token | Value | Use |
| --- | --- | --- |
| Inspire green | `#3DA639` | Primary accent and mark |
| Forest | `#1E531D` | Mark detail |
| Mint | `#E6F5E6` | Brand icon and light splash background |
| Deep ink | `#163321` | Light lockup |
| White | `#FFFFFF` | Light app background |
| Black | `#000000` | AMOLED app background |
| Dark splash | `#102A1A` | Supplied dark splash background |

The interface uses Poppins for headings and Inter for body text. The supplied logo wordmark is outlined and does not depend on installed fonts. The brand kit includes Inter font files and their OFL license. The app uses the npm font packages.

Keep clear space around the mark, preserve its proportions and select the reversed lockup on dark backgrounds. Check the supplied brand guidelines before creating new assets. Native launcher masks and splash placement vary by platform.
