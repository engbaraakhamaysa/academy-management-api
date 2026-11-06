import { authKey } from "./modules/auth/credential.service.js";
import { app } from "./app.js";

authKey();
const port = 3000;

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
