import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TeamChatClient } from "@/components/chat/TeamChatClient";
import { ChatUpgradePrompt } from "@/components/chat/ChatUpgradePrompt";

export const metadata = {
  title: "Team Chat · LeadFlowX",
};

export default async function ChatPage() {
  const auth = await getAuthContext();
  // Middleware already gates /chat behind a session; this is a defensive backstop.
  if (!auth) redirect("/auth/login");

  // Chat is a team feature — Individual accounts can't use it. Gate server-side
  // (the nav link is also hidden for them, but this covers direct navigation).
  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { accountType: true },
  });

  if (org?.accountType === "individual") {
    return <ChatUpgradePrompt canUpgrade={auth.userRole === "owner"} />;
  }

  return <TeamChatClient />;
}
