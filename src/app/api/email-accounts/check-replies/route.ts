import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { checkEmailReplies } from "@/lib/email-listener";

// Reply-checking opens IMAP/Gmail connections which can be slow. Ask Vercel for
// a longer budget than the 10s default so a legitimately slow mailbox doesn't
// hard-timeout. (On plans that cap below this, the internal timeouts in
// checkEmailReplies still keep the request bounded and return partial results.)
export const maxDuration = 60;

export async function POST() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    // Scope to the caller's own mailboxes: a user clicking "Check Replies"
    // must never connect to other orgs' accounts, and scanning only their own
    // keeps the work inside the serverless time budget.
    const result = await checkEmailReplies(auth.organizationId);
    return NextResponse.json({
      success: true,
      checked: result.checked,
      replies: result.replies,
      message: result.replies > 0
        ? `Checked ${result.checked} email(s), found ${result.replies} reply(ies)`
        : `Checked ${result.checked} email(s), no new replies`,
    });
  } catch (error: any) {
    console.error("[CheckReplies] Failed:", error.message);
    // Return a friendly error instead of 500
    return NextResponse.json({
      success: false,
      checked: 0,
      replies: 0,
      error: error.message || "Failed to check replies",
      message: "Failed to check replies — please try again",
    }, { status: 200 });
  }
}
