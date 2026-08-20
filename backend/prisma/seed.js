// This script fills the empty database tables with real starter content —
// the same product/service catalog already used on the static site
// (../1st website demo/js/data.js) — so the API has real data to serve.
// Run it with: npm run seed

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const CATEGORY_MAP = {
  rings: "RING",
  necklaces: "NECKLACE",
  earrings: "EARRING",
  bracelets: "BRACELET",
  custom: "CUSTOM",
};

const PRODUCTS = [
  { slug: "solene-solitaire-ring", name: "Solène Solitaire Ring", category: "rings", material: "18k Yellow Gold", gemstone: "Old European Cut Diamond, 0.92ct", price: 8200, sizes: ["4", "5", "6", "7", "8"], availability: "in-stock", isNew: false, oneOfKind: true,
    description: "A single old European cut diamond set high above a knife-edge band, cast in warm 18k yellow gold. Hand-finished in our atelier, this piece favours quiet presence over spectacle.",
    care: "Store separately in a soft pouch to prevent surface abrasion. Remove before swimming, exercising, or applying lotion. Have prongs inspected annually." },
  { slug: "veil-pave-band", name: "Veil Pavé Band", category: "rings", material: "Platinum", gemstone: "42 Pavé Diamonds, 0.38ct total", price: 3400, sizes: ["4", "5", "6", "7", "8", "9"], availability: "in-stock", isNew: true, oneOfKind: false,
    description: "A slender platinum band set edge to edge with pavé diamonds — a quiet line of light designed to sit flush against a solitaire or stand alone.",
    care: "Clean with warm water and a soft brush. Avoid chlorine exposure, which can dull platinum's surface over time." },
  { slug: "obsidian-signet", name: "Obsidian Signet", category: "rings", material: "Blackened Sterling Silver", gemstone: "None", price: 1250, sizes: ["6", "7", "8", "9", "10", "11"], availability: "in-stock", isNew: false, oneOfKind: false,
    description: "A modern signet with a matte blackened finish and a bare, engravable face — built for a monogram, a symbol, or nothing at all.",
    care: "Polish gently with a microfiber cloth. The blackened finish will soften with wear, developing a lived-in patina many clients prefer." },
  { slug: "meridian-eternity-band", name: "Meridian Eternity Band", category: "rings", material: "18k White Gold", gemstone: "Round Brilliant Diamonds, 1.1ct total", price: 4600, sizes: ["4", "5", "6", "7", "8"], availability: "made-to-order", isNew: false, oneOfKind: false,
    description: "Diamonds set continuously around the band in a channel setting, worn alone or stacked. Made to order in four to six weeks.",
    care: "Have the setting checked every 12 months. Remove before manual labour or heavy lifting." },
  { slug: "hollow-form-ring", name: "Hollow Form Ring", category: "rings", material: "Recycled 14k Gold", gemstone: "None", price: 1980, sizes: ["5", "6", "7", "8"], availability: "sold-out", isNew: false, oneOfKind: true,
    description: "A sculptural, architectural band with a hollow-formed silhouette, cast from 100% recycled gold. One of one — once sold, this exact form will not be repeated.",
    care: "Avoid impact against hard surfaces; the hollow construction is durable but not indestructible." },
  { slug: "low-tide-necklace", name: "Low Tide Necklace", category: "necklaces", material: "18k Yellow Gold", gemstone: "Tahitian Pearl", price: 2650, sizes: ["16in", "18in", "20in"], availability: "in-stock", isNew: true, oneOfKind: false,
    description: "A single Tahitian pearl suspended from a fine cable chain, weighted to sit just below the collarbone.",
    care: "Wipe pearls with a dry soft cloth after wear. Avoid perfume and hairspray contact." },
  { slug: "column-pendant", name: "Column Pendant", category: "necklaces", material: "Sterling Silver", gemstone: "None", price: 640, sizes: ["16in", "18in"], availability: "in-stock", isNew: false, oneOfKind: false,
    description: "A slim vertical bar pendant, hand-forged and hammer-finished, on a fine box chain.",
    care: "Store flat to avoid tangling. Polish occasionally with a silver cloth." },
  { slug: "constellation-layer-chain", name: "Constellation Layer Chain", category: "necklaces", material: "14k Rose Gold", gemstone: "Scattered Diamonds, 0.14ct total", price: 2100, sizes: ["16in", "18in", "20in"], availability: "in-stock", isNew: false, oneOfKind: false,
    description: "Diamonds scattered irregularly along a fine rose gold chain, designed to be layered with the Low Tide or worn alone.",
    care: "Fasten before removing to prevent tangling of the fine chain." },
  { slug: "sculpted-collar", name: "Sculpted Collar", category: "necklaces", material: "18k Yellow Gold Vermeil", gemstone: "None", price: 1450, sizes: ["One Size"], availability: "made-to-order", isNew: false, oneOfKind: false,
    description: "A structured collar that follows the curve of the neck, hand-shaped over a wooden form and finished by hand.",
    care: "Vermeil finishes are delicate; avoid prolonged water or friction exposure to preserve the gold layer." },
  { slug: "archive-locket", name: "Archive Locket", category: "necklaces", material: "Sterling Silver", gemstone: "None", price: 890, sizes: ["18in", "20in"], availability: "sold-out", isNew: false, oneOfKind: true,
    description: "A hand-engraved oval locket, opening to hold two small portraits. One of one, from our first archive collection.",
    care: "Open and close gently at the hinge. Avoid over-polishing engraved surfaces." },
  { slug: "cascade-drop-earrings", name: "Cascade Drop Earrings", category: "earrings", material: "18k Yellow Gold", gemstone: "Briolette Diamonds, 1.4ct total", price: 6200, sizes: ["One Size"], availability: "in-stock", isNew: true, oneOfKind: false,
    description: "Three briolette diamonds cascading from a hidden gallery, catching light with every turn of the head.",
    care: "Remove before sleeping. Store in individual compartments to prevent the drops from tangling." },
  { slug: "orbit-huggie", name: "Orbit Huggie", category: "earrings", material: "14k White Gold", gemstone: "Pavé Diamonds, 0.2ct total", price: 980, sizes: ["One Size"], availability: "in-stock", isNew: false, oneOfKind: false,
    description: "A close-fitting huggie hoop lined with pavé diamonds along the outer edge.",
    care: "Clean with warm soapy water and a soft brush; dry thoroughly before storing." },
  { slug: "flat-disc-studs", name: "Flat Disc Studs", category: "earrings", material: "Sterling Silver", gemstone: "None", price: 210, sizes: ["One Size"], availability: "in-stock", isNew: false, oneOfKind: false,
    description: "A brushed-finish flat disc stud, minimal and architectural, for everyday wear.",
    care: "Polish gently with a silver cloth to maintain the brushed finish's contrast." },
  { slug: "arch-chandelier", name: "Arch Chandelier Earrings", category: "earrings", material: "18k White Gold", gemstone: "Marquise Diamonds, 2.1ct total", price: 11400, sizes: ["One Size"], availability: "made-to-order", isNew: false, oneOfKind: false,
    description: "An architectural chandelier silhouette built from graduated marquise diamonds. Made to order for events and occasion wear.",
    care: "Have prongs checked before each formal wear. Store flat in a padded case." },
  { slug: "single-bar-threader", name: "Single Bar Threader", category: "earrings", material: "14k Yellow Gold", gemstone: "None", price: 320, sizes: ["One Size"], availability: "in-stock", isNew: false, oneOfKind: false,
    description: "A minimal bar threader that sits flush along the earlobe, worn singly or as a pair.",
    care: "Thread gently to avoid bending the fine wire." },
  { slug: "linear-cuff", name: "Linear Cuff", category: "bracelets", material: "Sterling Silver", gemstone: "None", price: 540, sizes: ["S/M", "M/L"], availability: "in-stock", isNew: false, oneOfKind: false,
    description: "An open cuff with a hand-hammered linear texture, adjustable to fit most wrists.",
    care: "Reshape gently by hand if needed; avoid repeated bending at the same point." },
  { slug: "tennis-line-bracelet", name: "Tennis Line Bracelet", category: "bracelets", material: "18k White Gold", gemstone: "Round Brilliant Diamonds, 3.2ct total", price: 14800, sizes: ["6.5in", "7in", "7.5in"], availability: "in-stock", isNew: true, oneOfKind: false,
    description: "A continuous line of round brilliant diamonds in a classic four-prong setting, updated with a low, close-to-skin profile.",
    care: "Have the clasp and prongs inspected every 12 months. Remove before contact sports." },
  { slug: "knot-bangle", name: "Knot Bangle", category: "bracelets", material: "14k Rose Gold", gemstone: "None", price: 1680, sizes: ["S", "M", "L"], availability: "made-to-order", isNew: false, oneOfKind: false,
    description: "A solid bangle with a sculpted knot motif at the front, cast and hand-polished to a soft satin finish.",
    care: "Slide on and off gently at the widest point of the hand." },
  { slug: "woven-mesh-bracelet", name: "Woven Mesh Bracelet", category: "bracelets", material: "Sterling Silver", gemstone: "None", price: 760, sizes: ["One Size"], availability: "sold-out", isNew: false, oneOfKind: true,
    description: "A fluid, fabric-like woven mesh chain that drapes rather than sits. One of one, hand-woven over eleven hours.",
    care: "Avoid pulling on individual links; store coiled flat." },
  { slug: "bespoke-heirloom-remount", name: "Bespoke Heirloom Remount", category: "custom", material: "Client's Choice", gemstone: "Client's Stone", price: 0, sizes: ["Consultation Required"], availability: "made-to-order", isNew: false, oneOfKind: true,
    description: "Bring an inherited stone or an outdated setting to your consultation, and we will design a new setting around it — a bridge between generations.",
    care: "Care instructions provided individually upon completion, based on final materials chosen." },
  { slug: "custom-engagement-commission", name: "Custom Engagement Commission", category: "custom", material: "Client's Choice", gemstone: "Client's Choice", price: 0, sizes: ["Consultation Required"], availability: "made-to-order", isNew: false, oneOfKind: true,
    description: "A fully bespoke engagement ring, designed from a first sketch through to a finished piece over a series of fittings.",
    care: "Care instructions provided individually upon completion, based on final materials chosen." },
  { slug: "sketch-to-setting-pendant", name: "Sketch-to-Setting Pendant", category: "custom", material: "Client's Choice", gemstone: "Optional", price: 0, sizes: ["Consultation Required"], availability: "made-to-order", isNew: false, oneOfKind: true,
    description: "A commissioned pendant built from your own sketch or reference, refined together across two design rounds.",
    care: "Care instructions provided individually upon completion, based on final materials chosen." },
];

