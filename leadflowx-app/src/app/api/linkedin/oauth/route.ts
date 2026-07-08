import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { encrypt } from "@/lib/encryption";

function createSupabaseClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

// LinkedIn OAuth credentials - stored in environment for the app
// In production, these should be managed securely (e.g., AWS Secrets Manager)
const LINKEDIN_CLIENT_ID = process.env.LINKEDIN_CLIENT_ID;
const LINKEDIN_CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET;
const LINKEDIN_REDIRECT_URI = process.env.LINKEDIN_REDIRECT_URI;

export async function GET(request: NextRequest) {
  const supabase = createSupabaseClient();
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  // Handle OAuth error
  if (error) {
    return NextResponse.redirect(
      new URL("/settings?linkedin_error=" + encodeURIComponent(error), request.url)
    );
  }

  // Handle OAuth callback
  if (code) {
    if (!LINKEDIN_CLIENT_ID || !LINKEDIN_CLIENT_SECRET) {
      return NextResponse.redirect(
        new URL("/settings?linkedin_error=LinkedIn credentials not configured", request.url)
      );
    }

    try {
      // Exchange authorization code for access token
      const tokenResponse = await fetch(
        "https://www.linkedin.com/oauth/v2/accessToken",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            code: code,
            client_id: LINKEDIN_CLIENT_ID,
            client_secret: LINKEDIN_CLIENT_SECRET,
            redirect_uri: LINKEDIN_REDIRECT_URI || "http://localhost:3000/api/linkedin/oauth",
          }),
        }
      );

      const tokenData = await tokenResponse.json();

      if (!tokenResponse.ok) {
        throw new Error(tokenData.error_description || "Failed to get access token");
      }

      // Get user profile
      const profileResponse = await fetch(
        "https://api.linkedin.com/v2/me?projection=(id,firstName,lastName,profilePicture(displayImage~:playableStreams))",
        {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
          },
        }
      );

      const profileData = await profileResponse.json();

      // Get email address
      const emailResponse = await fetch(
        "https://api.linkedin.com/v2/emailAddress?q=members&projection=(elements*(handle~))",
        {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
          },
        }
      );

      const emailData = await emailResponse.json();
      const email =
        emailData.elements?.[0]?.["handle~"]?.emailAddress || null;

      // Get organization ID from session
      const { data: user } = await supabase.auth.getUser();
      if (!user?.user) {
        return NextResponse.redirect(
          new URL("/login?linkedin_error=Authentication required", request.url)
        );
      }

      const { data: orgData } = await supabase
        .from("users")
        .select("organizationId")
        .eq("id", user.user.id)
        .single();

      if (!orgData) {
        return NextResponse.redirect(
          new URL("/settings?linkedin_error=Organization not found", request.url)
        );
      }

      // Check if social account already exists
      const { data: existingAccount } = await supabase
        .from("social_accounts")
        .select("id")
        .eq("platform", "linkedin")
        .eq("platformAccountId", profileData.id)
        .eq("organizationId", orgData.organizationId)
        .single();

      if (existingAccount) {
        // Update existing account
        const { error: updateError } = await supabase
          .from("social_accounts")
          .update({
            accessToken: encrypt(tokenData.access_token),
            refreshToken: tokenData.refresh_token
              ? encrypt(tokenData.refresh_token)
              : null,
            tokenExpiry: tokenData.expires_in
              ? new Date(Date.now() + tokenData.expires_in * 1000)
              : null,
            scopes: JSON.stringify(tokenData.scope?.split(" ") || []),
            username: profileData.firstName?.localized?.en || null,
            displayName: `${profileData.firstName?.localized?.en || ""} ${profileData.lastName?.localized?.en || ""}`.trim(),
            profileUrl: `https://www.linkedin.com/in/${profileData.id}`,
            avatarUrl: profileData.profilePicture?.["displayImage~"]?.elements?.[0]?.identifiers?.[0]?.identifier || null,
            lastSyncAt: new Date(),
            isActive: true,
          })
          .eq("id", existingAccount.id);

        if (updateError) {
          console.error("Error updating LinkedIn account:", updateError);
        }
      } else {
        // Create new social account
        const { error: insertError } = await supabase
          .from("social_accounts")
          .insert({
            platform: "linkedin",
            platformAccountId: profileData.id,
            accessToken: encrypt(tokenData.access_token),
            refreshToken: tokenData.refresh_token
              ? encrypt(tokenData.refresh_token)
              : null,
            tokenExpiry: tokenData.expires_in
              ? new Date(Date.now() + tokenData.expires_in * 1000)
              : null,
            scopes: JSON.stringify(tokenData.scope?.split(" ") || []),
            username: profileData.firstName?.localized?.en || null,
            displayName: `${profileData.firstName?.localized?.en || ""} ${profileData.lastName?.localized?.en || ""}`.trim(),
            profileUrl: `https://www.linkedin.com/in/${profileData.id}`,
            avatarUrl: profileData.profilePicture?.["displayImage~"]?.elements?.[0]?.identifiers?.[0]?.identifier || null,
            organizationId: orgData.organizationId,
            lastSyncAt: new Date(),
            isActive: true,
          });

        if (insertError) {
          console.error("Error inserting LinkedIn account:", insertError);
        }
      }

      // Redirect back to settings with success message
      return NextResponse.redirect(
        new URL("/settings?linkedin_success=true", request.url)
      );
    } catch (err) {
      console.error("LinkedIn OAuth error:", err);
      return NextResponse.redirect(
        new URL(
          "/settings?linkedin_error=" +
            encodeURIComponent(err instanceof Error ? err.message : "Unknown error"),
          request.url
        )
      );
    }
  }

  // If no code, redirect to LinkedIn OAuth
  const redirectUrl = new URL("/auth/linkedin", request.url);
  return NextResponse.redirect(redirectUrl);
}

