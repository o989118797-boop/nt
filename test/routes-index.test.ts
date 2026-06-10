import { describe, it, expect } from "vitest";
import { loader } from "../app/routes/_index";

describe("_index route", () => {
  describe("loader", () => {
    it("redirects to a random ID path", () => {
      const response = loader() as Response;
      expect(response.status).toBe(302);
      const location = response.headers.get("Location");
      expect(location).toMatch(/^\/[A-Za-z0-9_-]+$/);
    });

    it("generates unique IDs on each call", () => {
      const r1 = loader() as Response;
      const r2 = loader() as Response;
      const loc1 = r1.headers.get("Location");
      const loc2 = r2.headers.get("Location");
      expect(loc1).not.toBe(loc2);
    });
  });
});
