import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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

    // Get all LinkedIn accounts for organization
    const { data: linkedinAccounts, error: linkedinError } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("platform", "linkedin")
      .eq("organizationId", orgData.organizationId);

    if (linkedinError) {
      throw new Error("Failed to fetch LinkedIn accounts");
    }

    return NextResponse.json({
      accounts: linkedinAccounts || [],
    });
  } catch (err) {
    console.error("LinkedIn accounts error:", err);
    return NextResponse.json(
      { error: "Failed to fetch LinkedIn accounts" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const supabase = createSupabaseClient();
  try {
    const { data: user } = await supabase.auth.getUser();

    if (!user?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get("id");

    if (!accountId) {
      return NextResponse.json(
        { error: "Account ID is required" },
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

    // Delete LinkedIn account
    const { error: deleteError } = await supabase
      .from("social_accounts")
      .delete()
      .eq("id", accountId)
      .eq("organizationId", orgData.organizationId);

    if (deleteError) {
      throw new Error("Failed to delete LinkedIn account");
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("LinkedIn delete error:", err);
    return NextResponse.json(
      { error: "Failed to delete LinkedIn account" },
      { status: 500 }
    );
  }
}