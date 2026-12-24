// Comptes Better Auth (provider credential) — mot de passe commun de démo : DemoBlog1234!
import { auth } from "@/lib/auth";
import users from "./01-users.data";

const DEMO_PASSWORD_HASH = await (await auth.$context).password.hash("DemoBlog1234!");
const CREDENTIAL_ISSUER = "local:credential";

export default users.map((u, idx) => ({
  id: idx < 4 ? `a${idx + 1}${String(idx + 1).repeat(6)}-${String(idx + 1).repeat(4)}-${String(idx + 1).repeat(4)}-${String(idx + 1).repeat(4)}-${String(idx + 1).repeat(12)}` : `acc-${u.id}`,
  accountId: u.id,
  issuer: CREDENTIAL_ISSUER,
  providerId: "credential",
  userId: u.id,
  password: DEMO_PASSWORD_HASH,
  createdAt: u.createdAt,
}));
