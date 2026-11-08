import { db } from "../src/db/client.js";
import { courses, cohorts } from "../src/db/schema/index.js";
import { academicFixture } from "./academic-fixtures.js";
import { enroll } from "../src/modules/enrollments/enrollments.service.js";
export async function financialFixture(academyId: string) {
  const data = await academicFixture(academyId);
  const first = await enroll(academyId, data.student.id, data.cohort.id);
  const [course] = await db
    .insert(courses)
    .values({
      academyId,
      name: "Second course",
      specialtyId: data.specialty.id,
    })
    .returning();
  const [cohort] = await db
    .insert(cohorts)
    .values({
      academyId,
      courseId: course!.id,
      name: "Second cohort",
      price: "500.00",
      startsOn: "2026-02-01",
      endsOn: "2026-02-11",
      trainingType: "regular",
    })
    .returning();
  const second = await enroll(academyId, data.student.id, cohort!.id);
  return { ...data, first, second, secondCohort: cohort! };
}
