import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// ─── GET website by subdomain ──────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    const subdomain = request.nextUrl.searchParams.get("subdomain");
    
    if (!subdomain) {
      return NextResponse.json({ error: "Subdomain is required" }, { status: 400 });
    }

    const website = await prisma.website.findUnique({
      where: { subdomain },
      select: {
        id: true,
        name: true,
        description: true,
        fields: true,
        webhookUrl: true,
        status: true,
        landingPage: true,
      },
    });

    if (!website) {
      return NextResponse.json({ error: "Website not found" }, { status: 404 });
    }

    return NextResponse.json(website, { status: 200 });
  } catch (err: any) {
    console.error("[API] Failed to fetch website:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ─── Generate form HTML ────────────────────────────────────────────────────────

function generateFormHtml(fields: any[]): string {
  return fields
    .map((field) => {
      const required = field.required ? ' required' : '';
      const placeholder = field.placeholder ? ` placeholder="${field.placeholder}"` : '';
      
      if (field.type === 'textarea') {
        return `
        <div class="form-group">
          <label for="${field.name}">${field.label}${field.required ? ' *' : ''}</label>
          <textarea id="${field.name}" name="${field.name}"${required}${placeholder}></textarea>
        </div>`;
      }
      
      if (field.type === 'select' && field.options) {
        const options = field.options
          .map((opt: string) => `<option value="${opt}">${opt}</option>`)
          .join('');
        return `
        <div class="form-group">
          <label for="${field.name}">${field.label}${field.required ? ' *' : ''}</label>
          <select id="${field.name}" name="${field.name}"${required}>
            <option value="">Select...</option>
            ${options}
          </select>
        </div>`;
      }
      
      if (field.type === 'checkbox') {
        return `
        <div class="form-group">
          <label>
            <input type="checkbox" id="${field.name}" name="${field.name}"${required} />
            ${field.label}
          </label>
        </div>`;
      }
      
      return `
      <div class="form-group">
        <label for="${field.name}">${field.label}${field.required ? ' *' : ''}</label>
        <input type="${field.type}" id="${field.name}" name="${field.name}"${required}${placeholder} />
      </div>`;
    })
    .join('');
}

// ─── Generate simple landing page HTML ─────────────────────────────────────────

function generateSimpleLandingPage(name: string, description: string, fields: any[], webhookUrl?: string): string {
  const formHtml = generateFormHtml(fields);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${name}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
      color: #2d3748;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }

    .hero {
      background: linear-gradient(135deg, #63b3ed 0%, #4299e1 100%);
      color: white;
      padding: 80px 20px;
      text-align: center;
    }

    .hero h1 {
      font-size: 2.5rem;
      font-weight: 800;
      margin-bottom: 16px;
      line-height: 1.2;
    }

    .hero p {
      font-size: 1.1rem;
      opacity: 0.95;
      max-width: 600px;
      margin: 0 auto 40px;
    }

    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 20px;
      flex: 1;
    }

    .form-section {
      background: white;
      border-radius: 20px;
      padding: 40px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.1);
      margin-top: -50px;
      position: relative;
      z-index: 10;
    }

    .form-section h2 {
      font-size: 1.75rem;
      margin-bottom: 10px;
      color: #4299e1;
    }

    .form-section p {
      color: #666;
      margin-bottom: 30px;
    }

    .form-group {
      margin-bottom: 20px;
    }

    .form-group label {
      display: block;
      margin-bottom: 8px;
      font-weight: 600;
      color: #2d3748;
    }

    .form-group input,
    .form-group textarea,
    .form-group select {
      width: 100%;
      padding: 12px 16px;
      border: 2px solid #e0e0e0;
      border-radius: 10px;
      font-size: 1rem;
      transition: border-color 0.2s;
    }

    .form-group input:focus,
    .form-group textarea:focus,
    .form-group select:focus {
      outline: none;
      border-color: #4299e1;
    }

    .form-group textarea {
      resize: vertical;
      min-height: 120px;
    }

    .submit-btn {
      width: 100%;
      padding: 14px;
      background: #4299e1;
      color: white;
      border: none;
      border-radius: 10px;
      font-size: 1.1rem;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.2s, box-shadow 0.2s;
    }

    .submit-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
    }

    footer {
      background: #2d3748;
      color: #a0aec0;
      padding: 40px 20px;
      text-align: center;
    }

    footer p {
      opacity: 0.8;
    }

    @media (max-width: 768px) {
      .hero h1 { font-size: 1.75rem; }
      .form-section { padding: 20px; margin-top: -40px; }
    }
  </style>
</head>
<body>
  <div class="hero">
    <h1>${name}</h1>
    <p>${description || "Get in touch with us today!"}</p>
  </div>

  <div class="container">
    <div class="form-section">
      <h2>Get Started</h2>
      <p>Fill out the form below and we'll get back to you shortly.</p>
      ${formHtml}
    </div>
  </div>

  <footer>
    <p>&copy; ${new Date().getFullYear()} ${name}. All rights reserved.</p>
  </footer>

  <script>
    document.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      const data = Object.fromEntries(formData.entries());
      
      try {
        const response = await fetch('${webhookUrl || '/api/webhooks/lead'}', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        
        if (response.ok) {
          alert('Thank you! We\\'ll be in touch soon.');
          e.target.reset();
        }
      } catch (error) {
        console.error('Error:', error);
        alert('Something went wrong. Please try again.');
      }
    });
  </script>
</body>
</html>
  `.trim();
}

// ─── POST submit website for building ───────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { id, name, subdomain, description, fields, webhookUrl, status, template } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "Website name is required" }, { status: 400 });
    }

    if (!subdomain?.trim()) {
      return NextResponse.json({ error: "Subdomain is required" }, { status: 400 });
    }

    // Validate subdomain format
    if (!/^[a-z0-9-]+$/.test(subdomain)) {
      return NextResponse.json(
        { error: "Subdomain must contain only lowercase letters, numbers, and hyphens" },
        { status: 400 },
      );
    }

    // Check if website with this subdomain already exists
    const existingBySubdomain = await prisma.website.findFirst({ where: { subdomain } });
    
    // Check if website name already exists for this organization
    const existingByName = await prisma.website.findFirst({
      where: { name, organizationId: auth.organizationId },
    });

    // If subdomain already exists, return error
    if (existingBySubdomain) {
      return NextResponse.json(
        { error: "Subdomain already in use. Please choose a different subdomain." },
        { status: 409 }
      );
    }

    // If name already exists for this organization, return error
    if (existingByName) {
      return NextResponse.json(
        { error: "Website name already exists for this organization. Please choose a different name." },
        { status: 409 }
      );
    }

    // Generate simple landing page HTML
    const landingPageHtml = generateSimpleLandingPage(name, description, fields, webhookUrl);

    // Create new website with the generated landing page
    const website = await prisma.website.create({
      data: {
        name,
        subdomain,
        description: description || "",
        fields: JSON.stringify(fields || []),
        webhookUrl: webhookUrl || null,
        status: status || "draft",
        landingPage: landingPageHtml,
        organizationId: auth.organizationId,
      },
    });

    return NextResponse.json(website, { status: 200 });
  } catch (err: any) {
    console.error("[API] Failed to submit website:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
