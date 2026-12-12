import { apiRequest } from "./client";

export const portfolioApi = {
  overview() {
    return apiRequest("/portfolio");
  },
  create(item) {
    return apiRequest("/portfolio", {
      method: "POST",
      body: JSON.stringify(item),
    });
  },
  update(id, item) {
    return apiRequest(`/portfolio/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(item),
    });
  },
  remove(id) {
    return apiRequest(`/portfolio/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
  extract(text, files = []) {
    if (!files || files.length === 0) {
      return apiRequest("/portfolio/extract-text", {
        method: "POST",
        body: JSON.stringify({ text: text || "" }),
      });
    }
    const form = new FormData();
    if (text && text.trim()) {
      form.append("text", text.trim());
    }
    for (const file of files) {
      form.append("images", file);
    }
    return apiRequest("/portfolio/extract", {
      method: "POST",
      body: form,
    });
  },
  saveBatch(items, deleteRollupIds = []) {
    return apiRequest("/portfolio/batch", {
      method: "POST",
      body: JSON.stringify(
        deleteRollupIds && deleteRollupIds.length > 0 ? { items, deleteRollupIds } : { items }
      ),
    });
  },
  undoBatch(batchId) {
    return apiRequest(`/portfolio/batch/${encodeURIComponent(batchId)}/undo`, {
      method: "POST",
    });
  },
};
