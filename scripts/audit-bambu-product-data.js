#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const PRODUCT_PAGES = [
  { slug: "pla-basic-filament", material: "PLA Basic", htmlFile: "pla-basic.html", productName: "PLA Basic" },
  { slug: "pla-matte", material: "PLA Matte", productName: "PLA Matte" },
  { slug: "pla-silk-upgrade", material: "PLA Silk+", productName: "PLA Silk+" },
  { slug: "pla-translucent", material: "PLA Translucent", productName: "PLA Translucent" },
  { slug: "petg-basic", material: "PETG Basic", productName: "PETG Basic" },
  { slug: "petg-translucent", material: "PETG Translucent", productName: "PETG Translucent" },
  { slug: "pla-tough-upgrade", material: "PLA Tough+", productName: "PLA Tough+" },
  { slug: "petg-hf", material: "PETG HF", productName: "PETG HF" },
  { slug: "pla-silk-multi-color", material: "PLA Silk Multi Color", productName: "PLA Silk Multi Color" },
  { slug: "pla-cf", material: "PLA-CF", productName: "PLA-CF" },
  { slug: "pla-basic-gradient", material: "PLA Basic Gradient", productName: "PLA Basic Gradient" },
  { slug: "pla-sparkle", material: "PLA Sparkle", productName: "PLA Sparkle" },
  { slug: "pla-metal", material: "PLA Metal", productName: "PLA Metal" },
  { slug: "pla-marble", material: "PLA Marble", productName: "PLA Marble" },
  { slug: "pla-galaxy", material: "PLA Galaxy", productName: "PLA Galaxy" },
  { slug: "pla-wood", material: "PLA Wood", productName: "PLA Wood" },
  { slug: "pla-glow", material: "PLA Glow", productName: "PLA Glow" },
  { slug: "tpu-for-ams", material: "TPU for AMS", productName: "TPU for AMS" },
  { slug: "tpu-95a-hf", material: "TPU 95A HF", productName: "TPU 95A HF" },
  { slug: "tpu-85a-tpu-90a", material: "TPU 85A / TPU 90A", productName: "TPU 85A / TPU 90A" },
  { slug: "petg-cf", material: "PETG-CF", productName: "PETG-CF" },
  { slug: "asa-filament", material: "ASA", productName: "ASA" }
];

function normalizeColor(value) {
  return String(value || "")
    .replace(/\(\d+\)$/, "")
    .replace(/^Matte /i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractVariantsFromHtml(html, productName) {
  const variants = new Map();

  Array.from(html.matchAll(/"name":"([^"]+)","skuName":"([^"]+?)\s*\/[^"]+"/g))
    .filter((match) => !productName || match[1] === productName)
    .forEach((match) => {
      const codeMatch = match[2].match(/\((\d+)\)$/);
      const color = normalizeColor(match[2]);

      if (!codeMatch || !color || color === "Nature") {
        return;
      }

      variants.set(color, codeMatch[1]);
    });

  if (!variants.size) {
    const patterns = [
      /propertyValue\\?":\\?"([^"]+?\s*\((\d+)\))\\?"/g,
      /value="([^"]+?\s*\((\d+)\))"/g
    ];

    patterns.forEach((pattern) => {
      Array.from(html.matchAll(pattern)).forEach((match) => {
        const color = normalizeColor(match[1]);
        if (!color || color === "Nature") {
          return;
        }

        variants.set(color, match[2]);
      });
    });
  }

  return Array.from(variants.entries())
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([color, bambuCode]) => ({ color, bambuCode }));
}

function readHtmlFile(slug, htmlDirectory) {
  const page = PRODUCT_PAGES.find((item) => item.slug === slug);
  const fileName = page && page.htmlFile ? page.htmlFile : `${slug}.html`;
  const filePath = path.join(htmlDirectory, fileName);
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : null;
}

function audit(htmlDirectory) {
  return PRODUCT_PAGES.map((page) => {
    const html = readHtmlFile(page.slug, htmlDirectory);
    const extractedVariants = html ? extractVariantsFromHtml(html, page.productName) : [];
    return {
      slug: page.slug,
      material: page.material,
      extractedColors: extractedVariants.map((variant) => variant.color),
      extractedVariants
    };
  });
}

const htmlDirectory = process.argv[2] || "/tmp";
console.log(JSON.stringify(audit(htmlDirectory), null, 2));
