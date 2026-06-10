import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { env } from "cloudflare:test";
import { loader, action } from "../app/routes/$id";

function makeLoaderArgs(id: string) {
  return {
    request: new Request("http://localhost/test-list"),
    params: { id },
    context: { cloudflare: { env } },
  };
}

function makeActionArgs(id: string, formFields: Record<string, string>) {
  const body = new URLSearchParams(formFields);
  return {
    request: new Request("http://localhost/test-list", {
      method: "POST",
      body,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    }),
    params: { id },
    context: { cloudflare: { env } },
  };
}

describe("$id route", () => {
  const listId = "test-route-list";
  let kv: KVNamespace;

  beforeEach(() => {
    kv = env.TO_DO_LIST;
  });

  afterEach(async () => {
    await kv.delete(listId);
  });

  describe("loader", () => {
    it("returns empty todos array for a new list", async () => {
      const response = await loader(makeLoaderArgs(listId) as never);
      expect(response).toEqual({ todos: [] });
    });

    it("returns existing todos", async () => {
      const todo = {
        id: "abc",
        text: "Test",
        completed: false,
        createdAt: 1000,
      };
      await kv.put(listId, JSON.stringify([todo]));

      const response = await loader(makeLoaderArgs(listId) as never);
      expect(response).toEqual({ todos: [todo] });
    });
  });

  describe("action", () => {
    it("creates a todo with intent=create", async () => {
      const response = await action(
        makeActionArgs(listId, { intent: "create", text: "Buy milk" }) as never,
      );
      expect(response).toEqual({ success: true });

      const stored = await kv.get(listId, "json");
      expect(stored).toHaveLength(1);
      expect((stored as { text: string }[])[0].text).toBe("Buy milk");
    });

    it("returns 400 for create with empty text", async () => {
      const response = (await action(
        makeActionArgs(listId, { intent: "create", text: "" }) as never,
      )) as Response;
      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body).toEqual({ error: "Invalid text" });
    });

    it("returns 400 for create with missing text", async () => {
      const response = (await action(
        makeActionArgs(listId, { intent: "create" }) as never,
      )) as Response;
      expect(response.status).toBe(400);
    });

    it("toggles a todo with intent=toggle", async () => {
      // First create a todo
      await action(
        makeActionArgs(listId, { intent: "create", text: "Toggle me" }) as never,
      );
      const todos = (await kv.get(listId, "json")) as {
        id: string;
        completed: boolean;
      }[];
      const todoId = todos[0].id;
      expect(todos[0].completed).toBe(false);

      // Toggle it
      const response = await action(
        makeActionArgs(listId, { intent: "toggle", id: todoId }) as never,
      );
      expect(response).toEqual({ success: true });

      const updated = (await kv.get(listId, "json")) as {
        id: string;
        completed: boolean;
      }[];
      expect(updated[0].completed).toBe(true);
    });

    it("deletes a todo with intent=delete", async () => {
      // Create a todo
      await action(
        makeActionArgs(listId, { intent: "create", text: "Delete me" }) as never,
      );
      const todos = (await kv.get(listId, "json")) as { id: string }[];
      const todoId = todos[0].id;

      // Delete it
      const response = await action(
        makeActionArgs(listId, { intent: "delete", id: todoId }) as never,
      );
      expect(response).toEqual({ success: true });

      const remaining = (await kv.get(listId, "json")) as unknown[];
      expect(remaining).toHaveLength(0);
    });

    it("returns 400 for invalid intent", async () => {
      const response = (await action(
        makeActionArgs(listId, { intent: "invalid" }) as never,
      )) as Response;
      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body).toEqual({ error: "Invalid intent" });
    });
  });
});
