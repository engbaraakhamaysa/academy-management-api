import { create } from "../src/modules/teachers/teachers.repository.js";
import { assign } from "../src/modules/teachers/teachers.service.js";
export async function teacherFixture(academyId: string, cohortId: string) {
  const teacher = await create(academyId, {
    name: "Teacher",
    phone: "0599111111",
  });
  const assignment = await assign(academyId, {
    teacherId: teacher.id,
    cohortId,
    hourlyRate: "60.00",
  });
  return { teacher, assignment };
}
