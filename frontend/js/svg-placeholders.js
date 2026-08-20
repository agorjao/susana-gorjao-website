/*
  svg-placeholders.js
  Reusable line-art SVG placeholders standing in for real product photography.
  All shapes use stroke="currentColor" with fill="none" (or minimal fill) so
  they automatically flip polarity with the black/white theme tokens applied
  to their container's `color` property. viewBox is a consistent 800x800 so
  grids line up regardless of category.
*/

const SVG_VIEWBOX = "0 0 800 800";

function svgWrap(inner, label) {
  return `<svg viewBox="${SVG_VIEWBOX}" role="img" aria-label="${label}" class="placeholder-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="1" y="1" width="798" height="798" fill="none" stroke="currentColor" stroke-opacity="0.08"/>
    ${inner}
  </svg>`;
}

const PlaceholderArt = {
  ring(label = "Line-art illustration of a ring") {
    return svgWrap(`
      <g fill="none" stroke="currentColor" stroke-width="3">
        <circle cx="400" cy="460" r="150" />
        <path d="M320 330 L400 200 L480 330 Z" stroke-linejoin="round" />
        <circle cx="400" cy="290" r="26" />
        <path d="M355 320 L400 260 L445 320" />
      </g>
    `, label);
  },
  ring2(label = "Line-art illustration of a ring, side angle") {
    return svgWrap(`
      <g fill="none" stroke="currentColor" stroke-width="3">
        <ellipse cx="400" cy="470" rx="150" ry="60" />
        <path d="M330 340 L400 210 L470 340 Z" stroke-linejoin="round" />
        <ellipse cx="400" cy="300" rx="24" ry="34" />
      </g>
    `, label);
  },
  necklace(label = "Line-art illustration of a necklace") {
    return svgWrap(`
      <g fill="none" stroke="currentColor" stroke-width="3">
        <path d="M180 180 C180 420 620 420 620 180" />
        <path d="M400 400 L400 480 L360 560 L440 560 Z" stroke-linejoin="round" />
        <circle cx="400" cy="400" r="14" />
      </g>
    `, label);
  },
  necklace2(label = "Line-art illustration of a necklace, draped") {
    return svgWrap(`
      <g fill="none" stroke="currentColor" stroke-width="3">
        <path d="M160 160 C220 400 340 470 400 470 C460 470 580 400 640 160" />
        <circle cx="400" cy="470" r="22" />
      </g>
    `, label);
  },
  earrings(label = "Line-art illustration of a pair of earrings") {
    return svgWrap(`
      <g fill="none" stroke="currentColor" stroke-width="3">
        <path d="M300 220 a30 30 0 1 1 0 1" />
        <path d="M300 250 L300 380 L270 460 L330 460 Z" stroke-linejoin="round" />
        <path d="M500 220 a30 30 0 1 1 0 1" />
        <path d="M500 250 L500 380 L470 460 L530 460 Z" stroke-linejoin="round" />
      </g>
    `, label);
  },
  earrings2(label = "Line-art illustration of earrings, closeup") {
    return svgWrap(`
      <g fill="none" stroke="currentColor" stroke-width="3">
        <circle cx="400" cy="260" r="34" />
        <path d="M400 294 L400 470" />
        <circle cx="400" cy="510" r="46" />
      </g>
    `, label);
  },
  bracelet(label = "Line-art illustration of a bracelet") {
    return svgWrap(`
      <g fill="none" stroke="currentColor" stroke-width="3">
        <ellipse cx="400" cy="400" rx="230" ry="120" />
        <ellipse cx="400" cy="400" rx="180" ry="80" stroke-opacity="0.4" />
        <circle cx="400" cy="280" r="10" />
        <circle cx="580" cy="400" r="10" />
        <circle cx="400" cy="520" r="10" />
        <circle cx="220" cy="400" r="10" />
      </g>
    `, label);
  },
  bracelet2(label = "Line-art illustration of a bracelet, worn") {
    return svgWrap(`
      <g fill="none" stroke="currentColor" stroke-width="3">
        <path d="M180 400 C180 300 620 300 620 400 C620 500 180 500 180 400 Z" />
        <path d="M240 350 L560 350 M240 450 L560 450" stroke-opacity="0.5" />
      </g>
    `, label);
  },
  custom(label = "Line-art illustration of a bespoke design sketch") {
    return svgWrap(`
      <g fill="none" stroke="currentColor" stroke-width="3">
        <path d="M200 550 L400 180 L600 550 Z" stroke-linejoin="round" />
        <path d="M280 400 L520 400 M330 470 L470 470" />
        <circle cx="400" cy="180" r="12" />
      </g>
    `, label);
  },
};

// category -> [primary art fn, secondary/"second angle" art fn]
const CATEGORY_ART = {
  rings: [PlaceholderArt.ring, PlaceholderArt.ring2],
  necklaces: [PlaceholderArt.necklace, PlaceholderArt.necklace2],
  earrings: [PlaceholderArt.earrings, PlaceholderArt.earrings2],
  bracelets: [PlaceholderArt.bracelet, PlaceholderArt.bracelet2],
  custom: [PlaceholderArt.custom, PlaceholderArt.ring2],
};

function productArt(category, angle = 0, label) {
  const pair = CATEGORY_ART[category] || CATEGORY_ART.rings;
  const fn = pair[angle] || pair[0];
  return fn(label);
}
