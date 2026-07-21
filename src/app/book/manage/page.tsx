import { PLATFORM_NAME } from "@/lib/branding";
import { SITE_URL } from "@/lib/site";
import { LookupWidget } from "./LookupWidget";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Find your booking",
  robots: { index: false, follow: false },
};

// Code-based entry point: an invitee who doesn't have the emailed manage link can
// find their booking with the booking code + the email they booked with.
export default function FindBookingPage() {
  return (
    <div className="lfx-capture-root min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center text-center mb-8">
          <h1 className="lfx-capture-title text-2xl font-bold">Find your booking</h1>
          <p className="lfx-capture-subtext mt-2 text-sm">
            Enter the booking code from your confirmation email and the email you booked with.
          </p>
        </div>

        <LookupWidget />

        <p className="lfx-mark-subtle mt-6 text-center text-[10px]">
          Powered by{" "}
          <a
            href={SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline-offset-2 hover:underline"
          >
            {PLATFORM_NAME}
          </a>
        </p>
      </div>
    </div>
  );
}
