import { db } from "../../db/client.js";
import { HttpError } from "../../shared/http.js";
import {
  lockStudent,
  getCohort,
  insertEnrollment,
} from "./enrollments.repository.js";
export async function enroll(
  academyId: string,
  studentId: string,
  cohortId: string,
) {
  return db.transaction(async (tx) => {
    const student = await lockStudent(tx, academyId, studentId);
    if (!student.active) throw new HttpError(409, "Student is archived");
    const cohort = await getCohort(tx, academyId, cohortId);
    return insertEnrollment(tx, academyId, studentId, cohort);
  });
}
