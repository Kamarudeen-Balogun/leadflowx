import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { decrypt } from "@/lib/encryption";

function createSupabaseClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(request: NextRequest) {
  const supabase = createSupabaseClient();
  try {
    const { data: user } = await supabase.auth.getUser();

    if (!user?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { linkedinUrl, leadId } = await request.json();

    if (!linkedinUrl && !leadId) {
      return NextResponse.json(
        { error: "LinkedIn URL or Lead ID is required" },
        { status: 400 }
      );
    }

    // Get organization ID from user
    const { data: orgData, error: orgError } = await supabase
      .from("users")
      .select("organizationId")
      .eq("id", user.user.id)
      .single();

    if (orgError || !orgData) {
      return NextResponse.json(
        { error: "Organization not found" },
        { status: 404 }
      );
    }

    // Get LinkedIn account for organization
    const { data: linkedinAccount, error: linkedinError } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("platform", "linkedin")
      .eq("organizationId", orgData.organizationId)
      .single();

    if (linkedinError || !linkedinAccount) {
      return NextResponse.json(
        { error: "LinkedIn not connected" },
        { status: 404 }
      );
    }

    // Decrypt access token
    const accessToken = decrypt(linkedinAccount.accessToken);

    // Extract LinkedIn profile ID from URL
    let profileId = linkedinUrl;
    if (linkedinUrl && !linkedinUrl.startsWith("http")) {
      profileId = linkedinUrl;
    } else if (linkedinUrl) {
      // Extract from URL
      const urlParts = linkedinUrl.split("/");
      profileId = urlParts[urlParts.length - 1] || urlParts[urlParts.length - 2];
    }

    // Fetch profile data
    const profileResponse = await fetch(
      `https://api.linkedin.com/v2/people/${profileId}?projection=(id,firstName,lastName,headline,location,summary,positions,educations,skills,publicProfile,profilePicture(displayImage~:playableStreams))`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!profileResponse.ok) {
      const errorData = await profileResponse.json();
      throw new Error(errorData.message || "Failed to fetch profile");
    }

    const profileData = await profileResponse.json();

    // Process profile data
    const processedProfile = {
      id: profileData.id,
      firstName: profileData.firstName?.localized?.en || null,
      lastName: profileData.lastName?.localized?.en || null,
      name: `${profileData.firstName?.localized?.en || ""} ${profileData.lastName?.localized?.en || ""}`.trim(),
      headline: profileData.headline?.localized?.en || null,
      location: profileData.location?.localized?.en || null,
      summary: profileData.summary?.localized?.en || null,
      publicProfile: profileData.publicProfile?.publicProfile?.canonicalStandardUrl || null,
      profilePicture: profileData.profilePicture?.["displayImage~"]?.elements?.[0]?.identifiers?.[0]?.identifier || null,
      positions: processPositions(profileData.positions),
      educations: profileData.educations?.elements?.map((edu: any) => ({
        school: edu.schoolName?.localized?.en || null,
        degree: edu.degree?.localized?.en || null,
        fieldOfStudy: edu.fieldOfStudy?.localized?.en || null,
        startDate: edu.startDate || null,
        endDate: edu.endDate || null,
      })),
      skills: profileData.skills?.elements?.map((skill: any) => skill.skill?.name?.localized?.en || null),
    };

    // If leadId is provided, update the lead
    if (leadId) {
      const { error: updateError } = await supabase
        .from("leads")
        .update({
          aiBio: JSON.stringify(processedProfile),
          title: processedProfile.headline,
          company: processedProfile.positions?.[0]?.company || null,
          location: processedProfile.location,
          linkedin: processedProfile.publicProfile,
        })
        .eq("id", leadId);

      if (updateError) {
        console.error("Error updating lead:", updateError);
      }
    }

    return NextResponse.json({
      success: true,
      profile: processedProfile,
    });
  } catch (err) {
    console.error("LinkedIn profile error:", err);
    return NextResponse.json(
      { error: "Failed to fetch LinkedIn profile" },
      { status: 500 }
    );
  }
}

function processPositions(positions: any) {
  if (!positions?.elements) return [];

  return positions.elements.map((pos: any) => ({
    title: pos.title?.localized?.en || null,
    company: pos.company?.localized?.en || pos.company?.publicProfile?.name?.localized?.en || null,
    companyUrl: pos.company?.publicProfile?.canonicalStandardUrl || null,
    startDate: pos.startDate || null,
    endDate: pos.endDate || null,
    description: pos.description?.localized?.en || null,
    location: pos.location?.localized?.en || null,
  }));
}