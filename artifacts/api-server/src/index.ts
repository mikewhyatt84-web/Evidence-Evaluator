import app from "./app";
import { logger } from "./lib/logger";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function ensureEmailPasswordEnabled(): Promise<void> {
  const key = process.env["CLERK_SECRET_KEY"];
  if (!key) return;
  try {
    const res = await fetch("https://api.clerk.com/v1/instance", {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        auth_config: {
          email_address_enabled: true,
          password_min_length: 8,
        },
      }),
    });
    if (res.ok) {
      logger.info("Clerk email/password sign-in confirmed enabled");
    } else {
      logger.warn({ status: res.status }, "Could not verify Clerk email/password setting");
    }
  } catch (err) {
    logger.warn({ err }, "Clerk instance config check failed — skipping");
  }
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  void ensureEmailPasswordEnabled();
});
