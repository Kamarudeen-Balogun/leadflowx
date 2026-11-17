import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertCronAuth } from "@/lib/cron-auth";
import { getMarketingControls } from "@/lib/marketing-email";

// Email templates for subscription reminders
const EMAIL_TEMPLATES = {
  ending_soon: {
    subject: "Your Free Trial is Ending Soon!",
    html: (daysRemaining: number) => `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Free Trial Ending Soon</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5;">
        <div style="background: white; border-radius: 12px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #1a1a1a; margin: 0;">LeadFlowX</h1>
            <p style="color: #666; margin: 5px 0 0;">Your AI-Powered Lead Generation Platform</p>
          </div>

          <h2 style="color: #1a1a1a; margin-top: 0;">Your Free Trial is Ending Soon!</h2>
          
          <p style="color: #333; line-height: 1.6;">
            Hello there,
          </p>
          
          <p style="color: #333; line-height: 1.6;">
            Your <strong>7-day free trial</strong> is ending in <strong>${daysRemaining} day${daysRemaining > 1 ? 's' : ''}</strong>!
          </p>

          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 10px; padding: 20px; margin: 25px 0; color: white; text-align: center;">
            <h3 style="margin: 0 0 10px 0;">What happens when your trial ends?</h3>
            <p style="margin: 0; opacity: 0.9;">
              After your trial ends, you'll need to either:
            </p>
            <ul style="text-align: left; margin: 15px 0; padding-left: 20px; opacity: 0.9;">
              <li>Subscribe to a paid plan to continue using all features</li>
              <li>Watch ads to earn credits for continued access</li>
            </ul>
          </div>

          <h3 style="color: #1a1a1a;">Keep Using LeadFlowX</h3>
          
          <p style="color: #333; line-height: 1.6;">
            Don't worry! You have two easy options to keep using LeadFlowX:
          </p>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 20px 0;">
            <div style="background: #f0f7ff; border-radius: 8px; padding: 20px; text-align: center;">
              <div style="font-size: 40px; margin-bottom: 10px;">💳</div>
              <h4 style="margin: 0 0 10px 0;">Subscribe Now</h4>
              <p style="margin: 0; color: #666; font-size: 14px;">
                Get unlimited access to all features with our monthly or yearly plans.
              </p>
            </div>
            <div style="background: #f0f7ff; border-radius: 8px; padding: 20px; text-align: center;">
              <div style="font-size: 40px; margin-bottom: 10px;">📺</div>
              <h4 style="margin: 0 0 10px 0;">Watch Ads</h4>
              <p style="margin: 0; color: #666; font-size: 14px;">
                Watch short ads to earn credits and keep using the platform for free.
              </p>
            </div>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="${process.env.NEXT_PUBLIC_APP_URL}/subscription" 
               style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 40px; border-radius: 8px; text-decoration: none; font-weight: bold; margin: 10px;">
              Upgrade Your Plan
            </a>
            <a href="${process.env.NEXT_PUBLIC_APP_URL}/subscription" 
               style="display: inline-block; background: #667eea; color: white; padding: 15px 40px; border-radius: 8px; text-decoration: none; font-weight: bold; margin: 10px;">
              Watch Ads to Earn Credits
            </a>
          </div>

          <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

          <p style="color: #666; font-size: 12px; text-align: center;">
            If you have any questions or need help, feel free to reach out to our support team.
          </p>

          <p style="color: #666; font-size: 12px; text-align: center;">
            Best regards,<br>
            <strong>The LeadFlowX Team</strong>
          </p>
        </div>

        <div style="text-align: center; padding: 20px; color: #999; font-size: 12px;">
          <p>You're receiving this email because you're using LeadFlowX.</p>
          <p>© ${new Date().getFullYear()} LeadFlowX. All rights reserved.</p>
        </div>
      </body>
      </html>
    `,
    text: (daysRemaining: number) => `
      Your Free Trial is Ending Soon!
      
      Hello there,
      
      Your 7-day free trial is ending in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}!
      
      What happens when your trial ends?
      - Subscribe to a paid plan to continue using all features
      - Watch ads to earn credits for continued access
      
      Keep Using LeadFlowX
      
      You have two easy options to keep using LeadFlowX:
      
      1. Subscribe Now
         Get unlimited access to all features with our monthly or yearly plans.
      
      2. Watch Ads
         Watch short ads to earn credits and keep using the platform for free.
      
      Upgrade Your Plan: ${process.env.NEXT_PUBLIC_APP_URL}/subscription
      Watch Ads to Earn Credits: ${process.env.NEXT_PUBLIC_APP_URL}/subscription
      
      If you have any questions or need help, feel free to reach out to our support team.
      
      Best regards,
      The LeadFlowX Team
    `,
  },
  ended: {
    subject: "Your Free Trial Has Ended",
    html: () => `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Free Trial Ended</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5;">
        <div style="background: white; border-radius: 12px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #1a1a1a; margin: 0;">LeadFlowX</h1>
            <p style="color: #666; margin: 5px 0 0;">Your AI-Powered Lead Generation Platform</p>
          </div>

          <h2 style="color: #1a1a1a; margin-top: 0;">Your Free Trial Has Ended</h2>
          
          <p style="color: #333; line-height: 1.6;">
            Hello there,
          </p>
          
          <p style="color: #333; line-height: 1.6;">
            Your <strong>7-day free trial</strong> has ended. To continue using LeadFlowX, you now have two options:
          </p>

          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 10px; padding: 20px; margin: 25px 0; color: white; text-align: center;">
            <h3 style="margin: 0 0 10px 0;">Keep Using LeadFlowX</h3>
            <p style="margin: 0; opacity: 0.9;">
              Choose from these options:
            </p>
            <ul style="text-align: left; margin: 15px 0; padding-left: 20px; opacity: 0.9;">
              <li>Subscribe to a paid plan for unlimited access</li>
              <li>Watch ads to earn credits for continued use</li>
            </ul>
          </div>

          <h3 style="color: #1a1a1a;">Your Options</h3>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 20px 0;">
            <div style="background: #f0f7ff; border-radius: 8px; padding: 20px; text-align: center;">
              <div style="font-size: 40px; margin-bottom: 10px;">💳</div>
              <h4 style="margin: 0 0 10px 0;">Subscribe</h4>
              <p style="margin: 0; color: #666; font-size: 14px;">
                Get unlimited access to all features with our monthly or yearly plans.
              </p>
            </div>
            <div style="background: #f0f7ff; border-radius: 8px; padding: 20px; text-align: center;">
              <div style="font-size: 40px; margin-bottom: 10px;">📺</div>
              <h4 style="margin: 0 0 10px 0;">Watch Ads</h4>
              <p style="margin: 0; color: #666; font-size: 14px;">
                Watch short ads to earn credits and keep using the platform for free.
              </p>
            </div>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="${process.env.NEXT_PUBLIC_APP_URL}/subscription" 
               style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 40px; border-radius: 8px; text-decoration: none; font-weight: bold; margin: 10px;">
              Upgrade Your Plan
            </a>
            <a href="${process.env.NEXT_PUBLIC_APP_URL}/subscription" 
               style="display: inline-block; background: #667eea; color: white; padding: 15px 40px; border-radius: 8px; text-decoration: none; font-weight: bold; margin: 10px;">
              Watch Ads to Earn Credits
            </a>
          </div>

          <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

          <p style="color: #666; font-size: 12px; text-align: center;">
            If you have any questions or need help, feel free to reach out to our support team.
          </p>

          <p style="color: #666; font-size: 12px; text-align: center;">
            Best regards,<br>
            <strong>The LeadFlowX Team</strong>
          </p>
        </div>

        <div style="text-align: center; padding: 20px; color: #999; font-size: 12px;">
          <p>You're receiving this email because you're using LeadFlowX.</p>
          <p>© ${new Date().getFullYear()} LeadFlowX. All rights reserved.</p>
        </div>
      </body>
      </html>
    `,
    text: () => `
      Your Free Trial Has Ended
      
      Hello there,
      
      Your 7-day free trial has ended. To continue using LeadFlowX, you now have two options:
      
      1. Subscribe to a paid plan for unlimited access
      2. Watch ads to earn credits for continued use
      
      Upgrade Your Plan: ${process.env.NEXT_PUBLIC_APP_URL}/subscription
      Watch Ads to Earn Credits: ${process.env.NEXT_PUBLIC_APP_URL}/subscription
      
      If you have any questions or need help, feel free to reach out to our support team.
      
      Best regards,
      The LeadFlowX Team
    `,
  },
};

