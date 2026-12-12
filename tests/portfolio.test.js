import assert from "node:assert/strict";
import test from "node:test";
import {
  BUCKET_ORDER,
  buildManualItemPayload,
  computeZero1Audit,
  formatCompactIndian,
  formatPortfolioInr,
  liveAmountPreview,
  MAX_PORTFOLIO_SCREENSHOTS,
  parseInrInput,
  PORTFOLIO_BUCKETS,
  validatePortfolioImages,
} from "../src/lib/portfolio.js";

test("parseInrInput handles Indian Lakh, Crore, thousand, comma, and currency symbols", () => {
  assert.equal(parseInrInput("2.4L"), 240_000);
  assert.equal(parseInrInput("2.45 Lakhs"), 245_000);
  assert.equal(parseInrInput("1.25 Cr"), 12_500_000);
  assert.equal(parseInrInput("45k"), 45_000);
  assert.equal(parseInrInput("₹1,45,200.50"), 145_200.5);
  assert.equal(parseInrInput("INR 80,000"), 80_000);
  assert.equal(parseInrInput(150_000), 150_000);
  assert.equal(parseInrInput(""), null);
  assert.equal(parseInrInput("abc"), null);
  assert.equal(parseInrInput("-500"), null);
});

test("formatCompactIndian and liveAmountPreview format Lakh and Crore amounts cleanly", () => {
  assert.equal(formatCompactIndian(85_000), "₹85,000");
  assert.equal(formatCompactIndian(240_000), "₹2.40 L");
  assert.equal(formatCompactIndian(10_000_000), "₹1 Cr");
  assert.equal(formatPortfolioInr(145200), "₹1,45,200");
  assert.match(liveAmountPreview("2.5L"), /₹2\.50 L \(₹2,50,000\)/);
  assert.equal(liveAmountPreview(""), "");
});

test("computeZero1Audit returns zeroed state when portfolio is empty", () => {
  const empty = computeZero1Audit({ totalValue: 0, buckets: [], items: [] });
  assert.equal(empty.totalValue, 0);
  assert.equal(empty.beatingInflationPercent, 0);
  assert.equal(empty.projectedRealTodayInr, 0);
  assert.deepEqual(empty.insights, []);
});

test("computeZero1Audit accounts for income tax slab on FDs and Savings against 6% inflation", () => {
  const overview = {
    totalValue: 1_000_000,
    buckets: [
      { bucket: "FD", totalValue: 600_000 },
      { bucket: "SAVINGS", totalValue: 200_000 },
      { bucket: "EQUITY", totalValue: 200_000 },
      { bucket: "BONDS", totalValue: 0 },
    ],
    items: [
      { id: 1, bucket: "FD", subType: "FIXED_DEPOSIT", name: "SBI FD", institution: "SBI", currentValue: 600_000, annualRate: 7.0 },
      { id: 2, bucket: "SAVINGS", subType: "SAVINGS_ACCOUNT", name: "Paytm Savings", institution: "Paytm", currentValue: 200_000, annualRate: 3.5 },
      { id: 3, bucket: "EQUITY", subType: "MUTUAL_FUND", name: "Nifty 50 Index Fund", institution: "Zerodha Coin", currentValue: 200_000, annualRate: null },
    ],
  };

  // At 30% tax slab: 7% FD -> 4.9% post-tax (< 6% inflation), so only Equity (20%) beats inflation
  const at30 = computeZero1Audit(overview, { taxSlab: 0.3, years: 10, inflationRate: 0.06 });
  assert.equal(at30.beatingInflationValue, 200_000);
  assert.equal(at30.beatingInflationPercent, 20);
  assert.equal(at30.trailingInflationValue, 800_000);
  assert.ok(at30.insights.some((note) => /80% of your recorded money sits in Savings & FDs/.test(note)));

  // At 0% tax slab: 7% FD -> 7.0% (> 6% inflation), so FD + Equity (80%) beat inflation
  const at0 = computeZero1Audit(overview, { taxSlab: 0, years: 10, inflationRate: 0.06 });
  assert.equal(at0.beatingInflationValue, 800_000);
  assert.equal(at0.beatingInflationPercent, 80);
  assert.ok(at0.projectedRealTodayInr > at30.projectedRealTodayInr);
});

