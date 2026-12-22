import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { paginationQuerySchema } from "../../src/utils/pagination";
import {
  boolQuerySchema,
  emptyToUndefined,
  idParamSchema,
  moneySchema,
  searchQuerySchema,
  slugParamSchema,
  slugSchema,
  sortOrderSchema,
} from "../../src/utils/validation";
import "../setup/env";

test("moneySchema : chaîne décimale uniquement", () => {
  for (const value of ["19.90", "19.9", "19", "99999999.99", " 19.90 "]) {
    const parsed = moneySchema.safeParse(value);
    assert.equal(parsed.success, true, `devrait accepter ${value}`);
    assert.equal(parsed.success ? parsed.data : null, value.trim());
  }

  for (const value of ["", "abc", "-1", "19.999", "1e3", "123456789", ".5", "19,90"]) {
    assert.equal(moneySchema.safeParse(value).success, false, `devrait refuser ${value}`);
  }

  // Un nombre JSON (flottant) n'est jamais accepté pour un montant.
  assert.equal(moneySchema.safeParse(19.9).success, false);
  assert.equal(moneySchema.safeParse(19).success, false);
});

test("emptyToUndefined : chaîne vide ou espaces traitée comme absente", () => {
  const schema = emptyToUndefined(slugSchema);
  assert.equal(schema.parse(""), undefined);
  assert.equal(schema.parse("   "), undefined);
  assert.equal(schema.parse("my-slug"), "my-slug");
  assert.equal(schema.safeParse("Bad Slug").success, false);

  const boolSchema = emptyToUndefined(boolQuerySchema);
  assert.equal(boolSchema.parse(""), undefined);
  assert.equal(boolSchema.parse("true"), true);
  assert.equal(boolSchema.parse("false"), false);
  assert.equal(boolSchema.safeParse("yes").success, false);
});

test("searchQuerySchema : trim, borne et vide → absent", () => {
  assert.equal(searchQuerySchema.parse(""), undefined);
  assert.equal(searchQuerySchema.parse("   "), undefined);
  assert.equal(searchQuerySchema.parse("  shirt  "), "shirt");
  assert.equal(searchQuerySchema.safeParse("x".repeat(100)).success, true);
  assert.equal(searchQuerySchema.safeParse("x".repeat(101)).success, false);
  assert.equal(searchQuerySchema.safeParse(123).success, false);
});

test("slugParamSchema : slug valide, clés inconnues retirées", () => {
  const parsed = slugParamSchema.parse({ slug: "chemise-ete", extra: "ignored" });
  assert.deepEqual(parsed, { slug: "chemise-ete" });
  assert.equal(slugParamSchema.safeParse({ slug: "Pas Un Slug" }).success, false);
  assert.equal(slugParamSchema.safeParse({}).success, false);
});

test("sortOrderSchema : asc ou desc uniquement", () => {
  assert.equal(sortOrderSchema.parse("asc"), "asc");
  assert.equal(sortOrderSchema.parse("desc"), "desc");
  assert.equal(sortOrderSchema.safeParse("ASC").success, false);
  assert.equal(sortOrderSchema.safeParse("up").success, false);
});

test("idParamSchema : UUID uniquement", () => {
  assert.deepEqual(idParamSchema.parse({ id: "3f1c2f9e-6a1b-4c5e-9d7a-2b3c4d5e6f70", x: "y" }), {
    id: "3f1c2f9e-6a1b-4c5e-9d7a-2b3c4d5e6f70",
  });
  assert.equal(idParamSchema.safeParse({ id: "123" }).success, false);
  assert.equal(idParamSchema.safeParse({}).success, false);
});

test("paginationQuerySchema : défauts, coercition et bornes", () => {
  assert.deepEqual(paginationQuerySchema.parse({}), { page: 1, pageSize: 20 });
  assert.deepEqual(paginationQuerySchema.parse({ page: "2", pageSize: "100" }), {
    page: 2,
    pageSize: 100,
  });
  assert.deepEqual(paginationQuerySchema.parse({ page: "1", pageSize: "1", utm: "x" }), {
    page: 1,
    pageSize: 1,
  });

  for (const input of [
    { page: "0" },
    { page: "-1" },
    { page: "abc" },
    { page: "1.5" },
    { page: "" },
    { pageSize: "101" },
    { pageSize: "0" },
    { pageSize: "" },
    { page: ["1", "2"] },
  ]) {
    assert.equal(paginationQuerySchema.safeParse(input).success, false, JSON.stringify(input));
  }
});

test("boolQuerySchema : true/false stricts", () => {
  assert.equal(boolQuerySchema.parse("true"), true);
  assert.equal(boolQuerySchema.parse("false"), false);
  assert.equal(boolQuerySchema.safeParse("1").success, false);
  assert.equal(boolQuerySchema.safeParse("TRUE").success, false);
});

test("emptyToUndefined conserve le type inféré", () => {
  const schema = z.object({ q: emptyToUndefined(z.string().max(5)) });
  type Parsed = z.infer<typeof schema>;
  const empty: Parsed = schema.parse({ q: "" });
  assert.equal(empty.q, undefined);
  assert.equal(schema.parse({ q: "abc" }).q, "abc");
  assert.equal(schema.safeParse({ q: "abcdef" }).success, false);
});
