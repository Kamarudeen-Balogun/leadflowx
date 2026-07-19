import { redirect } from "next/navigation";

// Lead Capture tools now live under Settings. Keep this route as a permanent
// redirect so existing bookmarks and shared links continue to work.
export default function CaptureRedirect() {
  redirect("/settings/lead-capture");
}
