import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { db } from "../src/db/client.js";
import {
  academies,
  users,
  academyMemberships,
} from "../src/db/schema/index.js";
import { fixture, cleanupFixtures } from "./fixtures.js";

describe("Fixture lifecycle", () => {
  it("removes owned records and memberships while preserving unrelated records", async () => {
    const unrelatedId = randomUUID();
    await db
      .insert(academies)
      .values({ id: unrelatedId, name: "Unrelated academy" });
    try {
      const data = await fixture();
      await cleanupFixtures();
      await cleanupFixtures(); // Safe when teardown runs after explicit cleanup.
      expect(
        await db
          .select()
          .from(academies)
          .where(inArray(academies.id, [data.academyId, data.otherAcademyId])),
      ).toEqual([]);
      expect(
        await db
          .select()
          .from(users)
          .where(inArray(users.id, [data.managerId, data.accountantId])),
      ).toEqual([]);
      expect(
        await db
          .select()
          .from(academyMemberships)
          .where(eq(academyMemberships.academyId, data.academyId)),
      ).toEqual([]);
      expect(
        (await db.select().from(academies).where(eq(academies.id, unrelatedId)))
          .length,
      ).toBe(1);
    } finally {
      await db.delete(academies).where(eq(academies.id, unrelatedId));
    }
  });
  it("rolls back academies and users if setup fails before membership creation", async () => {
    let academyIds: string[] = [];
    let userIds: string[] = [];
    await expectAsync(
      fixture(async (records) => {
        academyIds = records.academyIds;
        userIds = records.userIds;
        throw new Error("Simulated membership setup failure");
      }),
    ).toBeRejectedWithError("Simulated membership setup failure");
    expect(academyIds.length).toBe(2);
    expect(
      await db
        .select()
        .from(academies)
        .where(inArray(academies.id, academyIds)),
    ).toEqual([]);
    expect(
      await db.select().from(users).where(inArray(users.id, userIds)),
    ).toEqual([]);
  });
});
