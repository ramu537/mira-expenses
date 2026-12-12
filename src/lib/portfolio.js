export const PORTFOLIO_BUCKETS = {
  EQUITY: {
    key: "EQUITY",
    label: "Stocks & Mutual Funds",
    shortLabel: "Stocks & MF",
    role: "Long-term compounding · 7+ yrs",
    defaultRate: 12.0,
    tokenVar: "var(--bucket-equity)",
    emptyHint: "Drop a Zerodha Kite, Coin, or Groww holdings screenshot.",
  },
  METALS: {
    key: "METALS",
    label: "Gold & Silver",
    shortLabel: "Gold & Silver",
    role: "Inflation hedge & store of value",
    defaultRate: 9.5,
    tokenVar: "var(--bucket-metals)",
    emptyHint: "Drop a Paytm/Jar Digital Gold, Gold/Silver ETF, SGB, or physical bullion entry.",
  },
  FD: {
    key: "FD",
    label: "Fixed Deposits",
    shortLabel: "Fixed Deposits",
    role: "Short-to-medium goals · 1–3 yrs",
    defaultRate: 7.0,
    tokenVar: "var(--bucket-fd)",
    emptyHint: "Drop a bank FD screenshot or add principal & interest rate.",
  },
  SAVINGS: {
    key: "SAVINGS",
    label: "Savings",
    shortLabel: "Savings",
    role: "Instant liquidity & emergency buffer",
    defaultRate: 3.5,
    tokenVar: "var(--bucket-savings)",
    emptyHint: "Drop a Paytm, GPay, or bank balance screenshot.",
  },
  BONDS: {
    key: "BONDS",
    label: "Bonds",
    shortLabel: "Bonds",
    role: "Steady fixed income & stability",
    defaultRate: 7.5,
    tokenVar: "var(--bucket-bonds)",
    emptyHint: "Drop an RBI Retail Direct, Wint, or SGB screenshot.",
  },
};

export const BUCKET_ORDER = ["EQUITY", "METALS", "FD", "SAVINGS", "BONDS"];

export const MAX_PORTFOLIO_SCREENSHOTS = 15;
const MAX_PORTFOLIO_FILE_BYTES = 8 * 1024 * 1024;
const MAX_PORTFOLIO_TOTAL_BYTES = 60 * 1024 * 1024;
const ALLOWED_PORTFOLIO_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

export function validatePortfolioImages(fileList) {
  const list = Array.from(fileList || []).filter(Boolean);
  if (list.length > MAX_PORTFOLIO_SCREENSHOTS) {
    throw new Error(`Upload up to ${MAX_PORTFOLIO_SCREENSHOTS} screenshots at a time.`);
  }
  let total = 0;
  for (const file of list) {
    const type = String(file.type || "").toLowerCase();
    const extOk = /\.(jpe?g|png|webp)$/i.test(String(file.name || ""));
    if (!ALLOWED_PORTFOLIO_MIMES.has(type) && !extOk) {
      throw new Error("Choose JPEG, PNG, or WebP screenshots.");
    }
    if (!file.size || file.size <= 0) {
      throw new Error(`"${file.name || "Screenshot"}" is empty.`);
    }
    if (file.size > MAX_PORTFOLIO_FILE_BYTES) {
      throw new Error(`"${file.name || "Screenshot"}" is over 8 MB.`);
    }
    total += file.size;
    if (total > MAX_PORTFOLIO_TOTAL_BYTES) {
      throw new Error("Combined screenshots must be under 60 MB.");
    }
  }
  return list;
}

const inrWhole = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const inrPrecise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatPortfolioInr(value, { precise = false } = {}) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "₹0";
  return (precise ? inrPrecise : inrWhole).format(num);
}

