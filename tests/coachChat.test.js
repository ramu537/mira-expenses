import test from "node:test";
import assert from "node:assert/strict";
import { conciseSpendingReply, isPendingConversation, recordPath } from "../src/lib/coachChat.js";

test("pending and processing are waiting, completed and failed are not", () => {
  assert.equal(isPendingConversation({ status: "PENDING" }), true);
  assert.equal(isPendingConversation({ status: "PROCESSING" }), true);
  assert.equal(isPendingConversation({ status: "COMPLETED" }), false);
  assert.equal(isPendingConversation({ status: "FAILED" }), false);
});
test("record links refer to actual local records, not arbitrary model URLs", () => {
  assert.equal(recordPath("tasks", { sql: "SELECT id FROM coach_tasks" }, { id: 7 }), "/?task=7");
  assert.equal(recordPath("notes", { sql: "SELECT id FROM coach_notes" }, { id: 9 }), "/?note=9");
  assert.equal(recordPath("portfolio", { sql: "SELECT id, name FROM coach_portfolio_items" }, { id: 14 }), "/investments?item=14");
  assert.equal(recordPath("diary", { sql: "SELECT * FROM coach_diary_entries" },
    { id: 2, entry_date: "2026-10-03" }), "/entry?date=2026-10-03");
  assert.equal(recordPath("tasks", { sql: "SELECT * FROM coach_tasks" }, { id: "javascript:alert(1)" }), null);
});
test("mixed-table results do not invent a source record association", () => {
  assert.equal(recordPath("tasks", { sql: "SELECT t.id FROM coach_tasks t JOIN coach_habits h ON true" }, { id: 7 }), null);
});

test("simple spending lookups keep the total, including paise, from a saved reply", () => {
  assert.equal(
    conciseSpendingReply("How much we spent this month",
      "You have spent a total of ₹200.75 this month (December 2026), based on one recorded expense. August records were excluded. Ask me about your budget."),
    "You have spent a total of ₹200.75 this month (December 2026).",
  );
  assert.equal(conciseSpendingReply("How much did I spend today?", "No expenses were recorded today. Here are some tips."),
    "No expenses were recorded today.");
});

test("a detailed spending question or inconclusive opening keeps the full reply", () => {
  assert.equal(conciseSpendingReply("How much did I spend this month and what changed?", "You spent ₹200."), null);
  assert.equal(conciseSpendingReply("How much did I spend this month on groceries?", "You spent ₹200."), null);
  assert.equal(conciseSpendingReply("How much did I spend this month?", "I could only retrieve a partial history. The total could be ₹200."), null);
});
