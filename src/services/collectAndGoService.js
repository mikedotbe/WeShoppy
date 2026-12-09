const COLLECT_AND_GO_CONFIG = {
  baseUrl:
    "https://apip.collectandgo.be/gateway/ecomfoodb2c.eshop.wcsproductviewsearchsvc/v1/store/90004/productview/bySearchTerm",
  storeId: "90004",
  catalogId: "10429",
  langId: "-2", // -2 = FR, -1 = NL
  shopName: "CLPBE",
  mediaBaseUrl: "https://images.collectandgo.be/images/step/JPG",
  headers: {
    Accept: "application/json, text/plain, */*",
    "Content-Type": "application/json",
    Origin: "https://www.collectandgo.be",
    Referer: "https://www.collectandgo.be/",
    "X-Cg-Apikey": "502b657c-624c-11eb-8024-f4d06b721e80",
    Wcauthtoken: "-1002%2CT9ZoTkm1RjZZzVsxELzU2kIWDop2%2BlYPimePjA1QJrU%3D",
  },
};

// Facettes transversales (promos / fêtes) à ignorer si un vrai rayon est présent
const NON_DEPARTMENT_FACET_IDS = new Set(["133007", "51501"]);

function resolveLangId(language) {
  if (language === "nl") return "-1";
  return COLLECT_AND_GO_CONFIG.langId;
}

function getAttributeValue(attributes, identifier) {
  if (!Array.isArray(attributes)) return null;
  const attr = attributes.find((a) => a.identifier === identifier);
  return attr?.values?.[0]?.value ?? null;
}

function getAllBarcodes(attributes) {
  if (!Array.isArray(attributes)) return [];
  const barcodeAttr = attributes.find((a) => a.identifier === "BarcodeType");
  if (!Array.isArray(barcodeAttr?.values)) return [];
  return barcodeAttr.values
    .map((v) => String(v.identifier || "").replace("-GTIN", "").trim())
    .filter(Boolean);
}

function extractCategoryFacets(facetView) {
  if (!Array.isArray(facetView)) return [];
  const catFacet = facetView.find(
    (f) => f?.value === "parentCatgroup_id_search"
  );
  if (!catFacet?.entry) return [];

  const entries = Array.isArray(catFacet.entry)
    ? catFacet.entry
    : [catFacet.entry];

  const mapped = entries
    .map((e) => ({
      id: String(e?.value ?? "").trim(),
      label: String(e?.label ?? "").trim(),
    }))
    .filter((e) => e.id || e.label);

  const departments = mapped.filter((e) => !NON_DEPARTMENT_FACET_IDS.has(e.id));
  return departments.length > 0 ? departments : mapped;
}

function parseEuroPrice(rawPrice) {
  if (rawPrice == null || rawPrice === "") return null;
  const normalized = String(rawPrice).replace(/\s+/g, "").replace(",", ".");
  const num = Number.parseFloat(normalized);
  return Number.isNaN(num) ? null : num;
}

