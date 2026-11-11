import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { db } from "@/db";
import { conversations, users } from "@/db/schema";
import { readSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await readSession();
  if (!session) redirect("/login");
  const [user] = await db().select().from(users).where(eq(users.id, session.id));
  if (!user || !user.active) redirect("/login");
  const [{ count }] = await db().select({ count: sql<number>`count(*)` }).from(conversations).where(eq(conversations.unread, true));
  return <Shell name={user.name} role={user.role} email={user.email} unread={Number(count)}>{children}</Shell>;
}
