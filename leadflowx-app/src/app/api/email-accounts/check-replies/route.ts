import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { checkEmailReplies } from "@/lib/email-listener";

export async function POST() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const result = await checkEmailReplies();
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
