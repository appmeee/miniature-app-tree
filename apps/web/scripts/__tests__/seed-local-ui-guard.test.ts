import { describe, expect, it } from "vitest";
import { assertLocalSeedTarget } from "../seed-local-ui-guard";

const localUrl =
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres?sslmode=disable";

describe("assertLocalSeedTarget", () => {
  it("accepts a 127.0.0.1 database outside production", () => {
    expect(() =>
      assertLocalSeedTarget({ DATABASE_URL: localUrl, NODE_ENV: "development" }),
    ).not.toThrow();
  });

  it("accepts localhost when NODE_ENV is unset", () => {
    expect(() =>
      assertLocalSeedTarget({
        DATABASE_URL: "postgresql://u:p@localhost:5432/db",
      }),
    ).not.toThrow();
  });

  it("refuses when DATABASE_URL is missing", () => {
    expect(() => assertLocalSeedTarget({ NODE_ENV: "development" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("refuses when DATABASE_URL cannot be parsed", () => {
    expect(() => assertLocalSeedTarget({ DATABASE_URL: "not a url" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("refuses a remote host", () => {
    expect(() =>
      assertLocalSeedTarget({
        DATABASE_URL: "postgresql://u:p@db.example.com:5432/db",
      }),
    ).toThrow(/local/i);
  });

  it("refuses a host that only starts with localhost", () => {
    expect(() =>
      assertLocalSeedTarget({
        DATABASE_URL: "postgresql://u:p@localhost.example.com:5432/db",
      }),
    ).toThrow(/local/i);
  });

  it("refuses a remote host that names 127.0.0.1 in the credentials or query", () => {
    expect(() =>
      assertLocalSeedTarget({
        DATABASE_URL: "postgresql://127.0.0.1:x@db.example.com/db",
      }),
    ).toThrow(/local/i);
    expect(() =>
      assertLocalSeedTarget({
        DATABASE_URL: "postgresql://u:p@db.example.com/db?host=127.0.0.1",
      }),
    ).toThrow(/local/i);
  });

  it("refuses production even for a local database", () => {
    expect(() =>
      assertLocalSeedTarget({ DATABASE_URL: localUrl, NODE_ENV: "production" }),
    ).toThrow(/production/i);
  });

  it("refuses a host query parameter that overrides the hostname", () => {
    expect(() =>
      assertLocalSeedTarget({
        DATABASE_URL: "postgresql://u:p@localhost:5432/db?host=db.example.com",
      }),
    ).toThrow(/host/i);
  });

  it("refuses a socket path in the host query parameter", () => {
    expect(() =>
      assertLocalSeedTarget({
        DATABASE_URL:
          "postgresql://u:p@127.0.0.1:5432/db?host=%2Fvar%2Frun%2Fpostgresql",
      }),
    ).toThrow(/host/i);
  });

  it("refuses a protocol other than postgres or postgresql", () => {
    expect(() =>
      assertLocalSeedTarget({ DATABASE_URL: "mysql://u:p@127.0.0.1:3306/db" }),
    ).toThrow(/protocol/i);
  });

  it("accepts the postgres protocol alias", () => {
    expect(() =>
      assertLocalSeedTarget({ DATABASE_URL: "postgres://u:p@localhost/db" }),
    ).not.toThrow();
  });
});