// Send email function
async function sendEmail(to: string, subject: string, html: string, text: string) {
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `LeadFlowX <${process.env.RESEND_FROM_EMAIL || 'noreply@codeflowx.dev'}>`,
        to,
        subject,
        html,
        text,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('[Email] Error sending email:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[Email] Exception:', error);
    return false;
  }
}

export async function POST(request: NextRequest) {
  // Server-to-server trial-reminder trigger — same trust model as /api/cron/*.
  // Requires the Bearer CRON_SECRET (fail-closed if unset). Previously this was
  // fully unauthenticated: anyone could POST an organizationId to email that
  // org's owner and read the owner's address back out of the response.
  const denied = assertCronAuth(request);
  if (denied) return denied;

  try {
    // Both "ending soon" and "ended" are automated follow-ups. Keep them
    // paused with the lifecycle master switch; welcome and OTP email bypasses
    // this policy through the auth routes.
    const controls = await getMarketingControls();
    if (!controls.globalEnabled) {
      return NextResponse.json({
        success: true,
        paused: 'global',
        message: 'Subscription reminder email is paused by the platform administrator',
      });
    }

    const body = await request.json();
    const { organizationId, daysRemaining } = body;

    if (!organizationId) {
      return NextResponse.json({ error: "Organization ID is required" }, { status: 400 });
    }

    // Get organization and user email
    const organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        users: {
          select: {
            email: true,
            name: true,
          },
        },
      },
    });

    if (!organization || organization.users.length === 0) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const userEmail = organization.users[0].email;
    const userName = organization.users[0].name || 'User';

    // Determine email template based on days remaining
    const template = daysRemaining <= 0 ? EMAIL_TEMPLATES.ended : EMAIL_TEMPLATES.ending_soon;
    const subject = template.subject;
    const html = template.html(daysRemaining);
    const text = template.text(daysRemaining);

    // Send email
    const sent = await sendEmail(userEmail, subject, html, text);

    if (sent) {
      return NextResponse.json({
        success: true,
        message: "Reminder email sent successfully",
        daysRemaining,
      });
    } else {
      return NextResponse.json({ 
        success: false, 
        message: "Failed to send reminder email",
      }, { status: 500 });
    }
  } catch (error) {
    console.error("[Subscription Reminder] Error:", error);
    return NextResponse.json({ error: "Failed to send reminder email" }, { status: 500 });
  }
}
