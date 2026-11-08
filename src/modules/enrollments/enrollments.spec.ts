import request from "supertest";
import { app } from "../../app.js";
import { db } from "../../db/client.js";
import { cohorts } from "../../db/schema/index.js";
import { fixture } from "../../../spec/fixtures.js";
import { academicFixture } from "../../../spec/academic-fixtures.js";
import { issueCredential } from "../auth/auth-token.js";
import { eq } from "drizzle-orm";
describe("Enrollment creation", () => {
  let data: Awaited<ReturnType<typeof fixture>>;
  let academic: Awaited<ReturnType<typeof academicFixture>>;
  let token: string;
  beforeEach(async () => {
    data = await fixture();
    academic = await academicFixture(data.academyId);
    token = await issueCredential(data.accountantId);
  });
  it("snapshots agreed price and supports multiple courses for the same student", async () => {
    const path = `/academies/${data.academyId}/enrollments`;
    const result = await request(app)
      .post(path)
      .auth(token, { type: "bearer" })
      .send({ studentId: academic.student.id, cohortId: academic.cohort.id })
      .expect(201);
    await db
      .update(cohorts)
      .set({ price: "2000.00" })
      .where(eq(cohorts.id, academic.cohort.id));
    const read = await request(app)
      .get(`${path}/${result.body.id}`)
      .auth(token, { type: "bearer" })
      .expect(200);
    expect(read.body.fee).toBe("1000.00");
    await request(app)
      .post(path)
      .auth(token, { type: "bearer" })
      .send({ studentId: academic.student.id, cohortId: academic.cohort.id })
      .expect(409);
    const other = await academicFixture(data.academyId);
    await request(app)
      .post(path)
      .auth(token, { type: "bearer" })
      .send({ studentId: academic.student.id, cohortId: other.cohort.id })
      .expect(201);
    const list = await request(app)
      .get(path)
      .query({ studentId: academic.student.id })
      .auth(token, { type: "bearer" })
      .expect(200);
    expect(list.body.items.length).toBe(2);
  });
  it("validates input and denies unauthenticated and cross-academy enrollment writes", async () => {
    const path = `/academies/${data.academyId}/enrollments`;
    const other = await academicFixture(data.otherAcademyId);
    await request(app).post(path).send({}).expect(401);
    await request(app)
      .post(path)
      .auth(token, { type: "bearer" })
      .send({ studentId: "bad", cohortId: academic.cohort.id })
      .expect(400);
    await request(app)
      .post(path)
      .auth(token, { type: "bearer" })
      .send({ studentId: academic.student.id, cohortId: other.cohort.id })
      .expect(404);
    await request(app)
      .post(path)
      .auth(token, { type: "bearer" })
      .send({ studentId: other.student.id, cohortId: academic.cohort.id })
      .expect(404);
    await request(app)
      .get(`/academies/${data.otherAcademyId}/enrollments`)
      .query({ studentId: other.student.id })
      .auth(token, { type: "bearer" })
      .expect(403);
  });
});
