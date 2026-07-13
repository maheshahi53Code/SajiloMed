import { redirect } from "next/navigation";
import { auth } from "@/auth";

/** Role-based landing after sign-in. */
export default async function GoPage() {
  const session = await auth();
  if (!session) redirect("/login");
  switch (session.user.role) {
    case "PHARMACY":
    case "ADMIN":
      redirect("/portal");
    case "SUPPLIER":
      redirect("/supplier");
    default:
      redirect("/");
  }
}
