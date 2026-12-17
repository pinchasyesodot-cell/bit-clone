import "server-only";
import env from "env-var";

// Read and checked once. A missing or malformed value fails loudly instead of
// surfacing later as "the service is unavailable".
export const API_URL = env.get("API_URL").required().asUrlObject().origin;
