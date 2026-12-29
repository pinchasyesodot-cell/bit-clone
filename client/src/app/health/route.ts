// For Docker's healthcheck: the server is up and answering.
export const GET = () => Response.json({ status: "ok" });
