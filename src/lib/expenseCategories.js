import { allCategories } from "./spending.js";

export function categoryTree(entries) {
  const groups = Object.entries(allCategories).map(([key, item]) => ({
    key, name: item.label, builtin: key, incomeOnly: Boolean(item.incomeOnly), children: [],
  }));
  const byKey = new Map(groups.map((group) => [group.key, group]));
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  for (const entry of entries) {
    if (entry.parentId || entry.builtinParent) continue;
    const group = { ...entry, key: entry.id, builtin: "OTHER", incomeOnly: false, children: [] };
    groups.push(group);
    byKey.set(group.key, group);
  }
  for (const entry of entries) {
    byKey.get(entry.parentId || entry.builtinParent)?.children.push(entry);
  }
  return { groups, byKey, byId };
}

export function expenseCategory(tree, expense) {
  const entry = tree.byId.get(expense.classificationId);
  const group = tree.byKey.get(entry?.parentId || entry?.builtinParent || entry?.id || expense.category)
    || tree.byKey.get("OTHER");
  const subcategory = entry && (entry.parentId || entry.builtinParent) ? entry : null;
  const baseName = group.key === "OTHER" && expense.entryType === "INCOME" ? "Other income" : group.name;
  return { group, subcategory, label: subcategory ? `${baseName} / ${subcategory.name}` : baseName };
}
