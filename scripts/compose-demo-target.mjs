export const composeDemoDatabase = "esapiens_docker_demo";

export function isComposeDemoTarget(url) {
  return (
    process.env.APP_ENV === "compose-demo" &&
    process.env.NODE_ENV === "development" &&
    process.env.COMPOSE_PROJECT_NAME === "esapiens-docker-demo" &&
    url.protocol === "postgresql:" &&
    url.hostname === "postgres" &&
    url.port === "5432" &&
    url.pathname === `/${composeDemoDatabase}` &&
    url.username === "esapiens" &&
    !url.search &&
    !url.hash
  );
}

export async function verifyComposeDemoDatabase(client) {
  const {
    rows: [target],
  } = await client.query(
    "SELECT current_database() AS name, current_user AS username",
  );
  if (target.name !== composeDemoDatabase || target.username !== "esapiens")
    throw new Error(
      "El destino de PostgreSQL no corresponde a la demo Docker.",
    );
}
