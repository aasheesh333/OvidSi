// What the CSS of a layout may use. Both lists are allow-lists: a new property or function is added here once it has
// been looked at. Names come without the -webkit- prefix.

const words = (text) => new Set(text.trim().split(/\s+/));
const sides = ['', '-top', '-right', '-bottom', '-left', '-block', '-block-start', '-block-end', '-inline', '-inline-start', '-inline-end'];
const corners = ['', '-top-left', '-top-right', '-bottom-left', '-bottom-right', '-start-start', '-start-end', '-end-start', '-end-end'];
const each = (before, middle, after = '') => middle.map((part) => `${before}${part}${after}`);

export const PROPERTIES = new Set([
  ...each('margin', sides), ...each('padding', sides), ...each('inset', ['', '-block', '-block-start', '-block-end', '-inline', '-inline-start', '-inline-end']),
  ...each('border', sides), ...each('border', sides, '-width'), ...each('border', sides, '-style'), ...each('border', sides, '-color'), ...each('border', corners, '-radius'),
  ...words(`display position top right bottom left float clear z-index isolation visibility overflow overflow-x overflow-y overflow-clip-margin overflow-wrap word-break
    word-wrap box-sizing width height min-width min-height max-width max-height inline-size block-size min-inline-size min-block-size max-inline-size
    max-block-size aspect-ratio object-fit object-position vertical-align contain content-visibility contain-intrinsic-size container container-type container-name
    flex flex-grow flex-shrink flex-basis flex-direction flex-wrap flex-flow order gap row-gap column-gap justify-content justify-items justify-self align-content
    align-items align-self place-content place-items place-self grid grid-area grid-row grid-row-start grid-row-end grid-column grid-column-start grid-column-end
    grid-template grid-template-areas grid-template-rows grid-template-columns grid-auto-rows grid-auto-columns grid-auto-flow
    columns column-count column-width column-rule column-rule-width column-rule-style column-rule-color column-span column-fill break-inside break-before break-after orphans widows
    border-collapse border-spacing border-image border-image-source border-image-slice border-image-width border-image-outset border-image-repeat corner-shape
    outline outline-width outline-style outline-color outline-offset box-shadow opacity
    background background-color background-image background-position background-position-x background-position-y background-size background-repeat background-attachment
    background-origin background-clip background-blend-mode mix-blend-mode filter backdrop-filter
    mask mask-image mask-position mask-size mask-repeat mask-origin mask-clip mask-composite mask-mode mask-border clip-path shape-outside shape-margin shape-image-threshold
    transform transform-origin transform-style transform-box translate rotate scale perspective perspective-origin backface-visibility will-change
    offset offset-path offset-distance offset-rotate offset-anchor offset-position
    transition transition-property transition-duration transition-delay transition-timing-function transition-behavior
    animation animation-name animation-duration animation-delay animation-timing-function animation-iteration-count animation-direction animation-fill-mode
    animation-play-state animation-composition animation-timeline animation-range animation-range-start animation-range-end view-timeline view-timeline-name
    view-timeline-axis view-timeline-inset scroll-timeline scroll-timeline-name scroll-timeline-axis timeline-scope
    color color-scheme accent-color font font-family font-size font-size-adjust font-weight font-style font-stretch font-variant font-variant-caps font-variant-numeric
    font-variant-ligatures font-variant-alternates font-variant-east-asian font-variant-position font-feature-settings font-variation-settings font-kerning
    font-optical-sizing font-synthesis line-height letter-spacing word-spacing text-align text-align-last text-indent text-transform text-wrap text-wrap-style text-wrap-mode
    text-overflow text-decoration text-decoration-line text-decoration-style text-decoration-color text-decoration-thickness text-decoration-skip-ink
    text-underline-offset text-underline-position text-shadow text-emphasis text-emphasis-style text-emphasis-color text-emphasis-position text-orientation text-justify
    text-rendering text-box text-box-trim text-box-edge text-stroke text-stroke-width text-stroke-color text-fill-color text-combine-upright text-size-adjust
    writing-mode direction unicode-bidi white-space white-space-collapse hyphens hyphenate-character line-break line-clamp box-orient box-decoration-break tab-size quotes content
    counter-reset counter-increment counter-set initial-letter hanging-punctuation font-smoothing
    list-style list-style-type list-style-position cursor pointer-events user-select touch-action appearance resize caret-color tap-highlight-color
    scroll-snap-type scroll-snap-align scroll-snap-stop scroll-margin scroll-margin-top scroll-margin-bottom scroll-margin-left scroll-margin-right
    scroll-padding scroll-padding-left scroll-padding-right scroll-padding-top scroll-padding-bottom scroll-behavior overscroll-behavior overscroll-behavior-x overscroll-behavior-y
    scrollbar-width scrollbar-color scrollbar-gutter interpolate-size image-rendering
    fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-miterlimit paint-order
    vector-effect stop-color stop-opacity text-anchor dominant-baseline clip-rule shape-rendering d cx cy r rx ry x y`),
]);

export const FUNCTIONS = words(`var env attr calc min max clamp round mod rem abs sign sin cos tan asin acos atan atan2 pow sqrt hypot log exp
  rgb rgba hsl hsla hwb lab lch oklab oklch color color-mix light-dark
  linear-gradient radial-gradient conic-gradient repeating-linear-gradient repeating-radial-gradient repeating-conic-gradient
  translate translatex translatey translatez translate3d rotate rotatex rotatey rotatez rotate3d scale scalex scaley scalez scale3d skew skewx skewy matrix matrix3d perspective
  blur brightness contrast drop-shadow grayscale hue-rotate invert opacity saturate sepia
  cubic-bezier steps linear circle ellipse inset polygon path shape xywh rect superellipse ray minmax repeat fit-content counter counters
  scroll view stylistic styleset swash ornaments annotation character-variant sibling-index sibling-count`);

export const PSEUDO = words(`root hover active focus focus-visible focus-within first-child last-child only-child first-of-type last-of-type only-of-type
  nth-child nth-last-child nth-of-type nth-last-of-type not is where has empty checked disabled enabled placeholder-shown target open link visited lang dir
  before after marker placeholder selection first-line first-letter details-content -webkit-details-marker -webkit-scrollbar`);

/** Words of the animation shorthand that are not the name of an animation. */
export const ANIMATION_WORDS = words(`none initial inherit unset revert revert-layer auto infinite normal reverse alternate alternate-reverse forwards backwards both running paused
  linear ease ease-in ease-out ease-in-out step-start step-end replace add accumulate`);

/** Elements that only the ready components contain. */
export const COMPONENT_ELEMENTS = words('button input textarea label form fieldset legend output canvas img');