export async function POST(request: NextRequest) {
  const supabase = createSupabaseClient();
  try {
    if (!LINKEDIN_CLIENT_ID || !LINKEDIN_CLIENT_SECRET) {
      return NextResponse.json(
        { error: "LinkedIn credentials not configured" },
        { status: 500 }
      );
    }

    const { data: user } = await supabase.auth.getUser();

    if (!user?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    // Get organization ID from user
    const { data: orgData } = await supabase
      .from("users")
      .select("organizationId")
      .eq("id", user.user.id)
      .single();

    if (!orgData) {
      return NextResponse.json(
        { error: "Organization not found" },
        { status: 404 }
      );
    }

    // Check if LinkedIn is already connected
    const { data: existingAccount } = await supabase
      .from("social_accounts")
      .select("id")
      .eq("platform", "linkedin")
      .eq("organizationId", orgData.organizationId)
      .single();

    if (existingAccount) {
      return NextResponse.json(
        { error: "LinkedIn is already connected" },
        { status: 409 }
      );
    }

    // Generate OAuth URL
    const oauthUrl = new URL("https://www.linkedin.com/oauth/v2/authorization");
    oauthUrl.searchParams.set("response_type", "code");
    oauthUrl.searchParams.set("client_id", LINKEDIN_CLIENT_ID);
    oauthUrl.searchParams.set("redirect_uri", LINKEDIN_REDIRECT_URI || "http://localhost:3000/api/linkedin/oauth");
    oauthUrl.searchParams.set("state", Math.random().toString(36).substring(2));
    oauthUrl.searchParams.set("scope", "openid profile email w_member_social");

    return NextResponse.json({ oauthUrl: oauthUrl.toString() });
  } catch (err) {
    console.error("LinkedIn OAuth error:", err);
    return NextResponse.json(
      { error: "Failed to initiate LinkedIn OAuth" },
      { status: 500 }
    );
  }
}