const SERVICES = [
  { slug: "design-consultation", name: "Custom Design Consultation", description: "A seated, one-on-one conversation about materials, stones, and form before any sketch is made — the starting point for every bespoke commission.", durationMinutes: 60, durationLabel: "60 min", startingPrice: 150, requiresDeposit: false },
  { slug: "resizing", name: "Ring Resizing", description: "Precise resizing up or down, carried out in-house by our bench jewellers with minimal disruption to the original setting.", durationMinutes: 45, durationLabel: "3–5 business days", startingPrice: 85, requiresDeposit: false },
  { slug: "repairs", name: "Repairs & Restoration", description: "Prong retipping, clasp replacement, chain repair, and structural restoration for both our pieces and outside heirlooms.", durationMinutes: 30, durationLabel: "Varies", startingPrice: 60, requiresDeposit: false },
  { slug: "engraving", name: "Hand Engraving", description: "Personal inscriptions, monograms, and symbols engraved by hand inside bands, on pendant backs, or along cuffs.", durationMinutes: 30, durationLabel: "30 min", startingPrice: 45, requiresDeposit: false },
  { slug: "appraisals", name: "Appraisals", description: "Written appraisals for insurance, estate, or resale purposes, prepared by a certified in-house gemologist.", durationMinutes: 45, durationLabel: "45 min", startingPrice: 120, requiresDeposit: false },
  { slug: "bespoke-commissions", name: "Bespoke Commissions", description: "A full commission process from first sketch to finished piece, typically spanning three fittings over six to ten weeks.", durationMinutes: 90, durationLabel: "6–10 weeks", startingPrice: 2500, requiresDeposit: true, depositAmount: 500 },
];

