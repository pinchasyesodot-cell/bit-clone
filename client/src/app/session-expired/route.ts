import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// Server Components cannot change cookies, so a rejected token is cleared here.
export const GET = async () => {
    (await cookies()).delete("token");
    redirect("/login");
};