function buildThumbnailUrl(relPath) {
  if (!relPath) return null;
  const cleanRel = String(relPath).trim();
  if (/^https?:\/\//i.test(cleanRel)) return cleanRel;
  const trimmedRel = cleanRel.replace(/^\/+/, "");
  if (!COLLECT_AND_GO_CONFIG.mediaBaseUrl) return null;
  const cleanBase = COLLECT_AND_GO_CONFIG.mediaBaseUrl.replace(/\/+$/, "");

  if (/^images\/step\//i.test(trimmedRel)) {
    return `https://images.collectandgo.be/${trimmedRel}`;
  }
  if (/^step\//i.test(trimmedRel)) {
    return `https://images.collectandgo.be/images/${trimmedRel}`;
  }
  return `${cleanBase}/${trimmedRel}`;
}

function parseContentWeight(contentText) {
  if (!contentText) return null;
  const match = String(contentText).match(
    /(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)\b/i
  );
  if (!match) return null;
  const amount = Number.parseFloat(match[1].replace(",", "."));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const rawUnit = match[2].toLowerCase();
  const unit = rawUnit === "l" ? "L" : rawUnit;
  return { amount, unit };
}

function normalizeBarcodeDigits(code) {
  return String(code ?? "")
    .replace(/\D/g, "")
    .replace(/^0+/, "");
}

function matchesBarcode(product, targetBarcode) {
  const cleanTarget = String(targetBarcode ?? "").trim();
  const normTarget = normalizeBarcodeDigits(cleanTarget);
  if (!cleanTarget) return false;

  const candidates = [product.barcode, ...(product.barcodes || [])].filter(
    Boolean
  );
  return candidates.some((candidate) => {
    const cleanCand = String(candidate).trim();
    if (cleanCand === cleanTarget) return true;
    return (
      normTarget.length >= 8 && normalizeBarcodeDigits(cleanCand) === normTarget
    );
  });
}

function normalizeProduct(item, categoryFacets = []) {
  const priceObj = Array.isArray(item.xprice) ? item.xprice[0] : null;
  const defaultBarcode = getAttributeValue(item.attributes, "DefaultBarcode");
  const allBarcodes = getAllBarcodes(item.attributes);
  const functionalName =
    getAttributeValue(item.attributes, "SEOFunctionalName") || "";
  const variantDescription =
    getAttributeValue(item.attributes, "SEOVariantDescription") || "";

  return {
    source: "collectandgo",
    uniqueId: String(item.uniqueID ?? ""),
    partNumber: String(item.partNumber ?? ""),
    name: item.productLongName || item.name || "",
    functionalName,
    variantDescription,
    categoryFacets,
    categoryLabel: categoryFacets[0]?.label || functionalName || "",
    parentCatalogGroupIds: Array.isArray(item.parentCatalogGroupID)
      ? item.parentCatalogGroupID.map(String)
      : [],
    content: getAttributeValue(item.attributes, "LongNameContent") || "",
    brand:
      getAttributeValue(item.attributes, "SEOBrandName") ||
      getAttributeValue(item.attributes, "BrandName") ||
      "",
    barcode: defaultBarcode ? String(defaultBarcode) : allBarcodes[0] || "",
    barcodes: allBarcodes,
    priceRaw: priceObj?.basePrice ?? null,
    price: parseEuroPrice(priceObj?.basePrice),
    pricePerVolRaw: priceObj?.basePriceVol ?? null,
    pricePerVol: parseEuroPrice(priceObj?.basePriceVol),
    currency: priceObj?.currency || "EUR",
    isAvailable: item.isProductAvailable === "Y",
    buyable: item.buyable === "true" || item.buyable === true,
    nutriscore: getAttributeValue(item.attributes, "NutriscoreLabel"),
    greenscore: getAttributeValue(item.attributes, "GreenscoreLabel"),
    origin: getAttributeValue(item.attributes, "CountryOfOrigin"),
    thumbnailRelPath: item.thumbnail || null,
    thumbnailUrl: buildThumbnailUrl(item.thumbnail),
  };
}

export async function searchCollectAndGo(
  query,
  { pageNumber = 1, pageSize = 20, onlyInStock = true, language = "fr" } = {}
) {
  const trimmed = String(query ?? "").trim();
  if (!trimmed) {
    return {
      items: [],
      totalMatches: 0,
      pageNumber,
      pageSize,
    };
  }

  const encodedTerm = encodeURIComponent(trimmed);
  const params = new URLSearchParams({
    searchSource: "N",
    shopName: COLLECT_AND_GO_CONFIG.shopName,
    pageSize: String(pageSize),
    pageNumber: String(pageNumber),
    orderBy: "1",
    catalogId: COLLECT_AND_GO_CONFIG.catalogId,
    langId: resolveLangId(language),
  });

  if (onlyInStock) {
    params.set(
      "customFilterExpr",
      `x_productstock:${COLLECT_AND_GO_CONFIG.catalogId}_*_Y`
    );
  }

  const url = `${COLLECT_AND_GO_CONFIG.baseUrl}/${encodedTerm}?${params.toString()}`;
  const response = await fetch(url, {
    method: "GET",
    headers: COLLECT_AND_GO_CONFIG.headers,
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    const err = new Error(
      `HTTP ${response.status}${errorBody ? ` : ${errorBody.slice(0, 140)}` : ""}`
    );
    err.status = response.status;
    throw err;
  }

  const data = await response.json();
  const rawItems = Array.isArray(data.catalogEntryView)
    ? data.catalogEntryView
    : [];

  // Les facettes parentCatgroup_id_search correspondent exactement à l'article lorsqu'il y a 1 seul résultat
  const categoryFacets =
    rawItems.length === 1 ? extractCategoryFacets(data.facetView) : [];

  return {
    items: rawItems.map((item) => normalizeProduct(item, categoryFacets)),
    totalMatches: Number(data.recordSetTotalMatches ?? rawItems.length),
    pageNumber,
    pageSize,
  };
}

export async function lookupCollectAndGoBarcodeWithDebug(
  barcode,
  language = "fr"
) {
  const cleanBarcode = String(barcode ?? "").trim();
  if (!cleanBarcode) {
    return { product: null, debugReason: "Code-barres vide" };
  }

  // Colruyt indexe tous les codes-barres (EAN-8, UPC-A, EAN-13) en GTIN-14 avec zéros initiaux
  const searchCandidates = [];
  if (/^\d{8,13}$/.test(cleanBarcode)) {
    searchCandidates.push(cleanBarcode.padStart(14, "0"));
  }
  if (!searchCandidates.includes(cleanBarcode)) {
    searchCandidates.push(cleanBarcode);
  }

  const attempts = [];

  for (const term of searchCandidates) {
    try {
      const { items } = await searchCollectAndGo(term, {
        pageNumber: 1,
        pageSize: 10,
        onlyInStock: false,
        language,
      });

      if (!items.length) {
        attempts.push(`• ${term} → HTTP 200 (0 résultat)`);
        continue;
      }

      const matched =
        items.find((item) => matchesBarcode(item, cleanBarcode)) ||
        (items.length === 1 ? items[0] : null);

      if (matched && matched.name) {
        const catInfo = [
          matched.categoryLabel,
          matched.functionalName &&
          matched.functionalName !== matched.categoryLabel
            ? `Type : ${matched.functionalName}`
            : null,
        ]
          .filter(Boolean)
          .join(" | ");

        return {
          product: {
            ...matched,
            image: matched.thumbnailUrl || null,
            netWeight: parseContentWeight(matched.content),
          },
          debugReason: `OK (${term}) : ${matched.name}${
            catInfo ? `\nRayon C&G : ${catInfo}` : ""
          }`,
        };
      }

      const returnedGtins = items
        .map((i) => i.barcode || "sans-gtin")
        .slice(0, 3)
        .join(", ");
      attempts.push(
        `• ${term} → HTTP 200 (${items.length} art. mais GTIN différent : ${returnedGtins})`
      );
    } catch (err) {
      attempts.push(`• ${term} → ${err?.message || String(err)}`);
      break;
    }
  }

  return {
    product: null,
    debugReason: attempts.join("\n") || "Aucune réponse Collect & Go",
  };
}

export async function lookupCollectAndGoBarcode(barcode, language = "fr") {
  const res = await lookupCollectAndGoBarcodeWithDebug(barcode, language);
  return res.product;
}