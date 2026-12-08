export function analysisEngineLabel(analysis) {
  const engine = String(analysis?.engine || "").toUpperCase();
  if (engine.includes("OPENROUTER")) return "OpenRouter + calculated evidence";
  if (engine.includes("GEMINI")) return "Gemini + calculated evidence";
  if (analysis?.engine === "EXTERNAL_MCP") return "Assistant + calculated evidence";
  return "Calculated from expenses and budgets";
}

export function freshnessLabel(value) {
  if (!value) return "Calculated when opened";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Calculated when opened" : `Updated ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(date)} IST`;
}
