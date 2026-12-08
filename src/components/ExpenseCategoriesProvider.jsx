import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../api/client";
import { categoryTree } from "../lib/expenseCategories";

const Categories = createContext(null);
const path = "/expenses/categories";

export function ExpenseCategoriesProvider({ children }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const mounted = useRef(false);

  const refresh = useCallback(async () => {
    const version = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const next = await apiRequest(path);
      if (sequence.current === version) setEntries(Array.isArray(next) ? next : []);
    } catch (err) {
      if (sequence.current === version) setError(err.message);
    } finally {
      if (sequence.current === version) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => { mounted.current = false; sequence.current += 1; };
  }, [refresh]);

  async function save(id, fields, isNew = false) {
    const result = await apiRequest(isNew ? path : `${path}/${id}`, {
      method: isNew ? "POST" : "PATCH",
      body: JSON.stringify(isNew ? { id, ...fields } : fields),
    });
    if (!result?.id) throw new Error("The category change could not be confirmed. Try again.");
    if (mounted.current) {
      setEntries((current) => [...current.filter((entry) => entry.id !== result.id), result]
        .sort((left, right) => left.name.localeCompare(right.name)));
    }
  }

  async function remove(id) {
    await apiRequest(path + "/" + encodeURIComponent(id), { method: "DELETE" });
    if (mounted.current) {
      sequence.current += 1;
      setLoading(false);
      setEntries((current) => current.filter((entry) => entry.id !== id && entry.parentId !== id));
    }
  }

  const tree = useMemo(() => categoryTree(entries), [entries]);
  return <Categories.Provider value={{ tree, loading, error, refresh, save, remove }}>{children}</Categories.Provider>;
}

export function useExpenseCategories() {
  return useContext(Categories);
}
