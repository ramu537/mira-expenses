import { categories } from "./spending.js";

export function categoryTree(entries) {
  const groups = Object.entries(categories).map(([key, item]) => ({
    key, name: item.label, builtin: key, children: [],
  }));
  const byKey = new Map(groups.map((group) => [group.key, group]));
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  for (const entry of entries) {
    if (entry.parentId || entry.builtinParent) continue;
    const group = { ...entry, key: entry.id, builtin: "OTHER", children: [] };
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
  return { group, subcategory, label: subcategory ? `${group.name} / ${subcategory.name}` : group.name };
}
