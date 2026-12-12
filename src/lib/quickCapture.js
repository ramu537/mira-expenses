import { validDate } from "./expenseForms.js";
import { allCategories, currency, readableDate } from "./spending.js";

/**
 * Builds the capture payload for the inline quick-add bar. It mirrors the AI
 * capture dialog exactly (same text limit, same India-time date rule, same
 * EXPENSE target) so both entry points share one backend flow.
 */
export const QUICK_CAPTURE_LIMIT = 4000;

export function buildQuickCapture({ text = "", hasImages = false, captureDate, today }) {
  const content = String(text).trim();
  if (!content && !hasImages) throw new Error("Type an expense or money received (e.g. “₹250 lunch” or “Salary ₹85,000”), or add a photo.");
  if (content.length > QUICK_CAPTURE_LIMIT) throw new Error("Keep the description within 4,000 characters.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(captureDate || "") || (today && captureDate > today)) {
    throw new Error("Choose today or an earlier date (India time).");
  }
  return { text: content || "Log an expense with AI from image", captureDate, targetDomain: "EXPENSE" };
}
export function expenseReceiptMessage(receipt) {
  const expense = receipt?.details;
  if (expense?.title && Number(expense.amount) > 0) {
    const isIncome = expense.entryType === "INCOME" || Boolean(allCategories[expense.category]?.incomeOnly);
    const category = expense.categoryLabel || allCategories[expense.category]?.label;
    if (isIncome) {
      return `Added ${expense.title} · +${currency.format(expense.amount)}${category ? ` · ${category}` : ""}`;
    }
    return `Logged ${expense.title} · ${currency.format(expense.amount)}${category ? ` · ${category}` : ""}`;
  }
  return receipt?.summary || "Added to your records.";
}

export function savedExpenseLink(organization) {
  const receipt = organization?.receipt;
  const id = String(receipt?.entityRef ?? "");
  return receipt?.targetDomain === "EXPENSE" && !receipt.undoneAt && /^[1-9]\d*$/.test(id)
    ? `/entries/${id}`
    : null;
}

export function savedExpenseMessage(organization) {
  const message = expenseReceiptMessage(organization?.receipt);
  const date = organization?.receipt?.details?.entryDate || organization?.proposal?.fields?.spentOn;
  return validDate(date) ? `${message} · ${readableDate(date, true)}` : message;
}
