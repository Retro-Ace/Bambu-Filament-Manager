(function () {
  function slugify(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/\+/g, " plus ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function createGradientSwatch(hexValue) {
    var colors = String(hexValue || "").split(";").map(function (item) {
      return item.trim();
    }).filter(Boolean);

    if (colors.length < 2) {
      return hexValue;
    }

    return "linear-gradient(135deg, " + colors.join(", ") + ")";
  }

  function translucentSwatch(hexValue) {
    return "linear-gradient(135deg, rgba(255,255,255,0.22), " + hexValue + ")";
  }

  function metallicSwatch(hexValue, highlightHex, shadowHex) {
    return "linear-gradient(135deg, " + (highlightHex || "#F5F2EC") + " 0%, " + hexValue + " 48%, " + (shadowHex || "#4A4D55") + " 100%)";
  }

  function carbonFiberSwatch(hexValue, highlightHex, shadowHex) {
    return [
      "linear-gradient(180deg, rgba(255,255,255,0.06), rgba(0,0,0,0.12))",
      "repeating-linear-gradient(135deg, rgba(255,255,255,0.1) 0 2px, rgba(0,0,0,0.08) 2px 7px)",
      "linear-gradient(135deg, " + (highlightHex || "#75808F") + " 0%, " + hexValue + " 48%, " + (shadowHex || "#14171C") + " 100%)"
    ].join(", ");
  }

  function catalogEntry(config) {
    var entry = config || {};
    var material = entry.material || "Unknown Material";
    var color = entry.color || "Unknown Color";
    var hex = entry.hex || "#7A8492";
    var id = entry.id || slugify(material + " " + color);
    var bambuCode = entry.bambuCode ? String(entry.bambuCode) : "";

    return {
      id: id,
      brand: entry.brand || "Bambu Lab",
      family: entry.family || "other",
      material: material,
      color: color,
      hex: hex,
      swatch: entry.swatch || (String(hex).indexOf(";") !== -1 ? createGradientSwatch(hex) : hex),
      amsCompatible: entry.amsCompatible !== false,
      active: entry.active !== false,
      bambuCode: bambuCode,
      productUrl: entry.productUrl || "",
      reorderLabel: entry.reorderLabel || (bambuCode ? color + " (" + bambuCode + ")" : ""),
      notes: entry.notes || "",
      tags: Array.isArray(entry.tags) ? entry.tags : []
    };
  }

  function inventoryEntry(catalogId, qty, openQty, remainingPct, lowThreshold, notes, options) {
    var extra = options || {};
    return {
      catalogId: catalogId,
      owned: extra.owned !== false,
      qty: qty,
      openQty: openQty,
      remainingPct: remainingPct,
      lowThreshold: typeof lowThreshold === "number" ? lowThreshold : 20,
      notes: notes || "",
      wishlist: Boolean(extra.wishlist)
    };
  }

  function usageEntry(catalogId, project, grams, date) {
    return {
      catalogId: catalogId,
      project: project,
      grams: grams,
      date: date
    };
  }

  function buildCatalogFromPairs(material, family, amsCompatible, pairs, options) {
    var defaults = options || {};
    var codeMap = defaults.codeMap || bambuCodeByMaterial[material] || null;
    var productUrl = defaults.productUrl || productUrlByMaterial[material] || "";
    return (pairs || []).map(function (pair) {
      var bambuCode = pair.bambuCode || (codeMap && codeMap[pair.color]) || "";
      return catalogEntry({
        id: pair.id,
        family: family,
        material: material,
        color: pair.color,
        hex: pair.hex,
        swatch: pair.swatch,
        bambuCode: bambuCode,
        productUrl: pair.productUrl || productUrl,
        reorderLabel: pair.reorderLabel,
        amsCompatible: typeof pair.amsCompatible === "boolean" ? pair.amsCompatible : amsCompatible,
        active: typeof pair.active === "boolean" ? pair.active : defaults.active,
        notes: pair.notes || defaults.notes || "",
        tags: pair.tags || defaults.tags || []
      });
    });
  }

  function dedupeCatalog(items) {
    var map = new Map();

    (items || []).forEach(function (item) {
      if (item && item.id) {
        map.set(item.id, item);
      }
    });

    return Array.from(map.values());
  }

  function sortCatalog(items) {
    return items.slice().sort(function (a, b) {
      return (a.family + " " + a.material + " " + a.color).localeCompare(b.family + " " + b.material + " " + b.color);
    });
  }

  var officialSources = [
    "https://us.store.bambulab.com/products/pla-matte",
    "https://us.store.bambulab.com/products/pla-basic-filament",
    "https://us.store.bambulab.com/products/pla-silk-upgrade",
    "https://us.store.bambulab.com/products/pla-translucent",
    "https://us.store.bambulab.com/products/petg-basic",
    "https://us.store.bambulab.com/products/pla-tough-upgrade",
    "https://us.store.bambulab.com/products/petg-hf",
    "https://us.store.bambulab.com/products/pla-silk-multi-color",
    "https://us.store.bambulab.com/products/pla-cf",
    "https://us.store.bambulab.com/products/pla-basic-gradient",
    "https://us.store.bambulab.com/products/pla-sparkle",
    "https://us.store.bambulab.com/products/pla-metal",
    "https://us.store.bambulab.com/products/pla-marble",
    "https://us.store.bambulab.com/products/pla-galaxy",
    "https://us.store.bambulab.com/products/pla-wood",
    "https://us.store.bambulab.com/products/pla-glow",
    "https://us.store.bambulab.com/products/tpu-for-ams",
    "https://us.store.bambulab.com/products/tpu-95a-hf",
    "https://us.store.bambulab.com/products/tpu-85a-tpu-90a",
    "https://us.store.bambulab.com/products/petg-cf",
    "https://us.store.bambulab.com/products/asa-filament",
    "https://us.store.bambulab.com/products/support-for-pla-petg",
    "https://us.store.bambulab.com/products/support-for-pla-new",
    "https://us.store.bambulab.com/products/support-for-abs",
    "https://us.store.bambulab.com/products/support-for-pa-pet",
    "https://us.store.bambulab.com/products/pva",
    "https://us.store.bambulab.com/products/petg-translucent",
    "https://us.store.bambulab.com/products/abs-filament",
    "https://us.store.bambulab.com/products/abs-gf",
    "https://us.store.bambulab.com/products/pa6-gf",
    "https://us.store.bambulab.com/products/paht-cf",
    "https://us.store.bambulab.com/products/asa-cf"
  ];

  var productUrlByMaterial = {
    "Support for PLA/PETG": "https://us.store.bambulab.com/products/support-for-pla-petg",
    "Support for PLA": "https://us.store.bambulab.com/products/support-for-pla-new",
    "Support for ABS": "https://us.store.bambulab.com/products/support-for-abs",
    "Support for PA/PET": "https://us.store.bambulab.com/products/support-for-pa-pet",
    "PVA": "https://us.store.bambulab.com/products/pva",
    "PLA Basic": "https://us.store.bambulab.com/products/pla-basic-filament",
    "PLA Matte": "https://us.store.bambulab.com/products/pla-matte",
    "PLA Silk+": "https://us.store.bambulab.com/products/pla-silk-upgrade",
    "PLA Translucent": "https://us.store.bambulab.com/products/pla-translucent",
    "PETG Basic": "https://us.store.bambulab.com/products/petg-basic",
    "PLA Tough+": "https://us.store.bambulab.com/products/pla-tough-upgrade",
    "PLA Metal": "https://us.store.bambulab.com/products/pla-metal",
    "PLA-CF": "https://us.store.bambulab.com/products/pla-cf",
    "PLA Wood": "https://us.store.bambulab.com/products/pla-wood",
    "PLA Sparkle": "https://us.store.bambulab.com/products/pla-sparkle",
    "PLA Basic Gradient": "https://us.store.bambulab.com/products/pla-basic-gradient",
    "PLA Galaxy": "https://us.store.bambulab.com/products/pla-galaxy",
    "PLA Marble": "https://us.store.bambulab.com/products/pla-marble",
    "PLA Glow": "https://us.store.bambulab.com/products/pla-glow",
    "PLA Silk Multi Color": "https://us.store.bambulab.com/products/pla-silk-multi-color",
    "PETG Translucent": "https://us.store.bambulab.com/products/petg-translucent",
    "PETG HF": "https://us.store.bambulab.com/products/petg-hf",
    "PETG-CF": "https://us.store.bambulab.com/products/petg-cf",
    "TPU for AMS": "https://us.store.bambulab.com/products/tpu-for-ams",
    "TPU 95A HF": "https://us.store.bambulab.com/products/tpu-95a-hf",
    "TPU 85A / TPU 90A": "https://us.store.bambulab.com/products/tpu-85a-tpu-90a",
    "ASA": "https://us.store.bambulab.com/products/asa-filament",
    "ASA-CF": "https://us.store.bambulab.com/products/asa-cf",
    "ABS": "https://us.store.bambulab.com/products/abs-filament",
    "ABS-GF": "https://us.store.bambulab.com/products/abs-gf",
    "PA6-GF": "https://us.store.bambulab.com/products/pa6-gf",
    "PAHT-CF": "https://us.store.bambulab.com/products/paht-cf"
  };

  var bambuCodeByMaterial = {
    "PLA Basic": {
      "Bambu Green": "10501",
      "Beige": "10201",
      "Black": "10101",
      "Blue": "10601",
      "Blue Grey": "10602",
      "Bright Green": "10503",
      "Bronze": "10801",
      "Brown": "10800",
      "Cobalt Blue": "10604",
      "Cocoa Brown": "10802",
      "Cyan": "10603",
      "Dark Gray": "10105",
      "Gold": "10401",
      "Gray": "10103",
      "Hot Pink": "10204",
      "Indigo Purple": "10701",
      "Jade White": "10100",
      "Light Gray": "10104",
      "Magenta": "10202",
      "Maroon Red": "10205",
      "Mistletoe Green": "10502",
      "Orange": "10300",
      "Pink": "10203",
      "Pumpkin Orange": "10301",
      "Purple": "10700",
      "Red": "10200",
      "Silver": "10102",
      "Sunflower Yellow": "10402",
      "Turquoise": "10605",
      "Yellow": "10400"
    },
    "PLA Matte": {
      "Apple Green": "11502",
      "Ash Gray": "11102",
      "Bone White": "11103",
      "Caramel": "11803",
      "Charcoal": "11101",
      "Dark Blue": "11602",
      "Dark Brown": "11801",
      "Dark Chocolate": "11802",
      "Dark Green": "11501",
      "Dark Red": "11202",
      "Desert Tan": "11401",
      "Grass Green": "11500",
      "Ice Blue": "11601",
      "Ivory White": "11100",
      "Latte Brown": "11800",
      "Lemon Yellow": "11400",
      "Lilac Purple": "11700",
      "Mandarin Orange": "11300",
      "Marine Blue": "11600",
      "Nardo Gray": "11104",
      "Plum": "11204",
      "Sakura Pink": "11201",
      "Scarlet Red": "11200",
      "Sky Blue": "11603",
      "Terracotta": "11203"
    },
    "PLA Silk+": {
      "Baby Blue": "13603",
      "Blue": "13604",
      "Candy Green": "13506",
      "Candy Red": "13205",
      "Champagne": "13404",
      "Gold": "13405",
      "Mint": "13507",
      "Pink": "13207",
      "Purple": "13702",
      "Rose Gold": "13206",
      "Silver": "13109",
      "Titan Gray": "13108",
      "White": "13110"
    },
    "PLA Translucent": {
      "Blue": "13611",
      "Cherry Pink": "13211",
      "Ice Blue": "13610",
      "Lavender": "13711",
      "Light Jade": "13510",
      "Mellow Yellow": "13410",
      "Orange": "13301",
      "Purple": "13710",
      "Red": "13210",
      "Teal": "13612"
    },
    "PETG Basic": {
      "Black": "30105",
      "Dark Brown": "30800",
      "Gray": "30107",
      "Red": "30201",
      "Reflex Blue": "30603",
      "White": "30106",
      "Yellow": "30402"
    },
    "PLA Tough+": {
      "Black": "12104",
      "Cyan": "12601",
      "Gray": "12105",
      "Orange": "12301",
      "Silver": "12106",
      "White": "12107",
      "Yellow": "12401"
    },
    "PLA Silk Multi Color": {
      "Aurora Purple": "13909",
      "Blue Hawaii": "13904",
      "Dawn Radiance": "13912",
      "Gilded Rose": "13901",
      "Midnight Blaze": "13902",
      "Mystic Magenta": "13913",
      "Neon City": "13903",
      "Phantom Blue": "13916",
      "South Beach": "13906",
      "Velvet Eclipse": "13905"
    },
    "PLA-CF": {
      "Black": "14100",
      "Burgundy Red": "14200",
      "Iris Purple": "14700",
      "Jeans Blue": "14600",
      "Lava Gray": "14101",
      "Matcha Green": "14500",
      "Royal Blue": "14601"
    },
    "PLA Basic Gradient": {
      "Arctic Whisper": "10900",
      "Blueberry Bubblegum": "10905",
      "Cotton Candy Cloud": "10907",
      "Dusk Glare": "10906",
      "Mint Lime": "10904",
      "Ocean to Meadow": "10902",
      "Pink Citrus": "10903",
      "Solar Breeze": "10901"
    },
    "PLA Sparkle": {
      "Alpine Green Sparkle": "13501",
      "Classic Gold Sparkle": "13402",
      "Crimson Red Sparkle": "13200",
      "Onyx Black Sparkle": "13101",
      "Royal Purple Sparkle": "13700",
      "Slate Gray Sparkle": "13102"
    },
    "PLA Metal": {
      "Cobalt Blue Metallic": "13600",
      "Copper Brown Metallic": "13800",
      "Iridium Gold Metallic": "13400",
      "Iron Gray Metallic": "13100",
      "Oxide Green Metallic": "13500"
    },
    "PLA Marble": {
      "Red Granite": "13201",
      "White Marble": "13103"
    },
    "PLA Galaxy": {
      "Brown": "13203",
      "Green": "13503",
      "Nebulae": "13504",
      "Purple": "13602"
    },
    "PLA Wood": {
      "Black Walnut": "13107",
      "Classic Birch": "13505",
      "Clay Brown": "13801",
      "Ochre Yellow": "13403",
      "Rosewood": "13204",
      "White Oak": "13106"
    },
    "PLA Glow": {
      "Glow Blue": "15600",
      "Glow Green": "15500",
      "Glow Orange": "15300",
      "Glow Pink": "15200",
      "Glow Yellow": "15400"
    },
    "PETG HF": {
      "Black": "33102",
      "Blue": "33600",
      "Cream": "33401",
      "Dark Gray": "33103",
      "Forest Green": "33502",
      "Green": "33500",
      "Lake Blue": "33601",
      "Lime Green": "33501",
      "Orange": "33300",
      "Peanut Brown": "33801"
    },
    "TPU for AMS": {
      "Black": "51100",
      "Blue": "51600",
      "Gray": "51101",
      "Neon Green": "53500",
      "Red": "51200",
      "White": "51102",
      "Yellow": "51400"
    },
    "TPU 95A HF": {
      "Black": "51100",
      "Blue": "53600",
      "Gray": "53102",
      "Red": "53200",
      "White": "53100",
      "Yellow": "53400"
    },
    "TPU 85A / TPU 90A": {
      "Black": "51107",
      "Blaze": "51901",
      "Cocoa Brown": "51800",
      "Crystal Blue": "51601",
      "Flesh": "51201",
      "Frozen": "51900",
      "Grape Jelly": "51700",
      "Light Cyan": "51500",
      "Lime Green": "51501",
      "Neon Orange": "51305",
      "Quicksilver": "51106",
      "White": "51105"
    },
    "PETG-CF": {
      "Black": "31100",
      "Brick Red": "31200",
      "Indigo Blue": "31600",
      "Malachite Green": "31500",
      "Titan Gray": "31101",
      "Violet Purple": "31700"
    },
    "ASA": {
      "Black": "45101",
      "Blue": "45600",
      "Gray": "45102",
      "Green": "45500",
      "Red": "45200",
      "White": "45100"
    }
  };

  var officialCatalogGroups = [
    buildCatalogFromPairs("Support for PLA/PETG", "support", true, [
      { id: "support-for-pla-petg-nature", color: "Nature", hex: "#DDD6C7", notes: "Official comparison table lists this support color as Nature." }
    ], { tags: ["support-material", "official-bambu-source"] }),

    buildCatalogFromPairs("Support for PLA", "support", true, [
      { id: "support-for-pla-white", color: "White", hex: "#FFFFFF" },
      { id: "support-for-pla-black", color: "Black", hex: "#000000" }
    ], { tags: ["support-material", "official-bambu-source"] }),

    buildCatalogFromPairs("Support for ABS", "support", true, [
      { id: "support-for-abs-white", color: "White", hex: "#FFFFFF" }
    ], { tags: ["support-material", "official-bambu-source"] }),

    buildCatalogFromPairs("Support for PA/PET", "support", true, [
      { id: "support-for-pa-pet-green", color: "Green", hex: "#00AE42" }
    ], { tags: ["support-material", "official-bambu-source"] }),

    buildCatalogFromPairs("PVA", "support", true, [
      { id: "pva-clear", color: "Clear", hex: "#F0F1A8", swatch: translucentSwatch("#F0F1A8") }
    ], { tags: ["support-material", "water-soluble", "official-bambu-source"] }),

    buildCatalogFromPairs("PLA Basic", "pla", true, [
      { id: "pla-basic-bambu-green", color: "Bambu Green", hex: "#00AE42" },
      { id: "pla-basic-beige", color: "Beige", hex: "#D6C6B1" },
      { id: "pla-basic-jade-white", color: "Jade White", hex: "#F1F4F1" },
      { id: "pla-basic-white", color: "White", hex: "#FFFFFF" },
      { id: "pla-basic-black", color: "Black", hex: "#111317" },
      { id: "pla-basic-gray", color: "Gray", hex: "#8B929E" },
      {
        id: "pla-basic-green",
        color: "Green",
        hex: "#2E8A57",
        notes: "Kept as a continuity entry for owned inventory. The current official PLA Basic page exposed Bambu Green and Mistletoe Green, but not a plain Green listing in this pass.",
        tags: ["continuity-entry", "current-partial-verification"]
      },
      { id: "pla-basic-blue-grey", color: "Blue Grey", hex: "#7A8CA5" },
      { id: "pla-basic-bronze", color: "Bronze", hex: "#91724F" },
      { id: "pla-basic-brown", color: "Brown", hex: "#8A6248" },
      { id: "pla-basic-cobalt-blue", color: "Cobalt Blue", hex: "#2358A5" },
      { id: "pla-basic-cocoa-brown", color: "Cocoa Brown", hex: "#6E4A34" },
      { id: "pla-basic-cyan", color: "Cyan", hex: "#0086D6" },
      { id: "pla-basic-dark-gray", color: "Dark Gray", hex: "#5D6168" },
      { id: "pla-basic-gold", color: "Gold", hex: "#C9A33A" },
      { id: "pla-basic-hot-pink", color: "Hot Pink", hex: "#E96A93" },
      { id: "pla-basic-indigo-purple", color: "Indigo Purple", hex: "#55458C" },
      { id: "pla-basic-light-gray", color: "Light Gray", hex: "#C7CCD3" },
      { id: "pla-basic-magenta", color: "Magenta", hex: "#EC008C" },
      { id: "pla-basic-maroon-red", color: "Maroon Red", hex: "#7E2837" },
      { id: "pla-basic-mistletoe-green", color: "Mistletoe Green", hex: "#357151" },
      { id: "pla-basic-yellow", color: "Yellow", hex: "#F4EE2A" },
      { id: "pla-basic-bright-green", color: "Bright Green", hex: "#42D56B" },
      { id: "pla-basic-blue", color: "Blue", hex: "#2E6EEB" },
      { id: "pla-basic-red", color: "Red", hex: "#CB343C" },
      { id: "pla-basic-orange", color: "Orange", hex: "#E97222" },
      { id: "pla-basic-pink", color: "Pink", hex: "#F3B7C3" },
      { id: "pla-basic-pumpkin-orange", color: "Pumpkin Orange", hex: "#D7661E" },
      { id: "pla-basic-purple", color: "Purple", hex: "#7C58B0" },
      { id: "pla-basic-silver", color: "Silver", hex: "#B7BCC3" },
      { id: "pla-basic-sunflower-yellow", color: "Sunflower Yellow", hex: "#F5C532" },
      { id: "pla-basic-turquoise", color: "Turquoise", hex: "#2FB7B1" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("PLA Matte", "pla", true, [
      { id: "pla-matte-bone-white", color: "Bone White", hex: "#E7E0D6" },
      { id: "pla-matte-charcoal-black", color: "Charcoal", hex: "#25272B", notes: "Catalog ID preserved for inventory continuity; current official product data exposes this color as Charcoal." },
      { id: "pla-matte-marine-blue", color: "Marine Blue", hex: "#325C9A" },
      { id: "pla-matte-ivory-white", color: "Ivory White", hex: "#F5F2E8" },
      { id: "pla-matte-lemon-yellow", color: "Lemon Yellow", hex: "#F2D24A" },
      { id: "pla-matte-lilac-purple", color: "Lilac Purple", hex: "#A796D9" },
      { id: "pla-matte-ash-gray", color: "Ash Gray", hex: "#9DA1A6" },
      { id: "pla-matte-dark-blue", color: "Dark Blue", hex: "#1D3E7A" },
      { id: "pla-matte-dark-brown", color: "Dark Brown", hex: "#5B4637" },
      { id: "pla-matte-dark-chocolate", color: "Dark Chocolate", hex: "#4B342B" },
      { id: "pla-matte-dark-green", color: "Dark Green", hex: "#3C5A42" },
      { id: "pla-matte-dark-red", color: "Dark Red", hex: "#7B2E33" },
      { id: "pla-matte-scarlett-red", color: "Scarlet Red", hex: "#B23035" },
      { id: "pla-matte-nardo-gray", color: "Nardo Gray", hex: "#8A8E96" },
      { id: "pla-matte-apple-green", color: "Apple Green", hex: "#89B85C" },
      { id: "pla-matte-grass-green", color: "Grass Green", hex: "#5FA04A" },
      { id: "pla-matte-ice-blue", color: "Ice Blue", hex: "#B7D8EA" },
      { id: "pla-matte-latte-brown", color: "Latte Brown", hex: "#A17C62" },
      { id: "pla-matte-mandarin-orange", color: "Mandarin Orange", hex: "#E67B2C" },
      { id: "pla-matte-plum", color: "Plum", hex: "#7A506B" },
      { id: "pla-matte-sakura-pink", color: "Sakura Pink", hex: "#E7B6C6" },
      { id: "pla-matte-sky-blue", color: "Sky Blue", hex: "#7CB4E5" },
      { id: "pla-matte-terracotta", color: "Terracotta", hex: "#B66951" },
      { id: "pla-matte-desert-tan", color: "Desert Tan", hex: "#B28A63" },
      { id: "pla-matte-caramel", color: "Caramel", hex: "#9B623B" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("PLA Silk+", "pla", true, [
      { id: "pla-silk-plus-gold", color: "Gold", hex: "#F4A925" },
      { id: "pla-silk-plus-silver", color: "Silver", hex: "#C8C8C8" },
      { id: "pla-silk-plus-titan-gray", color: "Titan Gray", hex: "#5F6367" },
      { id: "pla-silk-plus-blue", color: "Blue", hex: "#008BDA" },
      { id: "pla-silk-plus-purple", color: "Purple", hex: "#8671CB" },
      { id: "pla-silk-plus-candy-red", color: "Candy Red", hex: "#D02727" },
      { id: "pla-silk-plus-candy-green", color: "Candy Green", hex: "#018814" },
      { id: "pla-silk-plus-rose-gold", color: "Rose Gold", hex: "#BA9594" },
      { id: "pla-silk-plus-baby-blue", color: "Baby Blue", hex: "#A8C6EE" },
      { id: "pla-silk-plus-pink", color: "Pink", hex: "#F7ADA6" },
      { id: "pla-silk-plus-mint", color: "Mint", hex: "#96DCB9" },
      { id: "pla-silk-plus-champagne", color: "Champagne", hex: "#F3CFB2" },
      { id: "pla-silk-plus-white", color: "White", hex: "#FFFFFF" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("PLA Translucent", "pla", true, [
      { id: "pla-translucent-blue", color: "Blue", hex: "#4A8DFF", swatch: translucentSwatch("#4A8DFF") },
      { id: "pla-translucent-cherry-pink", color: "Cherry Pink", hex: "#F2A1B1", swatch: translucentSwatch("#F2A1B1") },
      { id: "pla-translucent-ice-blue", color: "Ice Blue", hex: "#A9D7F2", swatch: translucentSwatch("#A9D7F2") },
      { id: "pla-translucent-lavender", color: "Lavender", hex: "#C2ACF0", swatch: translucentSwatch("#C2ACF0") },
      { id: "pla-translucent-light-jade", color: "Light Jade", hex: "#86D8C2", swatch: translucentSwatch("#86D8C2") },
      { id: "pla-translucent-mellow-yellow", color: "Mellow Yellow", hex: "#F4E18C", swatch: translucentSwatch("#F4E18C") },
      { id: "pla-translucent-orange", color: "Orange", hex: "#FFAE61", swatch: translucentSwatch("#FFAE61") },
      { id: "pla-translucent-purple", color: "Purple", hex: "#A783E6", swatch: translucentSwatch("#A783E6") },
      { id: "pla-translucent-red", color: "Red", hex: "#E67B7E", swatch: translucentSwatch("#E67B7E") },
      { id: "pla-translucent-teal", color: "Teal", hex: "#6FD8D0", swatch: translucentSwatch("#6FD8D0") }
    ], { tags: ["official-bambu-source", "translucent"] }),

    buildCatalogFromPairs("PETG Basic", "petg", true, [
      { id: "petg-basic-black", color: "Black", hex: "#14161A" },
      { id: "petg-basic-dark-brown", color: "Dark Brown", hex: "#6C4B32" },
      { id: "petg-basic-gray", color: "Gray", hex: "#8E949A" },
      { id: "petg-basic-red", color: "Red", hex: "#C53D3C" },
      { id: "petg-basic-reflex-blue", color: "Reflex Blue", hex: "#2958BF" },
      { id: "petg-basic-white", color: "White", hex: "#F6F6F1" },
      { id: "petg-basic-yellow", color: "Yellow", hex: "#E0C53C" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("PLA Tough+", "pla", true, [
      { id: "pla-tough-plus-black", color: "Black", hex: "#12161A" },
      { id: "pla-tough-plus-cyan", color: "Cyan", hex: "#00A0DA" },
      { id: "pla-tough-plus-gray", color: "Gray", hex: "#8F9398" },
      { id: "pla-tough-plus-orange", color: "Orange", hex: "#E97C27" },
      { id: "pla-tough-plus-silver", color: "Silver", hex: "#C0C4CB" },
      { id: "pla-tough-plus-white", color: "White", hex: "#F8F8F5" },
      { id: "pla-tough-plus-yellow", color: "Yellow", hex: "#F0D54A" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("PLA Metal", "pla", true, [
      {
        id: "pla-metal-iridium-gold-metallic",
        color: "Iridium Gold Metallic",
        hex: "#B39B84",
        swatch: metallicSwatch("#B39B84", "#E0D3B9", "#766557")
      },
      {
        id: "pla-metal-copper-brown-metallic",
        color: "Copper Brown Metallic",
        hex: "#AA6443",
        swatch: metallicSwatch("#AA6443", "#DFA887", "#6E3F29")
      },
      {
        id: "pla-metal-oxide-green-metallic",
        color: "Oxide Green Metallic",
        hex: "#1D7C6A",
        swatch: metallicSwatch("#1D7C6A", "#8FC6BA", "#0E4A40")
      },
      {
        id: "pla-metal-cobalt-blue-metallic",
        color: "Cobalt Blue Metallic",
        hex: "#39699E",
        swatch: metallicSwatch("#39699E", "#A8BEDC", "#1F3F64")
      },
      {
        id: "pla-metal-iron-gray-metallic",
        color: "Iron Gray Metallic",
        hex: "#43403D",
        swatch: metallicSwatch("#43403D", "#A7A39E", "#282623")
      }
    ], { tags: ["official-bambu-source", "metallic"] }),

    buildCatalogFromPairs("PLA-CF", "pla", true, [
      { id: "pla-cf-burgundy-red", color: "Burgundy Red", hex: "#951E23", swatch: carbonFiberSwatch("#951E23", "#C27A80", "#35181A") },
      { id: "pla-cf-matcha-green", color: "Matcha Green", hex: "#5C9748", swatch: carbonFiberSwatch("#5C9748", "#A9C39A", "#21311F") },
      { id: "pla-cf-jeans-blue", color: "Jeans Blue", hex: "#6E88BC", swatch: carbonFiberSwatch("#6E88BC", "#B7C7E1", "#243248") },
      { id: "pla-cf-royal-blue", color: "Royal Blue", hex: "#2842AD", swatch: carbonFiberSwatch("#2842AD", "#8AA0E3", "#17234D") },
      { id: "pla-cf-iris-purple", color: "Iris Purple", hex: "#69398E", swatch: carbonFiberSwatch("#69398E", "#B498C9", "#2D1B3B") },
      { id: "pla-cf-lava-gray", color: "Lava Gray", hex: "#4D5054", swatch: carbonFiberSwatch("#4D5054", "#9BA1A8", "#1A1D21") },
      { id: "pla-cf-black", color: "Black", hex: "#000000", swatch: carbonFiberSwatch("#000000", "#6E737D", "#050607") }
    ], { tags: ["official-bambu-source", "carbon-fiber"] }),

    buildCatalogFromPairs("PLA Wood", "pla", true, [
      { id: "pla-wood-black-walnut", color: "Black Walnut", hex: "#4F3F24" },
      { id: "pla-wood-rosewood", color: "Rosewood", hex: "#4C241C" },
      { id: "pla-wood-clay-brown", color: "Clay Brown", hex: "#995F11" },
      { id: "pla-wood-classic-birch", color: "Classic Birch", hex: "#918669" },
      { id: "pla-wood-white-oak", color: "White Oak", hex: "#D6CCA3" },
      { id: "pla-wood-ochre-yellow", color: "Ochre Yellow", hex: "#C98935" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("PLA Sparkle", "pla", true, [
      { id: "pla-sparkle-classic-gold", color: "Classic Gold Sparkle", hex: "#CEA629" },
      { id: "pla-sparkle-slate-gray", color: "Slate Gray Sparkle", hex: "#8E9089" },
      { id: "pla-sparkle-crimson-red", color: "Crimson Red Sparkle", hex: "#792B36" },
      { id: "pla-sparkle-royal-purple", color: "Royal Purple Sparkle", hex: "#483D8B" },
      { id: "pla-sparkle-alpine-green", color: "Alpine Green Sparkle", hex: "#3F5443" },
      { id: "pla-sparkle-onyx-black", color: "Onyx Black Sparkle", hex: "#2D2B28" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("PLA Basic Gradient", "pla", true, [
      { id: "pla-basic-gradient-arctic-whisper", color: "Arctic Whisper", hex: "#9CDBD9;#FFFFFF" },
      { id: "pla-basic-gradient-solar-breeze", color: "Solar Breeze", hex: "#E94B3C;#FFFFFF" },
      { id: "pla-basic-gradient-ocean-to-meadow", color: "Ocean to Meadow", hex: "#307FE2;#54FF9B" },
      { id: "pla-basic-gradient-cotton-candy-cloud", color: "Cotton Candy Cloud", hex: "#E7C1D5;#8EC9E9" },
      { id: "pla-basic-gradient-blueberry-bubblegum", color: "Blueberry Bubblegum", hex: "#6FCAEF;#8573DD" },
      { id: "pla-basic-gradient-mint-lime", color: "Mint Lime", hex: "#B6FF43;#4EC939" },
      { id: "pla-basic-gradient-pink-citrus", color: "Pink Citrus", hex: "#F78F77;#E4505A" },
      { id: "pla-basic-gradient-dusk-glare", color: "Dusk Glare", hex: "#ED9558;#CE4406" }
    ], { tags: ["official-bambu-source", "gradient"] }),

    buildCatalogFromPairs("PLA Silk Multi Color", "pla", true, [
      { id: "pla-silk-multi-color-aurora-purple", color: "Aurora Purple", hex: "#6F4BC8;#E982E9" },
      { id: "pla-silk-multi-color-blue-hawaii", color: "Blue Hawaii", hex: "#5BD0F4;#1A56C7" },
      { id: "pla-silk-multi-color-dawn-radiance", color: "Dawn Radiance", hex: "#F4A36A;#F7D789" },
      { id: "pla-silk-multi-color-gilded-rose", color: "Gilded Rose", hex: "#E7B7B2;#C79B52" },
      { id: "pla-silk-multi-color-midnight-blaze", color: "Midnight Blaze", hex: "#1C2549;#CE4F33" },
      { id: "pla-silk-multi-color-mystic-magenta", color: "Mystic Magenta", hex: "#5E2E8E;#EC4FAF" },
      { id: "pla-silk-multi-color-neon-city", color: "Neon City", hex: "#02C39A;#7E5BFF" },
      { id: "pla-silk-multi-color-phantom-blue", color: "Phantom Blue", hex: "#9AD4FF;#6C62D8" },
      { id: "pla-silk-multi-color-south-beach", color: "South Beach", hex: "#F8A3B6;#4FC8D8" },
      { id: "pla-silk-multi-color-velvet-eclipse", color: "Velvet Eclipse", hex: "#362B4E;#8D466D" }
    ], { tags: ["official-bambu-source", "gradient", "silk-multi-color"] }),

    buildCatalogFromPairs("PLA Glow", "pla", true, [
      { id: "pla-glow-green", color: "Glow Green", hex: "#A1FFAC" },
      { id: "pla-glow-yellow", color: "Glow Yellow", hex: "#F8FF80" },
      { id: "pla-glow-pink", color: "Glow Pink", hex: "#F17B8F" },
      { id: "pla-glow-blue", color: "Glow Blue", hex: "#7AC0E9" },
      { id: "pla-glow-orange", color: "Glow Orange", hex: "#FF9D5B" }
    ], { tags: ["official-bambu-source", "glow", "daytime-hex"] }),

    buildCatalogFromPairs("PLA Marble", "pla", true, [
      { id: "pla-marble-white-marble", color: "White Marble", hex: "#F7F3F0" },
      { id: "pla-marble-red-granite", color: "Red Granite", hex: "#AD4E38" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("PLA Galaxy", "pla", true, [
      { id: "pla-galaxy-brown", color: "Brown", hex: "#684A43" },
      { id: "pla-galaxy-green", color: "Green", hex: "#3B665E" },
      { id: "pla-galaxy-nebulae", color: "Nebulae", hex: "#424379" },
      { id: "pla-galaxy-purple", color: "Purple", hex: "#594177" }
    ], { tags: ["official-bambu-source", "shimmer"] }),

    buildCatalogFromPairs("PETG HF", "petg", true, [
      { id: "petg-hf-yellow", color: "Yellow", hex: "#FFD00B" },
      { id: "petg-hf-orange", color: "Orange", hex: "#F75403" },
      { id: "petg-hf-green", color: "Green", hex: "#00AE42" },
      { id: "petg-hf-red", color: "Red", hex: "#EB3A3A" },
      { id: "petg-hf-blue", color: "Blue", hex: "#002E96" },
      { id: "petg-hf-black", color: "Black", hex: "#000000" },
      { id: "petg-hf-white", color: "White", hex: "#FFFFFF" },
      { id: "petg-hf-cream", color: "Cream", hex: "#F9DFB9" },
      { id: "petg-hf-lime-green", color: "Lime Green", hex: "#6EE53C" },
      { id: "petg-hf-forest-green", color: "Forest Green", hex: "#39541A" },
      { id: "petg-hf-lake-blue", color: "Lake Blue", hex: "#1F79E5" },
      { id: "petg-hf-peanut-brown", color: "Peanut Brown", hex: "#875718" },
      { id: "petg-hf-gray", color: "Gray", hex: "#ADB1B2" },
      { id: "petg-hf-dark-gray", color: "Dark Gray", hex: "#515151" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("PETG Translucent", "petg", true, [
      { id: "petg-translucent-gray", color: "Gray", hex: "#8E8E8E", swatch: translucentSwatch("#8E8E8E") },
      { id: "petg-translucent-light-blue", color: "Light Blue", hex: "#61B0FF", swatch: translucentSwatch("#61B0FF") },
      { id: "petg-translucent-olive", color: "Olive", hex: "#748C45", swatch: translucentSwatch("#748C45") },
      { id: "petg-translucent-brown", color: "Brown", hex: "#C9A381", swatch: translucentSwatch("#C9A381") },
      { id: "petg-translucent-teal", color: "Teal", hex: "#77EDD7", swatch: translucentSwatch("#77EDD7") },
      { id: "petg-translucent-orange", color: "Orange", hex: "#FF911A", swatch: translucentSwatch("#FF911A") },
      { id: "petg-translucent-purple", color: "Purple", hex: "#D6ABFF", swatch: translucentSwatch("#D6ABFF") },
      { id: "petg-translucent-pink", color: "Pink", hex: "#F9C1BD", swatch: translucentSwatch("#F9C1BD") }
    ], { tags: ["official-bambu-source", "translucent"] }),

    buildCatalogFromPairs("PETG-CF", "petg", true, [
      { id: "petg-cf-brick-red", color: "Brick Red", hex: "#9F332A", swatch: carbonFiberSwatch("#9F332A", "#CA867E", "#381917") },
      { id: "petg-cf-violet-purple", color: "Violet Purple", hex: "#583061", swatch: carbonFiberSwatch("#583061", "#B093B6", "#231626") },
      { id: "petg-cf-indigo-blue", color: "Indigo Blue", hex: "#324585", swatch: carbonFiberSwatch("#324585", "#8C9DCB", "#1A203A") },
      { id: "petg-cf-malachite-green", color: "Malachite Green", hex: "#16B08E", swatch: carbonFiberSwatch("#16B08E", "#88D8C6", "#153B35") },
      { id: "petg-cf-black", color: "Black", hex: "#000000", swatch: carbonFiberSwatch("#000000", "#70757D", "#050607") },
      { id: "petg-cf-titan-gray", color: "Titan Gray", hex: "#565656", swatch: carbonFiberSwatch("#565656", "#A3A3A3", "#1D1D1D") }
    ], { tags: ["official-bambu-source", "carbon-fiber"] }),

    buildCatalogFromPairs("TPU for AMS", "tpu", true, [
      { id: "tpu-for-ams-red", color: "Red", hex: "#ED0000" },
      { id: "tpu-for-ams-yellow", color: "Yellow", hex: "#F9EF41" },
      { id: "tpu-for-ams-blue", color: "Blue", hex: "#5898DD" },
      { id: "tpu-for-ams-neon-green", color: "Neon Green", hex: "#90FF1A" },
      { id: "tpu-for-ams-white", color: "White", hex: "#FFFFFF" },
      { id: "tpu-for-ams-gray", color: "Gray", hex: "#939393" },
      { id: "tpu-for-ams-black", color: "Black", hex: "#000000" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("TPU 95A HF", "tpu", false, [
      { id: "tpu-95a-hf-white", color: "White", hex: "#FFFFFF" },
      { id: "tpu-95a-hf-yellow", color: "Yellow", hex: "#F3E600" },
      { id: "tpu-95a-hf-blue", color: "Blue", hex: "#0072CE" },
      { id: "tpu-95a-hf-red", color: "Red", hex: "#C8102E" },
      { id: "tpu-95a-hf-gray", color: "Gray", hex: "#898D8D" },
      { id: "tpu-95a-hf-black", color: "Black", hex: "#101820" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("TPU 85A / TPU 90A", "tpu", true, [
      { id: "tpu-85a-tpu-90a-light-cyan", color: "Light Cyan", hex: "#C3E2D6" },
      { id: "tpu-85a-tpu-90a-neon-orange", color: "Neon Orange", hex: "#F68B1B" },
      { id: "tpu-85a-tpu-90a-cocoa-brown", color: "Cocoa Brown", hex: "#8E6246" },
      { id: "tpu-85a-tpu-90a-crystal-blue", color: "Crystal Blue", hex: "#5CC4EA" },
      { id: "tpu-85a-tpu-90a-flesh", color: "Flesh", hex: "#F3C4AC" },
      { id: "tpu-85a-tpu-90a-frozen", color: "Frozen", hex: "#FFFFFF;#40B6E4" },
      { id: "tpu-85a-tpu-90a-grape-jelly", color: "Grape Jelly", hex: "#8A62B5" },
      { id: "tpu-85a-tpu-90a-lime-green", color: "Lime Green", hex: "#95D84B" },
      { id: "tpu-85a-tpu-90a-blaze", color: "Blaze", hex: "#F1AAA8;#D21B3C" },
      { id: "tpu-85a-tpu-90a-quicksilver", color: "Quicksilver", hex: "#A9AFB5" },
      { id: "tpu-85a-tpu-90a-white", color: "White", hex: "#FFFFFF" },
      { id: "tpu-85a-tpu-90a-black", color: "Black", hex: "#000000" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("ASA", "asa", true, [
      { id: "asa-white", color: "White", hex: "#FFFAF2" },
      { id: "asa-gray", color: "Gray", hex: "#8A949E" },
      { id: "asa-red", color: "Red", hex: "#E02928" },
      { id: "asa-green", color: "Green", hex: "#00A6A0" },
      { id: "asa-blue", color: "Blue", hex: "#2140B4" },
      { id: "asa-black", color: "Black", hex: "#000000" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("ASA-CF", "asa", true, [
      {
        id: "asa-cf-black",
        color: "Black",
        hex: "#1A1B1F",
        swatch: carbonFiberSwatch("#1A1B1F", "#7A7E86", "#0A0C10"),
        notes: "Current official product page is available, but the searchable official snippets reviewed did not expose a full live color table."
      }
    ], { tags: ["official-bambu-source", "carbon-fiber", "current-partial-verification"] }),

    buildCatalogFromPairs("ABS", "abs", true, [
      { id: "abs-olive", color: "Olive", hex: "#789D4A" },
      { id: "abs-tangerine-yellow", color: "Tangerine Yellow", hex: "#FFC72C" },
      { id: "abs-azure", color: "Azure", hex: "#489FDF" },
      { id: "abs-navy-blue", color: "Navy Blue", hex: "#0C2340" },
      { id: "abs-white", color: "White", hex: "#FFFFFF" },
      { id: "abs-silver", color: "Silver", hex: "#87909A" },
      { id: "abs-red", color: "Red", hex: "#D32941" },
      { id: "abs-orange", color: "Orange", hex: "#FF6A13" },
      { id: "abs-bambu-green", color: "Bambu Green", hex: "#00AE42" },
      { id: "abs-blue", color: "Blue", hex: "#0A2CA5" },
      { id: "abs-purple", color: "Purple", hex: "#AF1685" },
      { id: "abs-black", color: "Black", hex: "#000000" }
    ], { tags: ["official-bambu-source"] }),

    buildCatalogFromPairs("ABS-GF", "abs", true, [
      { id: "abs-gf-white", color: "White", hex: "#FFFFFF" },
      { id: "abs-gf-gray", color: "Gray", hex: "#C6C6C6" },
      { id: "abs-gf-yellow", color: "Yellow", hex: "#FFE133", active: false, notes: "Official product page notes Yellow has been discontinued." },
      { id: "abs-gf-orange", color: "Orange", hex: "#F48438" },
      { id: "abs-gf-red", color: "Red", hex: "#E83100" },
      { id: "abs-gf-green", color: "Green", hex: "#61BF36", active: false, notes: "Official product page notes Green has been discontinued." },
      { id: "abs-gf-blue", color: "Blue", hex: "#0C3B95" },
      { id: "abs-gf-black", color: "Black", hex: "#000000" }
    ], { tags: ["official-bambu-source", "glass-fiber"] }),

    buildCatalogFromPairs("PA6-GF", "engineering", true, [
      { id: "pa6-gf-white", color: "White", hex: "#EAEAE4" },
      { id: "pa6-gf-yellow", color: "Yellow", hex: "#FFCE00" },
      { id: "pa6-gf-lime", color: "Lime", hex: "#C5ED48" },
      { id: "pa6-gf-blue", color: "Blue", hex: "#75AED8" },
      { id: "pa6-gf-orange", color: "Orange", hex: "#FF4800" },
      { id: "pa6-gf-brown", color: "Brown", hex: "#5B492F" },
      { id: "pa6-gf-gray", color: "Gray", hex: "#353533" },
      { id: "pa6-gf-black", color: "Black", hex: "#000000" }
    ], { tags: ["official-bambu-source", "glass-fiber"] }),

    buildCatalogFromPairs("PAHT-CF", "engineering", true, [
      {
        id: "paht-cf-black",
        color: "Black",
        hex: "#101318",
        swatch: carbonFiberSwatch("#101318", "#69707B", "#07080B"),
        notes: "Current official product page is available, but the searchable official snippets reviewed did not expose a full live color table."
      }
    ], { tags: ["official-bambu-source", "carbon-fiber", "current-partial-verification"] })
  ];

  var starterCatalog = sortCatalog(dedupeCatalog([].concat.apply([], officialCatalogGroups)));

  var starterInventory = [
    inventoryEntry("support-for-pla-petg-nature", 2, 0, 100, 20, "Support material kept sealed."),
    inventoryEntry("pla-basic-jade-white", 2, 1, 72, 20, "One open spool, one refill on hand."),
    inventoryEntry("pla-basic-green", 2, 1, 64, 20, ""),
    inventoryEntry("pla-basic-black", 1, 1, 58, 20, ""),
    inventoryEntry("pla-basic-bright-green", 1, 0, 100, 20, ""),
    inventoryEntry("pla-basic-blue", 1, 0, 100, 20, ""),
    inventoryEntry("pla-basic-red", 1, 1, 61, 20, ""),
    inventoryEntry("pla-basic-orange", 1, 1, 55, 20, ""),
    inventoryEntry("pla-basic-pumpkin-orange", 1, 1, 67, 20, ""),
    inventoryEntry("pla-basic-gray", 1, 1, 49, 20, ""),
    inventoryEntry("pla-matte-charcoal-black", 5, 2, 63, 20, ""),
    inventoryEntry("pla-matte-marine-blue", 3, 1, 71, 20, ""),
    inventoryEntry("pla-matte-ivory-white", 1, 1, 52, 20, ""),
    inventoryEntry("pla-matte-lemon-yellow", 1, 1, 65, 20, ""),
    inventoryEntry("pla-matte-lilac-purple", 1, 1, 62, 20, ""),
    inventoryEntry("pla-matte-ash-gray", 1, 0, 100, 20, ""),
    inventoryEntry("pla-matte-dark-blue", 2, 2, 54, 20, ""),
    inventoryEntry("pla-matte-scarlett-red", 2, 2, 47, 20, ""),
    inventoryEntry("pla-matte-nardo-gray", 1, 1, 44, 20, ""),
    inventoryEntry("pla-matte-apple-green", 1, 1, 66, 20, ""),
    inventoryEntry("pla-matte-terracotta", 1, 1, 57, 20, ""),
    inventoryEntry("pla-matte-desert-tan", 1, 1, 69, 20, ""),
    inventoryEntry("pla-matte-caramel", 1, 1, 73, 20, ""),
    inventoryEntry("pla-wood-rosewood", 1, 1, 68, 20, ""),
    inventoryEntry("pla-wood-white-oak", 1, 1, 70, 20, ""),
    inventoryEntry("pla-sparkle-royal-purple", 1, 1, 76, 20, ""),
    inventoryEntry("petg-hf-blue", 3, 1, 74, 20, ""),
    inventoryEntry("petg-hf-black", 2, 1, 66, 20, ""),
    inventoryEntry("petg-hf-gray", 2, 1, 63, 20, ""),
    inventoryEntry("petg-hf-red", 2, 1, 59, 20, ""),
    inventoryEntry("tpu-for-ams-black", 2, 1, 82, 20, ""),
    inventoryEntry("tpu-95a-hf-black", 1, 0, 100, 20, "Not AMS compatible."),
    inventoryEntry("asa-black", 1, 1, 53, 20, ""),
    inventoryEntry("asa-blue", 1, 1, 72, 20, ""),
    inventoryEntry("asa-cf-black", 1, 0, 100, 20, ""),
    inventoryEntry("paht-cf-black", 5, 2, 61, 25, "1 kg engineering rolls.")
  ];

  var starterUsageLog = [
    usageEntry("pla-basic-jade-white", "Gridfinity bins", 84, "2026-04-07"),
    usageEntry("pla-basic-black", "Spool core clips", 36, "2026-04-03"),
    usageEntry("pla-basic-red", "Raspberry Pi case", 63, "2026-03-19"),
    usageEntry("pla-matte-charcoal-black", "Drawer labels", 92, "2026-04-06"),
    usageEntry("pla-matte-marine-blue", "Benchy batch", 48, "2026-03-28"),
    usageEntry("pla-matte-ivory-white", "Cable combs", 61, "2026-03-26"),
    usageEntry("pla-matte-dark-blue", "Desk dock shell", 128, "2026-03-31"),
    usageEntry("pla-wood-rosewood", "Planter sleeve", 97, "2026-03-10"),
    usageEntry("pla-sparkle-royal-purple", "Gift token tray", 54, "2026-02-22"),
    usageEntry("petg-hf-blue", "Hydration cap prototype", 145, "2026-03-21"),
    usageEntry("petg-hf-black", "Jig brackets", 188, "2026-03-30"),
    usageEntry("petg-hf-gray", "Router dust port", 122, "2026-03-25"),
    usageEntry("tpu-for-ams-black", "Foot dampers", 74, "2026-03-14"),
    usageEntry("asa-black", "Enclosure clips", 96, "2026-02-27"),
    usageEntry("asa-blue", "Vent louvers", 111, "2026-03-08"),
    usageEntry("paht-cf-black", "Toolhead bracket", 286, "2026-03-11")
  ];

  window.BambuSeeds = {
    catalog: starterCatalog,
    inventory: starterInventory,
    usageLog: starterUsageLog,
    catalogSources: officialSources,
    helpers: {
      slugify: slugify,
      createGradientSwatch: createGradientSwatch,
      translucentSwatch: translucentSwatch,
      metallicSwatch: metallicSwatch,
      carbonFiberSwatch: carbonFiberSwatch,
      productUrlByMaterial: productUrlByMaterial,
      bambuCodeByMaterial: bambuCodeByMaterial,
      catalogEntry: catalogEntry,
      inventoryEntry: inventoryEntry,
      usageEntry: usageEntry,
      buildCatalogFromPairs: buildCatalogFromPairs,
      dedupeCatalog: dedupeCatalog,
      sortCatalog: sortCatalog
    }
  };
}());
