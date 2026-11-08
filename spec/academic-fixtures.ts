import { db } from "../src/db/client.js";
import {
  students,
  specialties,
  courses,
  cohorts,
} from "../src/db/schema/index.js";
export async function academicFixture(academyId: string, price = "1000.00") {
  const [student] = await db
    .insert(students)
    .values({ academyId, name: "Student", phone: "0599000000" })
    .returning();
  const [specialty] = await db
    .insert(specialties)
    .values({ academyId, name: "Technology" })
    .returning();
  const [course] = await db
    .insert(courses)
    .values({ academyId, specialtyId: specialty!.id, name: "Course" })
    .returning();
  const [cohort] = await db
    .insert(cohorts)
    .values({
      academyId,
      courseId: course!.id,
      name: "First cohort",
      price,
      startsOn: "2026-01-01",
      endsOn: "2026-01-11",
      trainingType: "regular",
    })
    .returning();
  return {
    student: student!,
    specialty: specialty!,
    course: course!,
    cohort: cohort!,
  };
}
