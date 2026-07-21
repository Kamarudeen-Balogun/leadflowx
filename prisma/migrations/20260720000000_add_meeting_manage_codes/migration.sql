-- Public self-service management for a booking (cancel/reschedule) authorized by
-- an unguessable manage token, plus a short human-friendly booking code the
-- invitee can type. Both nullable (existing rows have none) and unique.
ALTER TABLE "meetings" ADD COLUMN "manageToken" TEXT;
ALTER TABLE "meetings" ADD COLUMN "bookingCode" TEXT;

CREATE UNIQUE INDEX "meetings_manageToken_key" ON "meetings"("manageToken");
CREATE UNIQUE INDEX "meetings_bookingCode_key" ON "meetings"("bookingCode");