const CONTENT_BLOCKS = [
  { key: "home.hero.headline", type: "TEXT", value: "Jewellery, made deliberately." },
  { key: "home.hero.sub", type: "TEXT", value: "Independent atelier pieces, designed and finished by hand — one setting, one stone, one client at a time." },
  { key: "home.story.teaser", type: "TEXT", value: "We started with a single bench, a loupe, and a conviction that jewellery should be made slowly. A decade on, the studio has grown but the method has not: every piece still passes through the same hands that first shaped it." },
  { key: "about.intro", type: "TEXT", value: "The studio began in a converted garage with one workbench, borrowed tools, and a stubborn belief that jewellery deserved more patience than the industry usually affords it. What follows is the short version of a much longer story." },
  { key: "about.philosophy", type: "TEXT", value: "We do not chase trend cycles. Each collection begins from a material or a technique — a way of setting a stone, a forgotten casting method — and is allowed to take as long as it needs. Nothing leaves the bench until it has been worn, adjusted, and worn again." },
  {
    key: "about.milestones",
    type: "JSON",
    value: JSON.stringify([
      { year: "2014", event: "First bench set up in a converted garage; first commission completed for a family friend." },
      { year: "2016", event: "Studio relocates to a small storefront; first line of ready-to-wear pieces introduced." },
      { year: "2018", event: "Bespoke commission program formalised, with a three-fitting process still used today." },
      { year: "2020", event: "Studio commits to 100% recycled precious metals across all new production." },
      { year: "2022", event: "Second bench jeweller joins; appraisal and repair services added in-house." },
      { year: "2025", event: "Atelier expands to its current location; archive collection launched to preserve one-of-one pieces." },
    ]),
  },
];

