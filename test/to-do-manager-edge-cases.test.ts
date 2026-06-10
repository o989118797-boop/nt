import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { TodoManager } from "../app/to-do-manager";
import { env } from "cloudflare:test";

describe("TodoManager edge cases", () => {
  let kv: KVNamespace;

  beforeEach(() => {
    kv = env.TO_DO_LIST;
  });

  afterEach(async () => {
    await kv.delete("todos");
    await kv.delete("custom-key");
  });

  describe("custom todosKey", () => {
    it("stores todos under a custom key", async () => {
      const manager = new TodoManager(kv, "custom-key");
      const todo = await manager.create("Custom key todo");

      const stored = await kv.get("custom-key", "json");
      expect(stored).toHaveLength(1);
      expect((stored as { id: string }[])[0].id).toBe(todo.id);

      // Default key should remain empty
      const defaultStored = await kv.get("todos", "json");
      expect(defaultStored).toBeNull();
    });

    it("isolates lists by key", async () => {
      const manager1 = new TodoManager(kv, "todos");
      const manager2 = new TodoManager(kv, "custom-key");

      await manager1.create("List 1 item");
      await manager2.create("List 2 item");

      const list1 = await manager1.list();
      const list2 = await manager2.list();
      expect(list1).toHaveLength(1);
      expect(list2).toHaveLength(1);
      expect(list1[0].text).toBe("List 1 item");
      expect(list2[0].text).toBe("List 2 item");
    });
  });

  describe("toggle() error handling", () => {
    it("throws when toggling a non-existent todo", async () => {
      const manager = new TodoManager(kv);
      await manager.create("Existing todo");

      await expect(manager.toggle("non-existent-id")).rejects.toThrow(
        "Todo with id non-existent-id not found",
      );
    });

    it("throws when toggling from an empty list", async () => {
      const manager = new TodoManager(kv);
      await expect(manager.toggle("any-id")).rejects.toThrow(
        "Todo with id any-id not found",
      );
    });
  });

  describe("list() with corrupt or non-array data", () => {
    it("returns empty array when KV contains null", async () => {
      await kv.put("todos", "null");
      const manager = new TodoManager(kv);
      const todos = await manager.list();
      expect(todos).toEqual([]);
    });

    it("returns non-array truthy value as-is (documents current behavior)", async () => {
      await kv.put("todos", JSON.stringify({ not: "an array" }));
      const manager = new TodoManager(kv);
      const todos = await manager.list();
      // Current implementation returns truthy non-array values without conversion
      expect(todos).toEqual({ not: "an array" });
    });
  });

  describe("create() generates unique IDs", () => {
    it("creates todos with unique IDs", async () => {
      const manager = new TodoManager(kv);
      const todo1 = await manager.create("First");
      const todo2 = await manager.create("Second");
      const todo3 = await manager.create("Third");

      expect(todo1.id).not.toBe(todo2.id);
      expect(todo2.id).not.toBe(todo3.id);
      expect(todo1.id).not.toBe(todo3.id);
    });
  });

  describe("delete() with non-existent ID", () => {
    it("does not throw and preserves existing todos", async () => {
      const manager = new TodoManager(kv);
      const todo = await manager.create("Keep me");

      // Deleting non-existent should not throw
      await manager.delete("non-existent-id");

      const todos = await manager.list();
      expect(todos).toHaveLength(1);
      expect(todos[0].id).toBe(todo.id);
    });
  });

  describe("toggle() idempotency", () => {
    it("toggling twice returns to original state", async () => {
      const manager = new TodoManager(kv);
      const todo = await manager.create("Toggle test");
      expect(todo.completed).toBe(false);

      await manager.toggle(todo.id);
      const toggled = await manager.toggle(todo.id);
      expect(toggled.completed).toBe(false);
    });
  });
});
