import request from "supertest";
import { randomUUID } from "node:crypto";
import { app } from "../../app.js";
import { fixture } from "../../../spec/fixtures.js";
import { academicFixture } from "../../../spec/academic-fixtures.js";
import { teacherFixture } from "../../../spec/teacher-fixtures.js";
import { issueCredential } from "../auth/auth-token.js";
describe("Teachers, time and payments", () => {
  let data: Awaited<ReturnType<typeof fixture>>;
  let academic: Awaited<ReturnType<typeof academicFixture>>;
  let teaching: Awaited<ReturnType<typeof teacherFixture>>;
  let manager: string;
  let accountant: string;
  beforeEach(async () => {
    data = await fixture();
    academic = await academicFixture(data.academyId);
    teaching = await teacherFixture(data.academyId, academic.cohort.id);
    manager = await issueCredential(data.managerId);
    accountant = await issueCredential(data.accountantId);
  });
  const base = () => `/academies/${data.academyId}`;
  const timeBody = (minutes = 90) => ({
    requestId: randomUUID(),
    teacherId: teaching.teacher.id,
    assignmentId: teaching.assignment.id,
    taughtOn: "2026-01-02",
    minutes,
  });
  const payBody = (amount = "50.00") => ({
    requestId: randomUUID(),
    teacherId: teaching.teacher.id,
    amount,
    method: "cash",
    paidOn: "2026-01-03",
  });
  for (const role of ["manager", "accountant"])
    it(`lets ${role} manage teachers and produce earned/paid/outstanding statements`, async () => {
      const token = role === "manager" ? manager : accountant;
      const teacher = await request(app)
        .post(`${base()}/teachers`)
        .auth(token, { type: "bearer" })
        .send({ name: "Another teacher", phone: "12345" })
        .expect(201);
      await request(app)
        .patch(`${base()}/teachers/${teacher.body.id}`)
        .auth(token, { type: "bearer" })
        .send({ name: "Updated" })
        .expect(200);
      await request(app)
        .get(`${base()}/teachers`)
        .auth(token, { type: "bearer" })
        .expect(200);
      await request(app)
        .post(`${base()}/cohort-teachers`)
        .auth(token, { type: "bearer" })
        .send({
          teacherId: teacher.body.id,
          cohortId: academic.cohort.id,
          hourlyRate: "40.00",
        })
        .expect(201);
      const list = await request(app)
        .get(`${base()}/cohort-teachers`)
        .query({ cohortId: academic.cohort.id })
        .auth(token, { type: "bearer" })
        .expect(200);
      expect(list.body.items.length).toBe(2);
      const time = await request(app)
        .post(`${base()}/teaching-time`)
        .auth(token, { type: "bearer" })
        .send(timeBody())
        .expect(201);
      expect(time.body.earned).toBe("90.00");
      const paid = await request(app)
        .post(`${base()}/teacher-payments`)
        .auth(token, { type: "bearer" })
        .send(payBody())
        .expect(201);
      const statement = await request(app)
        .get(`${base()}/teachers/${teaching.teacher.id}/statement`)
        .auth(token, { type: "bearer" })
        .expect(200);
      expect(statement.body.earned).toBe("90.00");
      expect(statement.body.paid).toBe("50.00");
      expect(statement.body.outstanding).toBe("40.00");
      await request(app)
        .post(`${base()}/teaching-time/${time.body.id}/void`)
        .auth(token, { type: "bearer" })
        .send({ reason: "Error" })
        .expect(409);
      await request(app)
        .post(`${base()}/teacher-payments/${paid.body.id}/void`)
        .auth(token, { type: "bearer" })
        .send({ reason: "Error" })
        .expect(200);
      await request(app)
        .post(`${base()}/teaching-time/${time.body.id}/void`)
        .auth(token, { type: "bearer" })
        .send({ reason: "Error" })
        .expect(200);
    });
  it("serializes concurrent teacher payments and deduplicates retries", async () => {
    const input = timeBody();
    await request(app)
      .post(`${base()}/teaching-time`)
      .auth(manager, { type: "bearer" })
      .send(input)
      .expect(201);
    await request(app)
      .post(`${base()}/teaching-time`)
      .auth(manager, { type: "bearer" })
      .send(input)
      .expect(201);
    const results = await Promise.all([
      request(app)
        .post(`${base()}/teacher-payments`)
        .auth(manager, { type: "bearer" })
        .send(payBody("90.00")),
      request(app)
        .post(`${base()}/teacher-payments`)
        .auth(accountant, { type: "bearer" })
        .send(payBody("90.00")),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });
  it("checks dates, amounts and per-day time totals", async () => {
    await request(app)
      .post(`${base()}/teaching-time`)
      .auth(manager, { type: "bearer" })
      .send(timeBody(0))
      .expect(400);
    await request(app)
      .post(`${base()}/teaching-time`)
      .auth(manager, { type: "bearer" })
      .send({ ...timeBody(), taughtOn: "2026-01-11" })
      .expect(409);
    await request(app)
      .post(`${base()}/teaching-time`)
      .auth(manager, { type: "bearer" })
      .send(timeBody(1440))
      .expect(201);
    await request(app)
      .post(`${base()}/teaching-time`)
      .auth(manager, { type: "bearer" })
      .send(timeBody(1))
      .expect(409);
    await request(app)
      .post(`${base()}/teacher-payments`)
      .auth(manager, { type: "bearer" })
      .send(payBody("1440.01"))
      .expect(409);
  });
  it("denies unauthenticated and cross-academy teacher reads, assignments and payments", async () => {
    const otherAcademic = await academicFixture(data.otherAcademyId);
    const other = await teacherFixture(
      data.otherAcademyId,
      otherAcademic.cohort.id,
    );
    await request(app)
      .post(`${base()}/teaching-time`)
      .send(timeBody())
      .expect(401);
    await request(app)
      .get(`/academies/${data.otherAcademyId}/teachers`)
      .auth(manager, { type: "bearer" })
      .expect(403);
    await request(app)
      .get(`${base()}/teachers/${other.teacher.id}`)
      .auth(manager, { type: "bearer" })
      .expect(404);
    await request(app)
      .get(`${base()}/teachers/${other.teacher.id}/statement`)
      .auth(manager, { type: "bearer" })
      .expect(404);
    await request(app)
      .post(`${base()}/cohort-teachers`)
      .auth(accountant, { type: "bearer" })
      .send({
        teacherId: teaching.teacher.id,
        cohortId: otherAcademic.cohort.id,
        hourlyRate: "10.00",
      })
      .expect(404);
    await request(app)
      .post(`${base()}/teaching-time`)
      .auth(accountant, { type: "bearer" })
      .send({ ...timeBody(), assignmentId: other.assignment.id })
      .expect(404);
    await request(app)
      .post(`${base()}/teacher-payments`)
      .auth(accountant, { type: "bearer" })
      .send({ ...payBody(), teacherId: other.teacher.id })
      .expect(404);
  });
  it("deduplicates concurrent retries of the same teacher payment", async () => {
    await request(app)
      .post(`${base()}/teaching-time`)
      .auth(manager, { type: "bearer" })
      .send(timeBody())
      .expect(201);
    const input = payBody("90.00");
    const results = await Promise.all([
      request(app)
        .post(`${base()}/teacher-payments`)
        .auth(manager, { type: "bearer" })
        .send(input),
      request(app)
        .post(`${base()}/teacher-payments`)
        .auth(accountant, { type: "bearer" })
        .send(input),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0]!.body.id).toBe(results[1]!.body.id);
    const statement = await request(app)
      .get(`${base()}/teachers/${teaching.teacher.id}/statement`)
      .auth(manager, { type: "bearer" })
      .expect(200);
    expect(statement.body.payments.length).toBe(1);
    expect(statement.body.outstanding).toBe("0.00");
  });
  it("serializes concurrent time entries under the daily limit", async () => {
    const results = await Promise.all([
      request(app)
        .post(`${base()}/teaching-time`)
        .auth(manager, { type: "bearer" })
        .send(timeBody(800)),
      request(app)
        .post(`${base()}/teaching-time`)
        .auth(accountant, { type: "bearer" })
        .send(timeBody(800)),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});
