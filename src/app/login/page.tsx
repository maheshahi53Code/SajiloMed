import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DEMO_ACCOUNTS = [
  { label: "Pharmacy (Sagarmatha · Gold)", email: "pharmacy@sagarmatha.com.np" },
  { label: "Supplier (wholesaler)", email: "supplier@everest.com.np" },
  { label: "Customer", email: "anjali@example.com" },
  { label: "Admin", email: "admin@sajilomed.com" },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  const session = await auth();
  if (session) redirect(next || "/go");

  async function login(formData: FormData) {
    "use server";
    const nextUrl = (formData.get("next") as string) || "/go";
    try {
      await signIn("credentials", {
        email: formData.get("email"),
        password: formData.get("password"),
        redirectTo: nextUrl,
      });
    } catch (e) {
      if (e instanceof AuthError) {
        redirect(`/login?error=1${nextUrl ? `&next=${encodeURIComponent(nextUrl)}` : ""}`);
      }
      throw e;
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-6">
      <div className="w-full max-w-[420px] rounded-card border border-line bg-card p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-[38px] items-center justify-center rounded-full bg-primary text-[19px] font-bold text-white">
            S
          </div>
          <div>
            <div className="text-[21px] font-bold">SajiloMed</div>
            <div className="text-[12px] text-muted">Sign in to your account</div>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-[10px] bg-warn-fill-red px-4 py-3 text-[13.5px] text-warn-text">
            Invalid email or password.
          </div>
        )}

        <form action={login} className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next ?? ""} />
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" placeholder="you@example.com" required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" placeholder="••••••••" required />
          </div>
          <Button type="submit" variant="dark" size="lg" className="mt-2 w-full">
            Sign in
          </Button>
        </form>

        <div className="mt-6 border-t border-line-soft pt-4">
          <div className="label-caps mb-2 text-muted">Demo accounts · password “sajilomed123”</div>
          <ul className="flex flex-col gap-1 text-[13px] text-body">
            {DEMO_ACCOUNTS.map((a) => (
              <li key={a.email}>
                <span className="font-semibold">{a.label}:</span>{" "}
                <span className="font-mono text-[12px]">{a.email}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
