export function assertLocalSeedTarget(env: NodeJS.ProcessEnv): void {
  const reject = () => {
    throw new Error(
      "Seed requires NODE_ENV=development and an explicitly designated loopback database ending in _local",
    );
  };
  if (
    env.NODE_ENV !== "development" ||
    !env.DATABASE_URL ||
    !env.LOCAL_SEED_DATABASE
  )
    reject();
  let url: URL;
  try {
    url = new URL(env.DATABASE_URL!);
  } catch {
    reject();
    return;
  }
  const database = url.pathname.slice(1);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.search !== "" ||
    url.hash !== "" ||
    !/^[a-z][a-z0-9_]*_local$/.test(database) ||
    database !== env.LOCAL_SEED_DATABASE
  )
    reject();
}