export function formatCompactIndian(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "₹0";
  const abs = Math.abs(num);
  const sign = num < 0 ? "−" : "";
  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(2).replace(/\.00$/, "")} Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(2).replace(/\.00$/, "")} L`;
  }
  return (num < 0 ? "−" : "") + inrWhole.format(abs);
}

/**
 * Parses forgiving Indian inputs such as "2.4L", "1.25 Cr", "45k", "₹1,45,200.50" into a number,
 * or returns null if invalid.
 */
export function parseInrInput(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? Math.round(raw * 100) / 100 : null;
  let text = String(raw).trim();
  if (!text) return null;
  text = text.replace(/₹|INR|Rs\.?|,/gi, "").trim();
  let multiplier = 1;
  if (/(?:crores?|cr)$/i.test(text)) {
    multiplier = 10_000_000;
    text = text.replace(/(?:crores?|cr)$/i, "").trim();
  } else if (/(?:lakhs?|lacs?|l)$/i.test(text)) {
    multiplier = 100_000;
    text = text.replace(/(?:lakhs?|lacs?|l)$/i, "").trim();
  } else if (/k$/i.test(text)) {
    multiplier = 1_000;
    text = text.replace(/k$/i, "").trim();
  }
  if (!/^\d+(?:\.\d{1,4})?$/.test(text)) return null;
  const parsed = Number(text) * multiplier;
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 999_999_999_999) return null;
  return Math.round(parsed * 100) / 100;
}

export function liveAmountPreview(raw) {
  const amount = parseInrInput(raw);
  if (amount === null || amount <= 0) return "";
  if (amount >= 100_000) {
    return `${formatCompactIndian(amount)} (${formatPortfolioInr(amount)})`;
  }
  return formatPortfolioInr(amount, { precise: amount % 1 !== 0 });
}

/**
 * Zero1 by Zerodha Money Audit & Real Purchasing-Power calculator:
 * Compares post-tax expected compounding of each recorded holding against 6% annual inflation.
 */
export function computeZero1Audit(overview, { taxSlab = 0.3, years = 10, inflationRate = 0.06 } = {}) {
  const items = Array.isArray(overview?.items) ? overview.items : [];
  const totalValue = Number(overview?.totalValue || 0);
  if (!items.length || totalValue <= 0) {
    return {
      totalValue: 0,
      beatingInflationValue: 0,
      beatingInflationPercent: 0,
      trailingInflationValue: 0,
      projectedNominal: 0,
      projectedRealTodayInr: 0,
      realGainTodayInr: 0,
      blendedPostTaxCagr: 0,
      insights: [],
    };
  }

  let beatingValue = 0;
  let projectedNominal = 0;

  for (const item of items) {
    const val = Number(item.currentValue || 0);
    if (val <= 0) continue;
    const bucketMeta = PORTFOLIO_BUCKETS[item.bucket] || PORTFOLIO_BUCKETS.SAVINGS;
    const hasCustomRate = item.annualRate !== null && item.annualRate !== undefined && Number(item.annualRate) > 0;
    const recordedRate = hasCustomRate ? Number(item.annualRate) : bucketMeta.defaultRate;

    const grossRate = recordedRate / 100;
    let effectiveAnnualRate;
    if (item.bucket === "SAVINGS" || item.bucket === "FD") {
      // Interest taxed annually at income tax slab (Zero1 Ep 1: 7% FD at 30% slab -> ~4.9% effective)
      effectiveAnnualRate = grossRate * (1 - taxSlab);
    } else if (item.bucket === "BONDS") {
      effectiveAnnualRate = grossRate * (1 - taxSlab * 0.75);
    } else if (item.bucket === "METALS") {
      // Gold & Silver compound as capital assets (~9.5% historical INR appreciation); SGBs may also carry a ~2.5% coupon
      const appreciationRate = hasCustomRate && recordedRate > 4 ? grossRate : bucketMeta.defaultRate / 100;
      const sgbCouponPostTax = hasCustomRate && recordedRate <= 4 ? (recordedRate / 100) * (1 - taxSlab) : 0;
      const futureGross = val * Math.pow(1 + appreciationRate, years);
      const gain = Math.max(0, futureGross - val);
      const futureAfterLtcg = futureGross - gain * 0.125;
      effectiveAnnualRate = Math.pow(futureAfterLtcg / val, 1 / years) - 1 + sgbCouponPostTax;
    } else {
      // Equity compounds tax-deferred; apply ~12.5% LTCG only on the gain at the end of horizon
      const futureGross = val * Math.pow(1 + grossRate, years);
      const gain = Math.max(0, futureGross - val);
      const futureAfterLtcg = futureGross - gain * 0.125;
      effectiveAnnualRate = Math.pow(futureAfterLtcg / val, 1 / years) - 1;
    }

    if (effectiveAnnualRate > inflationRate) {
      beatingValue += val;
    }
    projectedNominal += val * Math.pow(1 + effectiveAnnualRate, years);
  }

  const inflationFactor = Math.pow(1 + inflationRate, years);
  const projectedReal = projectedNominal / inflationFactor;
  const realGain = projectedReal - totalValue;
  const beatingPct = Math.round((beatingValue / totalValue) * 1000) / 10;
  const blendedPostTaxCagr = (Math.pow(projectedNominal / totalValue, 1 / years) - 1) * 100;

  const insights = buildAuditInsights(overview, items, totalValue, beatingPct, taxSlab);

  return {
    totalValue,
    beatingInflationValue: Math.round(beatingValue),
    beatingInflationPercent: beatingPct,
    trailingInflationValue: Math.max(0, Math.round(totalValue - beatingValue)),
    projectedNominal: Math.round(projectedNominal),
    projectedRealTodayInr: Math.round(projectedReal),
    realGainTodayInr: Math.round(realGain),
    blendedPostTaxCagr: Math.round(blendedPostTaxCagr * 10) / 10,
    insights,
  };
}

function buildAuditInsights(overview, items, totalValue, beatingPct, taxSlab) {
  const notes = [];
  const buckets = Object.fromEntries((overview?.buckets || []).map((b) => [b.bucket, b]));
  const savingsVal = Number(buckets.SAVINGS?.totalValue || 0);
  const fdVal = Number(buckets.FD?.totalValue || 0);
  const equityVal = Number(buckets.EQUITY?.totalValue || 0);

  if (beatingPct < 50 && savingsVal + fdVal > 0) {
    const idlePct = Math.round(((savingsVal + fdVal) / totalValue) * 100);
    const slabLabel = Math.round(taxSlab * 100);
    notes.push(
      `${idlePct}% of your recorded money sits in Savings & FDs, which earn below 6% inflation${slabLabel > 0 ? ` after ${slabLabel}% slab tax` : ""}.`
    );
  } else if (beatingPct >= 65) {
    notes.push(`${beatingPct}% of your portfolio is positioned to outpace 6% long-term inflation.`);
  }

  // Single-stock or single-institution concentration check
  const equityItems = items.filter((i) => i.bucket === "EQUITY");
  if (equityVal > 0 && equityItems.length > 0) {
    const stocksTotal = equityItems
      .filter((i) => i.subType === "STOCK")
      .reduce((sum, i) => sum + Number(i.currentValue || 0), 0);
    const mfTotal = equityItems
      .filter((i) => i.subType === "MUTUAL_FUND")
      .reduce((sum, i) => sum + Number(i.currentValue || 0), 0);

    if (stocksTotal > 0 && mfTotal > 0) {
      const mfShare = Math.round((mfTotal / equityVal) * 100);
      const stockShare = 100 - mfShare;
      notes.push(`Equity mix: ${mfShare}% Mutual Funds · ${stockShare}% direct Stocks (Zero1 Core & Satellite target is ~85% broad funds / ~15% stocks).`);
    } else if (stocksTotal > 0 && mfTotal === 0 && equityItems.length <= 4) {
      notes.push("100% of your equity is in individual stocks — adding a broad Nifty/Sensex index fund builds a self-cleansing Core.");
    }
  }

  const metalsVal = Number(buckets.METALS?.totalValue || 0);
  if (metalsVal > 0) {
    const metalItems = items.filter((i) => i.bucket === "METALS");
    const goldTotal = metalItems
      .filter((i) => i.subType === "GOLD")
      .reduce((sum, i) => sum + Number(i.currentValue || 0), 0);
    const silverTotal = metalItems
      .filter((i) => i.subType === "SILVER")
      .reduce((sum, i) => sum + Number(i.currentValue || 0), 0);
    if (goldTotal > 0 && silverTotal > 0) {
      const goldShare = Math.round((goldTotal / metalsVal) * 100);
      notes.push(`Metals mix: ${goldShare}% Gold · ${100 - goldShare}% Silver acting as a store-of-value hedge.`);
    }
  }

  const topSingle = items[0];
  if (topSingle && items.length >= 2) {
    const topShare = Math.round((Number(topSingle.currentValue || 0) / totalValue) * 100);
    if (topShare >= 55) {
      notes.push(`Top concentration: ${topSingle.name}${topSingle.institution ? ` (${topSingle.institution})` : ""} holds ${topShare}% of your entire wealth.`);
    }
  }

  return notes.slice(0, 4);
}

export function buildManualItemPayload(draft) {
  const bucket = draft.bucket || "EQUITY";
  const subType =
    bucket === "EQUITY"
      ? draft.subType === "STOCK"
        ? "STOCK"
        : "MUTUAL_FUND"
      : bucket === "METALS"
        ? draft.subType === "SILVER"
          ? "SILVER"
          : "GOLD"
        : bucket === "FD"
          ? "FIXED_DEPOSIT"
          : bucket === "SAVINGS"
            ? "SAVINGS_ACCOUNT"
            : "BOND";

  const institution = String(draft.institution || "").trim();
  const defaultMetalLabel = subType === "SILVER" ? "Silver" : "Gold";
  const name =
    String(draft.name || "").trim() ||
    (bucket === "SAVINGS"
      ? "Savings Account"
      : bucket === "FD"
        ? "Fixed Deposit"
        : bucket === "METALS" && institution
          ? `${institution} ${defaultMetalLabel}`
          : "");
  if (!name) {
    throw new Error(
      bucket === "EQUITY"
        ? "Enter the stock or mutual fund name."
        : bucket === "METALS"
          ? "Enter the gold or silver holding name (for example 24K Gold Coin or Paytm Digital Gold)."
          : "Enter a name for this holding."
    );
  }

  if ((bucket === "SAVINGS" || bucket === "FD") && !institution) {
    throw new Error("Enter the bank or app name (for example HDFC Bank or Paytm).");
  }

  const currentValue = parseInrInput(draft.currentValue);
  if (currentValue === null || currentValue <= 0) {
    throw new Error(bucket === "SAVINGS" ? "Enter your current account balance." : "Enter a valid current value in ₹.");
  }

  let investedAmount = null;
  if (String(draft.investedAmount ?? "").trim()) {
    investedAmount = parseInrInput(draft.investedAmount);
    if (investedAmount === null) {
      throw new Error("Enter a valid invested amount, or leave it blank.");
    }
  } else if (bucket === "SAVINGS" || bucket === "FD") {
    investedAmount = currentValue;
  }

  let annualRate = null;
  if (String(draft.annualRate ?? "").trim()) {
    const r = Number(String(draft.annualRate).replace("%", "").trim());
    if (!Number.isFinite(r) || r < 0 || r > 100) {
      throw new Error("Enter an annual rate between 0% and 100%.");
    }
    annualRate = Math.round(r * 10000) / 10000;
  }

  const maturityDate = String(draft.maturityDate || "").trim() || null;
  if (maturityDate && !/^\d{4}-\d{2}-\d{2}$/.test(maturityDate)) {
    throw new Error("Use a valid maturity date.");
  }

  let quantity = null;
  if (String(draft.quantity ?? "").trim()) {
    const cleanedQty = String(draft.quantity)
      .replace(/,/g, "")
      .replace(/\s*(?:grams?|gms?|g|units?)$/i, "")
      .trim();
    const q = Number(cleanedQty);
    if (!Number.isFinite(q) || q <= 0) {
      throw new Error("Enter a valid weight in grams or unit quantity, or leave it blank.");
    }
    quantity = Math.round(q * 1_000_000) / 1_000_000;
  }

  return {
    bucket,
    subType,
    name: name.slice(0, 140),
    institution: institution.slice(0, 100),
    symbol: String(draft.symbol || "").trim().toUpperCase().slice(0, 40),
    currentValue,
    investedAmount,
    quantity,
    annualRate,
    maturityDate,
    source: "MANUAL",
    notes: String(draft.notes || "").trim().slice(0, 400),
  };
}
