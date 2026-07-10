"use server";

import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// GET all email templates
export async function GET() {
  try {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from("email_templates")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching email templates:", error);
      return NextResponse.json({ error: "Failed to fetch email templates" }, { status: 500 });
    }

    return NextResponse.json({ templates: data });
  } catch (err: any) {
    console.error("Error in GET /api/email-templates:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST create a new email template
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();
    
    const { template_name, subject, body: emailBody, segment, is_active } = body;

    if (!template_name || !subject || !emailBody || !segment) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("email_templates")
      .insert([
        {
          template_name,
          subject,
          body: emailBody,
          segment,
          is_active: is_active ?? true,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("Error creating email template:", error);
      return NextResponse.json({ error: "Failed to create email template" }, { status: 500 });
    }

    return NextResponse.json({ template: data, success: true });
  } catch (err: any) {
    console.error("Error in POST /api/email-templates:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PUT update an email template
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();
    
    const { id, template_name, subject, body: emailBody, segment, is_active } = body;

    if (!id) {
      return NextResponse.json({ error: "Template ID is required" }, { status: 400 });
    }

    const updateData: any = {};
    if (template_name !== undefined) updateData.template_name = template_name;
    if (subject !== undefined) updateData.subject = subject;
    if (emailBody !== undefined) updateData.body = emailBody;
    if (segment !== undefined) updateData.segment = segment;
    if (is_active !== undefined) updateData.is_active = is_active;

    const { data, error } = await supabase
      .from("email_templates")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("Error updating email template:", error);
      return NextResponse.json({ error: "Failed to update email template" }, { status: 500 });
    }

    return NextResponse.json({ template: data, success: true });
  } catch (err: any) {
    console.error("Error in PUT /api/email-templates:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE an email template
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Template ID is required" }, { status: 400 });
    }

    const { error } = await supabase
      .from("email_templates")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Error deleting email template:", error);
      return NextResponse.json({ error: "Failed to delete email template" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error in DELETE /api/email-templates:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}