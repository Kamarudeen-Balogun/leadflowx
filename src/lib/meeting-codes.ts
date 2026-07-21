import { prisma } from "./prisma";
import { absoluteUrl } from "./site";
import { generateBookingCode, generateManageToken } from "./scheduling";

/**
 * Allocate a unique { manageToken, bookingCode } pair for a new meeting. Both are
 * globally unique columns, so on the rare collision we retry a few times before
 * giving up (in which case the booking still succeeds, just without self-manage).
 */
export async function allocateMeetingCodes(): Promise<{ manageToken: string; bookingCode: string } | null> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const manageToken = generateManageToken();
    const bookingCode = generateBookingCode();
    const clash = await prisma.meeting.findFirst({
      where: { OR: [{ manageToken }, { bookingCode }] },
      select: { id: true },
    });
    if (!clash) return { manageToken, bookingCode };
  }
  return null;
}

/** Public self-manage URL for a booking, given its manage token. */
export function meetingManageUrl(manageToken: string): string {
  return absoluteUrl(`/book/manage/${manageToken}`);
}
