import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { decrypt } from "@/lib/encryption";

function createSupabaseClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function GET(request: NextRequest) {
  const supabase = createSupabaseClient();
  try {
    const { data: user } = await supabase.auth.getUser();

    if (!user?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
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

    // Fetch connections
    const connectionsResponse = await fetch(
      "https://api.linkedin.com/v2/connections?q=viewer&projection=(elements*(connectionContext~))",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!connectionsResponse.ok) {
      const errorData = await connectionsResponse.json();
      throw new Error(errorData.message || "Failed to fetch connections");
    }

    const connectionsData = await connectionsResponse.json();

    // Process connections
    const connections = connectionsData.elements?.map((conn: any) => {
      const connectionContext = conn.connectionContext;
      const firstName = connectionContext?.firstName;
      const lastName = connectionContext?.lastName;
      const headline = connectionContext?.headline;
      const location = connectionContext?.location;
      const publicProfile = connectionContext?.publicProfile;

      return {
        id: conn.id,
        firstName: firstName?.localized?.en || null,
        lastName: lastName?.localized?.en || null,
        headline: headline?.localized?.en || null,
        location: location?.localized?.en || null,
        publicProfile: publicProfile?.publicProfile?.canonicalStandardUrl || null,
        profilePicture: conn.profilePicture?.["displayImage~"]?.elements?.[0]?.identifiers?.[0]?.identifier || null,
        connectedAt: conn.timestamp || null,
      };
    });

    return NextResponse.json({
      connections,
      total: connections?.length || 0,
    });
  } catch (err) {
    console.error("LinkedIn connections error:", err);
    return NextResponse.json(
      { error: "Failed to fetch LinkedIn connections" },
      { status: 500 }
    );
  }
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

    // Fetch connections
    const connectionsResponse = await fetch(
      "https://api.linkedin.com/v2/connections?q=viewer&projection=(elements*(connectionContext~))",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!connectionsResponse.ok) {
      const errorData = await connectionsResponse.json();
      throw new Error(errorData.message || "Failed to fetch connections");
    }

    const connectionsData = await connectionsResponse.json();

    // Get request body to check for specific connection IDs
    const body = await request.json();
    const selectedConnectionIds = body.connectionIds;

    // Filter connections if specific IDs are provided
    let connectionsToImport = connectionsData.elements || [];
    if (selectedConnectionIds && selectedConnectionIds !== 'all') {
      connectionsToImport = connectionsData.elements?.filter((conn: any) => 
        selectedConnectionIds.includes(conn.id)
      ) || [];
    }

    // Process and import connections as leads
    const importedCount = await Promise.all(
      connectionsToImport.map(async (conn: any) => {
        const connectionContext = conn.connectionContext;
        const firstName = connectionContext?.firstName;
        const lastName = connectionContext?.lastName;
        const headline = connectionContext?.headline;
        const location = connectionContext?.location;

        // Check if lead already exists
        const email = `${firstName?.toLowerCase()?.replace(/\s/g, ".")}.${lastName?.toLowerCase()?.replace(/\s/g, ".")}@linkedin.com`;

        const { data: existingLead } = await supabase
          .from("leads")
          .select("id")
          .eq("email", email)
          .eq("organizationId", orgData.organizationId)
          .single();

        if (existingLead) {
          return 0; // Lead already exists
        }

        // Create new lead from connection
        const { error: insertError } = await supabase
          .from("leads")
          .insert({
            name: `${firstName?.localized?.en || ""} ${lastName?.localized?.en || ""}`.trim(),
            email: email,
            title: headline?.localized?.en || null,
            company: headline?.localized?.en
              ? headline.localized.en.split(" at ")[1] || null
              : null,
            location: location?.localized?.en || null,
            linkedin: `https://www.linkedin.com/in/${conn.id}`,
            source: "LINKEDIN",
            pipelineStage: "INBOUND",
            organizationId: orgData.organizationId,
          });

        if (insertError) {
          console.error("Error inserting lead:", insertError);
          return 0;
        }

        return 1;
      })
    );

    const totalImported = importedCount.reduce((sum, count) => sum + count, 0);

    // Update last sync time
    await supabase
      .from("social_accounts")
      .update({ lastSyncAt: new Date() })
      .eq("id", linkedinAccount.id);

    return NextResponse.json({
      success: true,
      imported: totalImported,
      total: connectionsToImport.length,
    });
  } catch (err) {
    console.error("LinkedIn import error:", err);
    return NextResponse.json(
      { error: "Failed to import LinkedIn connections" },
      { status: 500 }
    );
  }
}