test("computeZero1Audit surfaces Core vs Satellite Equity and Gold/Silver Metals insights", () => {
  const overview = {
    totalValue: 700_000,
    buckets: [
      { bucket: "EQUITY", totalValue: 500_000 },
      { bucket: "METALS", totalValue: 200_000 },
    ],
    items: [
      { id: 1, bucket: "EQUITY", subType: "MUTUAL_FUND", name: "UTI Nifty 50", currentValue: 400_000 },
      { id: 2, bucket: "METALS", subType: "GOLD", name: "SGB 2031", currentValue: 150_000, annualRate: 2.5 },
      { id: 3, bucket: "EQUITY", subType: "STOCK", name: "TCS", currentValue: 100_000 },
      { id: 4, bucket: "METALS", subType: "SILVER", name: "Nippon Silver ETF", currentValue: 50_000 },
    ],
  };
  const audit = computeZero1Audit(overview, { taxSlab: 0.3, years: 10 });
  assert.equal(audit.beatingInflationPercent, 100);
  assert.ok(audit.insights.some((note) => /80% Mutual Funds · 20% direct Stocks/.test(note)));
  assert.ok(audit.insights.some((note) => /Metals mix: 75% Gold · 25% Silver/.test(note)));
});

test("buildManualItemPayload adapts fields cleanly across all five buckets", () => {
  assert.equal(BUCKET_ORDER.length, 5);
  for (const key of BUCKET_ORDER) {
    assert.ok(PORTFOLIO_BUCKETS[key]);
  }

  const equity = buildManualItemPayload({
    bucket: "EQUITY",
    subType: "STOCK",
    name: "HDFC Bank",
    institution: "Zerodha Kite",
    symbol: "hdfcbank",
    currentValue: "2.4L",
    investedAmount: "2L",
  });
  assert.equal(equity.subType, "STOCK");
  assert.equal(equity.symbol, "HDFCBANK");
  assert.equal(equity.currentValue, 240_000);
  assert.equal(equity.investedAmount, 200_000);

  const gold = buildManualItemPayload({
    bucket: "METALS",
    subType: "GOLD",
    name: "24K Gold Coin",
    institution: "Physical",
    currentValue: "1.6L",
    investedAmount: "1.25L",
    quantity: "20g",
  });
  assert.equal(gold.subType, "GOLD");
  assert.equal(gold.currentValue, 160_000);
  assert.equal(gold.investedAmount, 125_000);
  assert.equal(gold.quantity, 20);

  const digitalSilver = buildManualItemPayload({
    bucket: "METALS",
    subType: "SILVER",
    name: "",
    institution: "Paytm",
    currentValue: "45k",
    quantity: "480 gm",
  });
  assert.equal(digitalSilver.subType, "SILVER");
  assert.equal(digitalSilver.name, "Paytm Silver");
  assert.equal(digitalSilver.quantity, 480);

  const savings = buildManualItemPayload({
    bucket: "SAVINGS",
    institution: "Paytm Payments Bank",
    currentValue: "₹84,500",
  });
  assert.equal(savings.subType, "SAVINGS_ACCOUNT");
  assert.equal(savings.name, "Savings Account");
  assert.equal(savings.currentValue, 84_500);
  assert.equal(savings.investedAmount, 84_500);

  const fd = buildManualItemPayload({
    bucket: "FD",
    institution: "ICICI Bank",
    currentValue: "5L",
    annualRate: "7.25%",
    maturityDate: "2027-08-15",
  });
  assert.equal(fd.subType, "FIXED_DEPOSIT");
  assert.equal(fd.annualRate, 7.25);
  assert.equal(fd.maturityDate, "2027-08-15");

  assert.throws(() => buildManualItemPayload({ bucket: "SAVINGS", institution: "", currentValue: "5000" }), /bank or app name/i);
  assert.throws(() => buildManualItemPayload({ bucket: "EQUITY", name: "", currentValue: "5000" }), /stock or mutual fund name/i);
  assert.throws(() => buildManualItemPayload({ bucket: "METALS", name: "", institution: "", currentValue: "5000" }), /gold or silver holding name/i);
});

test("validatePortfolioImages accepts 13-15 real screenshots and rejects >15, >8MB, or non-image files", () => {
  assert.equal(MAX_PORTFOLIO_SCREENSHOTS, 15);
  const thirteenValid = Array.from({ length: 13 }, (_, idx) => ({
    name: `shot_${idx + 1}.jpg`,
    type: "image/jpeg",
    size: 450_000,
  }));
  const validRes = validatePortfolioImages(thirteenValid);
  assert.equal(validRes.length, 13);

  const sixteen = Array.from({ length: 16 }, (_, idx) => ({
    name: `shot_${idx + 1}.jpg`,
    type: "image/jpeg",
    size: 200_000,
  }));
  assert.throws(() => validatePortfolioImages(sixteen), /up to 15 screenshots/i);

  const oversized = [{ name: "huge.png", type: "image/png", size: 9 * 1024 * 1024 }];
  assert.throws(() => validatePortfolioImages(oversized), /over 8 MB/i);

  const badType = [{ name: "statement.pdf", type: "application/pdf", size: 120_000 }];
  assert.throws(() => validatePortfolioImages(badType), /JPEG, PNG, or WebP/i);
});