// Rough per-size stock, just enough for realistic Add to Cart / Sold Out demo behaviour.
function stockForAvailability(availability) {
  if (availability === "sold-out") return 0;
  if (availability === "made-to-order") return 0; // unlimited/made on demand, not counted
  return 3;
}

async function main() {
  console.log("Seeding admin + demo customer accounts...");
  const adminPasswordHash = await bcrypt.hash("AdminDemo123!", 10);
  const customerPasswordHash = await bcrypt.hash("CustomerDemo123!", 10);

  await prisma.user.upsert({
    where: { email: "admin@susanagorjao.test" },
    update: {},
    create: { email: "admin@susanagorjao.test", name: "Studio Admin", passwordHash: adminPasswordHash, role: "ADMIN" },
  });

  await prisma.user.upsert({
    where: { email: "customer@susanagorjao.test" },
    update: {},
    create: { email: "customer@susanagorjao.test", name: "Demo Customer", passwordHash: customerPasswordHash, role: "CUSTOMER" },
  });

  console.log(`Seeding ${PRODUCTS.length} products...`);
  for (const p of PRODUCTS) {
    const isAvailable = p.availability !== "sold-out";
    const stock = stockForAvailability(p.availability);

    const fields = {
      name: p.name,
      description: p.description,
      care: p.care,
      category: CATEGORY_MAP[p.category],
      materials: [p.material],
      gemstones: p.gemstone && p.gemstone !== "None" ? [p.gemstone] : [],
      price: p.price,
      isUnique: p.oneOfKind,
      stock: p.availability === "made-to-order" ? null : stock,
      isAvailable,
      featured: p.isNew,
    };

    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: fields,
      create: { slug: p.slug, ...fields },
    });

    // Re-running the seed shouldn't pile up duplicate images/sizes —
    // clear and recreate them each time so this stays safe to run more
    // than once (e.g. after editing PRODUCTS above).
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productSize.deleteMany({ where: { productId: product.id } });

    // One placeholder "image" per product — real photography comes later;
    // the category name is enough for the front end to pick the right SVG line-art.
    await prisma.productImage.create({
      data: {
        productId: product.id,
        urlLight: `/placeholders/${p.category}-light.svg`,
        urlDark: `/placeholders/${p.category}-dark.svg`,
        altText: `${p.name}, line-art placeholder`,
        sortOrder: 0,
      },
    });

    for (const label of p.sizes) {
      await prisma.productSize.create({
        data: { productId: product.id, label, stock },
      });
    }
  }

  console.log(`Seeding ${SERVICES.length} services...`);
  for (const s of SERVICES) {
    const fields = {
      name: s.name,
      description: s.description,
      durationMinutes: s.durationMinutes,
      durationLabel: s.durationLabel,
      startingPrice: s.startingPrice,
      requiresDeposit: s.requiresDeposit,
      depositAmount: s.depositAmount ?? null,
    };
    await prisma.service.upsert({
      where: { slug: s.slug },
      update: fields,
      create: { slug: s.slug, ...fields },
    });
  }

  console.log(`Seeding ${CONTENT_BLOCKS.length} content blocks...`);
  for (const c of CONTENT_BLOCKS) {
    await prisma.contentBlock.upsert({
      where: { key: c.key },
      update: { value: c.value },
      create: c,
    });
  }

  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
