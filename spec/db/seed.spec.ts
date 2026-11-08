import { assertLocalSeedTarget } from "../../src/db/local-seed-target.js";
import { execFileSync } from "node:child_process";

describe("Local seed target guard", () => {
  const valid = {
    NODE_ENV: "development",
    DATABASE_URL: "postgresql://postgres@localhost:5432/academy_local",
    LOCAL_SEED_DATABASE: "academy_local",
  };
  it("accepts only an explicitly designated local development database", () => {
    expect(() => assertLocalSeedTarget(valid)).not.toThrow();
  });
  it("rejects production, test, undesignated, remote and mismatched targets", () => {
    for (const patch of [
      { NODE_ENV: "production" },
      { NODE_ENV: "test" },
      { NODE_ENV: "" },
      { LOCAL_SEED_DATABASE: "" },
      { LOCAL_SEED_DATABASE: "different_local" },
      {
        DATABASE_URL: "postgresql://postgres@localhost/academy_test",
        LOCAL_SEED_DATABASE: "academy_test",
      },
      {
        DATABASE_URL: "postgresql://postgres@localhost/production",
        LOCAL_SEED_DATABASE: "production",
      },
      { DATABASE_URL: "postgresql://postgres@remote.example/academy_local" },
      {
        DATABASE_URL:
          "postgresql://postgres@localhost/academy_local?host=remote.example",
      },
      { DATABASE_URL: "invalid" },
    ])
      expect(() => assertLocalSeedTarget({ ...valid, ...patch })).toThrowError(
        /Seed requires/,
      );
  });
  it("rejects the real seed command before attempting to connect to a test target", () => {
    let output = "";
    try {
      execFileSync(process.execPath, ["dist/src/db/seed.js"], {
        env: {
          ...process.env,
          NODE_ENV: "test",
          DATABASE_URL: "postgresql://secret@localhost:1/academy_test",
        },
        stdio: "pipe",
      });
      fail("Seed should reject test mode");
    } catch (error) {
      output = String((error as { stderr: Buffer }).stderr);
    }
    expect(output).toContain("Seed requires");
    expect(output).not.toContain("ECONNREFUSED");
    expect(output).not.toContain("postgresql://secret");
  });
});
