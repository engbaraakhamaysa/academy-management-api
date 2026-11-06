import { pool } from "../../src/db/client.js";
import { cleanupFixtures } from "../fixtures.js";
afterEach(async () => {
  await cleanupFixtures();
});
afterAll(async () => {
  await pool.end();
});
