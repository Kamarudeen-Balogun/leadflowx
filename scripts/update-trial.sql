UPDATE organizations 
SET "trialEndsAt" = NOW() + INTERVAL '5 days' 
WHERE "trialEndsAt" IS NULL OR "trialEndsAt" > NOW() + INTERVAL '10 days';