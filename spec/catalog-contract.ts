import request from "supertest";
import { app } from "../src/app.js";
import { fixture } from "./fixtures.js";
import { academicFixture } from "./academic-fixtures.js";
import { issueCredential } from "../src/modules/auth/auth-token.js";
export function catalogContract(
  resource: "students" | "specialties" | "courses" | "cohorts",
) {
  describe(`${resource} management`, () => {
    let data: Awaited<ReturnType<typeof fixture>>;
    let academic: Awaited<ReturnType<typeof academicFixture>>;
    let manager: string;
    let accountant: string;
    beforeEach(async () => {
      data = await fixture();
      academic = await academicFixture(data.academyId);
      manager = await issueCredential(data.managerId);
      accountant = await issueCredential(data.accountantId);
    });
    const body = () =>
      ({
        students: { name: "New student", phone: "0599123456" },
        specialties: { name: "New specialty" },
        courses: { name: "New course", specialtyId: academic.specialty.id },
        cohorts: {
          name: "New cohort",
          courseId: academic.course.id,
          price: "1200.00",
          startsOn: "2026-02-01",
          endsOn: "2026-03-01",
          trainingType: "intensive",
        },
      })[resource];
    for (const role of ["manager", "accountant"])
      it(`allows ${role} to create, list, read and update`, async () => {
        const token = role === "manager" ? manager : accountant;
        const path = `/academies/${data.academyId}/${resource}`;
        const result = await request(app)
          .post(path)
          .auth(token, { type: "bearer" })
          .send(body())
          .expect(201);
        await request(app)
          .get(`${path}/${result.body.id}`)
          .auth(token, { type: "bearer" })
          .expect(200);
        const list = await request(app)
          .get(path)
          .auth(token, { type: "bearer" })
          .expect(200);
        expect(list.body.items.length).toBe(2);
        const { courseId: _ignored, ...cohortUpdate } = {
          ...body(),
          courseId: academic.course.id,
        };
        await request(app)
          .patch(`${path}/${result.body.id}`)
          .auth(token, { type: "bearer" })
          .send(
            resource === "cohorts"
              ? { ...cohortUpdate, name: "Updated" }
              : { name: "Updated", active: false },
          )
          .expect(200);
      });
    it("denies missing authentication and cross-academy reads and writes", async () => {
      await request(app)
        .get(`/academies/${data.academyId}/${resource}`)
        .expect(401);
      for (const method of ["get", "post"] as const)
        await request(app)
          [method](`/academies/${data.otherAcademyId}/${resource}`)
          .auth(accountant, { type: "bearer" })
          .send(body())
          .expect(403);
      const other = await academicFixture(data.otherAcademyId);
      const id = {
        students: other.student.id,
        specialties: other.specialty.id,
        courses: other.course.id,
        cohorts: other.cohort.id,
      }[resource];
      const path = `/academies/${data.academyId}/${resource}/${id}`;
      await request(app)
        .get(path)
        .auth(manager, { type: "bearer" })
        .expect(404);
      await request(app)
        .patch(path)
        .auth(manager, { type: "bearer" })
        .send(
          resource === "cohorts"
            ? {
                name: "X",
                price: "1.00",
                startsOn: "2026-01-01",
                endsOn: "2026-01-02",
                trainingType: "regular",
              }
            : { name: "X" },
        )
        .expect(404);
    });
    it("rejects invalid fields and cross-academy relationships", async () => {
      const path = `/academies/${data.academyId}/${resource}`;
      await request(app)
        .post(path)
        .auth(manager, { type: "bearer" })
        .send({ ...body(), name: "" })
        .expect(400);
      await request(app)
        .post(path)
        .auth(manager, { type: "bearer" })
        .send({ ...body(), academyId: data.otherAcademyId })
        .expect(400);
      const other = await academicFixture(data.otherAcademyId);
      if (resource === "courses")
        await request(app)
          .post(path)
          .auth(manager, { type: "bearer" })
          .send({ ...body(), specialtyId: other.specialty.id })
          .expect(400);
      if (resource === "cohorts") {
        await request(app)
          .post(path)
          .auth(manager, { type: "bearer" })
          .send({ ...body(), courseId: other.course.id })
          .expect(400);
        await request(app)
          .post(path)
          .auth(manager, { type: "bearer" })
          .send({ ...body(), endsOn: "2025-01-01" })
          .expect(400);
        await request(app)
          .post(path)
          .auth(manager, { type: "bearer" })
          .send({ ...body(), price: 1.23 })
          .expect(400);
      }
    });
  });
}
