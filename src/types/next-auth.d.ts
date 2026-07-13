import type { Role } from "@/generated/prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      role: Role;
      pharmacyId: string | null;
      supplierId: string | null;
    };
  }

  interface User {
    role: Role;
    pharmacyId?: string | null;
    supplierId?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: Role;
    pharmacyId?: string | null;
    supplierId?: string | null;
  }
}
