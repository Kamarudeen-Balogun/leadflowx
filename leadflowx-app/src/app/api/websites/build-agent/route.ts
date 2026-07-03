import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// ─── POST build website with AI agent ───────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, subdomain, description, fields, webhookUrl, status, template } = body;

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

    // Determine website category based on name and description
    const category = determineCategory(name, description);

    // Generate landing page HTML with AI
    const landingPageHtml = await generateLandingPage(name, description, fields, category, webhookUrl);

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
    console.error("[API] Failed to build website with agent:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ─── Determine website category based on name and description ──────────────────

function determineCategory(name: string, description: string): string {
  const text = (name + " " + (description || "")).toLowerCase();

  // Finance/Financial services
  if (text.includes("finance") || text.includes("bank") || text.includes("loan") || text.includes("investment") || text.includes("money") || text.includes("payment") || text.includes("credit")) {
    return "finance";
  }

  // Real Estate
  if (text.includes("real") || text.includes("estate") || text.includes("property") || text.includes("house") || text.includes("apartment") || text.includes("rent")) {
    return "real-estate";
  }

  // E-commerce/Shopping
  if (text.includes("shop") || text.includes("store") || text.includes("buy") || text.includes("product") || text.includes("sale") || text.includes("market")) {
    return "ecommerce";
  }

  // Healthcare/Medical
  if (text.includes("health") || text.includes("medical") || text.includes("doctor") || text.includes("hospital") || text.includes("clinic") || text.includes("pharmacy")) {
    return "healthcare";
  }

  // Education/Training
  if (text.includes("edu") || text.includes("school") || text.includes("learn") || text.includes("course") || text.includes("training") || text.includes("teach")) {
    return "education";
  }

  // Technology/SaaS
  if (text.includes("tech") || text.includes("software") || text.includes("saas") || text.includes("app") || text.includes("digital") || text.includes("cloud")) {
    return "technology";
  }

  // Legal/Law
  if (text.includes("law") || text.includes("legal") || text.includes("attorney") || text.includes("lawyer") || text.includes("court")) {
    return "legal";
  }

  // Travel/Tourism
  if (text.includes("travel") || text.includes("tour") || text.includes("vacation") || text.includes("hotel") || text.includes("trip")) {
    return "travel";
  }

  // Food/Restaurant
  if (text.includes("food") || text.includes("restaurant") || text.includes("cafe") || text.includes("dine") || text.includes("menu")) {
    return "food";
  }

  // General/Other
  return "general";
}

// ─── Generate landing page HTML with AI ────────────────────────────────────────

async function generateLandingPage(name: string, description: string, fields: any[], category: string, webhookUrl?: string): Promise<string> {
  // Use AI to generate compelling landing page content
  const aiContent = await generateAIContent(name, description, category);
  
  const categoryStyles = getCategoryStyles(category);
  const formHtml = generateFormHtml(fields);
  
  // Generate unique hero section based on category
  const heroSection = generateHeroSection(category, aiContent, categoryStyles);
  // Generate unique features section based on category
  const featuresSection = generateFeaturesSection(category, aiContent, categoryStyles);
  // Generate unique trust badges section based on category
  const trustBadgesSection = generateTrustBadgesSection(category, aiContent, categoryStyles);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${name}</title>
  <meta name="description" content="${aiContent.metaDescription}">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: ${categoryStyles.background};
      color: ${categoryStyles.text};
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }

    .hero {
      background: ${categoryStyles.heroBackground};
      color: white;
      padding: 100px 20px;
      text-align: center;
      position: relative;
      overflow: hidden;
    }

    .hero::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: radial-gradient(circle at top right, rgba(255,255,255,0.1) 0%, transparent 50%);
      pointer-events: none;
    }

    .hero h1 {
      font-size: 3.5rem;
      font-weight: 800;
      margin-bottom: 24px;
      line-height: 1.2;
      text-shadow: 0 4px 12px rgba(0,0,0,0.3);
    }

    .hero p {
      font-size: 1.35rem;
      opacity: 0.95;
      max-width: 700px;
      margin: 0 auto 48px;
      line-height: 1.6;
    }

    .hero-cta {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      background: white;
      color: ${categoryStyles.primary};
      padding: 16px 32px;
      border-radius: 50px;
      font-weight: 700;
      text-decoration: none;
      transition: transform 0.2s, box-shadow 0.2s;
    }

    .hero-cta:hover {
      transform: translateY(-3px);
      box-shadow: 0 12px 36px rgba(0,0,0,0.3);
    }

    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 20px;
      flex: 1;
    }

    .form-section {
      background: white;
      border-radius: 24px;
      padding: 48px;
      box-shadow: 0 24px 80px rgba(0, 0, 0, 0.15);
      margin-top: -60px;
      position: relative;
      z-index: 10;
    }

    .form-section h2 {
      font-size: 2.25rem;
      margin-bottom: 16px;
      color: ${categoryStyles.primary};
    }

    .form-section p {
      color: #666;
      margin-bottom: 40px;
      line-height: 1.6;
    }

    .form-group {
      margin-bottom: 24px;
    }

    .form-group label {
      display: block;
      margin-bottom: 10px;
      font-weight: 600;
      color: ${categoryStyles.text};
      font-size: 0.95rem;
    }

    .form-group input,
    .form-group textarea,
    .form-group select {
      width: 100%;
      padding: 14px 18px;
      border: 2px solid #e8e8e8;
      border-radius: 12px;
      font-size: 1rem;
      transition: all 0.2s;
      background: #fafafa;
    }

    .form-group input:focus,
    .form-group textarea:focus,
    .form-group select:focus {
      outline: none;
      border-color: ${categoryStyles.primary};
      background: white;
      box-shadow: 0 0 0 4px ${categoryStyles.primary}20;
    }

    .form-group textarea {
      resize: vertical;
      min-height: 140px;
    }

    .submit-btn {
      width: 100%;
      padding: 18px;
      background: ${categoryStyles.primary};
      color: white;
      border: none;
      border-radius: 12px;
      font-size: 1.15rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.3s;
      margin-top: 16px;
    }

    .submit-btn:hover {
      transform: translateY(-3px);
      box-shadow: 0 16px 48px ${categoryStyles.primary}40;
    }

    .features {
      padding: 100px 20px;
      background: white;
    }

    .features h2 {
      text-align: center;
      font-size: 2.75rem;
      margin-bottom: 70px;
      color: ${categoryStyles.text};
    }

    .features-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 48px;
    }

    .feature-card {
      padding: 40px;
      background: ${categoryStyles.featureBackground};
      border-radius: 20px;
      transition: transform 0.3s, box-shadow 0.3s;
    }

    .feature-card:hover {
      transform: translateY(-8px);
      box-shadow: 0 20px 60px rgba(0,0,0,0.1);
    }

    .feature-card h3 {
      font-size: 1.75rem;
      margin-bottom: 18px;
      color: ${categoryStyles.primary};
    }

    .feature-card p {
      color: #666;
      line-height: 1.7;
    }

    .trust-badges {
      padding: 60px 20px;
      background: ${categoryStyles.featureBackground};
    }

    .trust-badges h3 {
      text-align: center;
      font-size: 1.5rem;
      margin-bottom: 40px;
      color: ${categoryStyles.text};
    }

    .badges-grid {
      display: flex;
      justify-content: center;
      gap: 60px;
      flex-wrap: wrap;
    }

    .badge {
      display: flex;
      align-items: center;
      gap: 12px;
      color: ${categoryStyles.text};
      font-weight: 600;
    }

    .badge-icon {
      font-size: 2rem;
    }

    footer {
      background: ${categoryStyles.footerBackground};
      color: ${categoryStyles.footerText};
      padding: 60px 20px;
      text-align: center;
    }

    footer p {
      opacity: 0.85;
    }

    @media (max-width: 768px) {
      .hero h1 { font-size: 2.25rem; }
      .hero p { font-size: 1.1rem; }
      .form-section { padding: 32px; margin-top: -40px; }
      .features h2 { font-size: 2rem; }
    }
  </style>
</head>
<body>
  <div class="hero">
    <h1>${aiContent.headline}</h1>
    <p>${aiContent.subheadline}</p>
    <a href="#form" class="hero-cta">
      <span class="material-symbols-outlined">arrow_forward</span>
      ${aiContent.ctaText}
    </a>
  </div>

  <div class="container">
    <div class="form-section" id="form">
      <h2>${aiContent.formTitle}</h2>
      <p>${aiContent.formDescription}</p>
      ${formHtml}
    </div>

    <div class="features">
      <h2>${aiContent.featuresTitle}</h2>
      <div class="features-grid">
        ${aiContent.featureCards.map((card: any) => `
        <div class="feature-card">
          <h3>${card.icon} ${card.title}</h3>
          <p>${card.description}</p>
        </div>
        `).join('')}
      </div>
    </div>

    ${aiContent.showTrustBadges ? `
    <div class="trust-badges">
      <h3>${aiContent.trustBadgesTitle}</h3>
      <div class="badges-grid">
        <div class="badge"><span class="badge-icon">✓</span>${aiContent.trustBadge1}</div>
        <div class="badge"><span class="badge-icon">✓</span>${aiContent.trustBadge2}</div>
        <div class="badge"><span class="badge-icon">✓</span>${aiContent.trustBadge3}</div>
      </div>
    </div>
    ` : ''}
  </div>

  <footer>
    <p>&copy; ${new Date().getFullYear()} ${name}. ${aiContent.footerText}</p>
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
          const btn = e.target.querySelector('.submit-btn');
          const originalText = btn.textContent;
          btn.textContent = 'Thank you! We\\'ll be in touch soon.';
          btn.style.background = '${categoryStyles.primary}80';
          e.target.reset();
          setTimeout(() => {
            btn.textContent = originalText;
            btn.style.background = '';
          }, 5000);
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

// ─── Generate AI content based on category and description ───────────────────────

async function generateAIContent(name: string, description: string, category: string): Promise<any> {
  // For now, return category-specific content templates
  // In production, this would call an AI model to generate unique content
  
  const categoryContent: Record<string, any> = {
    finance: {
      headline: `Unlock Your Financial Potential with ${name}`,
      subheadline: `Expert financial solutions tailored to your needs. Start your journey to financial freedom today.`,
      ctaText: "Get Started Now",
      formTitle: "Request Your Free Consultation",
      formDescription: "Fill out the form below and our financial experts will contact you within 24 hours.",
      featuresTitle: "Why Choose Our Financial Services",
      featureCards: [
        { icon: "📊", title: "Expert Analysis", description: "Our team of financial experts provides comprehensive analysis of your financial situation." },
        { icon: "🔒", title: "Secure Solutions", description: "Your data and investments are protected with bank-level security measures." },
        { icon: "📈", title: "Proven Results", description: "Join thousands of satisfied clients who have achieved their financial goals." }
      ],
      showTrustBadges: true,
      trustBadgesTitle: "Trusted By Industry Leaders",
      trustBadge1: "FDIC Insured",
      trustBadge2: "SSL Secured",
      trustBadge3: "24/7 Support",
      footerText: "All rights reserved. Securities offered through licensed broker-dealers."
    },
    "real-estate": {
      headline: `Find Your Dream Home with ${name}`,
      subheadline: `Premium properties tailored to your lifestyle and budget. Your dream home is just a form away.`,
      ctaText: "View Properties",
      formTitle: "Schedule a Property Tour",
      formDescription: "Fill out the form below and our real estate agents will contact you to schedule a viewing.",
      featuresTitle: "Why Work With Our Agency",
      featureCards: [
        { icon: "🏠", title: "Premium Listings", description: "Access exclusive properties not listed on public marketplaces." },
        { icon: "🤝", title: "Expert Negotiation", description: "Our agents have decades of experience getting the best deals." },
        { icon: "🔑", title: "Smooth Closing", description: "We handle all the paperwork and coordination for a seamless transaction." }
      ],
      showTrustBadges: true,
      trustBadgesTitle: "Trusted By Homebuyers",
      trustBadge1: "Top 1% Agents",
      trustBadge2: "500+ Happy Clients",
      trustBadge3: "10+ Years Experience",
      footerText: "Real Estate License holders. Equal housing opportunity."
    },
    ecommerce: {
      headline: `Shop Smarter with ${name}`,
      subheadline: `Curated products delivered straight to your door. Quality meets convenience in one place.`,
      ctaText: "Shop Now",
      formTitle: "Join Our Exclusive Club",
      formDescription: "Sign up today for special offers, early access to sales, and personalized recommendations.",
      featuresTitle: "Why Shop With Us",
      featureCards: [
        { icon: "📦", title: "Fast Shipping", description: "Get your orders delivered within 2-3 business days nationwide." },
        { icon: "⭐", title: "Premium Quality", description: "Every product is carefully selected and quality-checked." },
        { icon: "↩️", title: "Easy Returns", description: "Not satisfied? Return within 30 days for a full refund." }
      ],
      showTrustBadges: true,
      trustBadgesTitle: "Trusted By Shoppers",
      trustBadge1: "100% Satisfaction",
      trustBadge2: "Secure Payments",
      trustBadge3: "Free Shipping",
      footerText: "© 2024 E-commerce Store. All rights reserved."
    },
    healthcare: {
      headline: `Your Health, Our Priority at ${name}`,
      subheadline: `Compassionate care from trusted medical professionals. Schedule your appointment today.`,
      ctaText: "Book Appointment",
      formTitle: "Request Your Consultation",
      formDescription: "Fill out the form below and our healthcare team will contact you to schedule a consultation.",
      featuresTitle: "Our Medical Services",
      featureCards: [
        { icon: "👨‍⚕️", title: "Expert Doctors", description: "Our team of board-certified specialists has decades of combined experience." },
        { icon: "🏥", title: "Modern Facilities", description: "State-of-the-art equipment and comfortable treatment environments." },
        { icon: "⏰", title: "Same-Day Appointments", description: "We prioritize urgent cases and offer same-day scheduling when possible." }
      ],
      showTrustBadges: true,
      trustBadgesTitle: "Trusted By Patients",
      trustBadge1: "Board Certified",
      trustBadge2: "Accredited Facilities",
      trustBadge3: "Patient Satisfaction",
      footerText: "Medical services provided by licensed professionals."
    },
    education: {
      headline: `Start Learning with ${name}`,
      subheadline: `Transform your career with our comprehensive training programs. Expert instruction, proven results.`,
      ctaText: "Enroll Today",
      formTitle: "Request Course Information",
      formDescription: "Fill out the form below and our admissions team will contact you with course details.",
      featuresTitle: "Why Choose Our Programs",
      featureCards: [
        { icon: "🎓", title: "Industry Experts", description: "Learn from professionals who are actively working in your field." },
        { icon: "💻", title: "Hands-On Training", description: "Real-world projects and practical skills you can apply immediately." },
        { icon: "💼", title: "Career Support", description: "Lifetime access to our career services and job placement assistance." }
      ],
      showTrustBadges: true,
      trustBadgesTitle: "Trusted By Students",
      trustBadge1: "95% Success Rate",
      trustBadge2: "Industry Recognized",
      trustBadge3: "Money-Back Guarantee",
      footerText: "Educational services provided by accredited institutions."
    },
    technology: {
      headline: `Innovate With ${name}`,
      subheadline: `Cutting-edge technology solutions for modern businesses. Transform your operations today.`,
      ctaText: "Start Your Project",
      formTitle: "Request Your Free Consultation",
      formDescription: "Fill out the form below and our tech experts will contact you to discuss your project.",
      featuresTitle: "Our Technology Services",
      featureCards: [
        { icon: "🚀", title: "Scalable Solutions", description: "Architecture designed to grow with your business needs." },
        { icon: "🔒", title: "Enterprise Security", description: "Bank-grade security protocols protecting your data." },
        { icon: "⚡", title: "Fast Implementation", description: "Rapid deployment without disrupting your operations." }
      ],
      showTrustBadges: true,
      trustBadgesTitle: "Trusted By Tech Leaders",
      trustBadge1: "ISO Certified",
      trustBadge2: "24/7 Support",
      trustBadge3: "99.9% Uptime",
      footerText: "Technology solutions for forward-thinking businesses."
    },
    legal: {
      headline: `Legal Excellence with ${name}`,
      subheadline: `Expert legal counsel for individuals and businesses. Protect your rights and interests.`,
      ctaText: "Schedule Consultation",
      formTitle: "Request Legal Advice",
      formDescription: "Fill out the form below and our legal team will contact you to schedule a consultation.",
      featuresTitle: "Our Legal Services",
      featureCards: [
        { icon: "⚖️", title: "Expert Attorneys", description: "Our team includes board-certified specialists in multiple fields." },
        { icon: "🏆", title: "Proven Track Record", description: "Successfully resolved thousands of cases for our clients." },
        { icon: "🤝", title: "Personalized Approach", description: "We treat every client like family, with care and dedication." }
      ],
      showTrustBadges: true,
      trustBadgesTitle: "Trusted By Clients",
      trustBadge1: "Bar Certified",
      trustBadge2: "100+ Years Combined Experience",
      trustBadge3: "Free Initial Consultation",
      footerText: "Legal services provided by licensed attorneys."
    },
    travel: {
      headline: `Your Adventure Awaits with ${name}`,
      subheadline: `Curated travel experiences that create lasting memories. Explore the world with us.`,
      ctaText: "Plan Your Trip",
      formTitle: "Request Travel Quote",
      formDescription: "Fill out the form below and our travel experts will create a custom itinerary for you.",
      featuresTitle: "Why Travel With Us",
      featureCards: [
        { icon: "✈️", title: "Custom Itineraries", description: "Tailored travel plans designed specifically for your interests and budget." },
        { icon: "🏨", title: "Premium Accommodations", description: "Stay in hand-picked hotels and resorts." },
        { icon: "导游", title: "Local Experts", description: "Experienced guides who know every hidden gem." }
      ],
      showTrustBadges: true,
      trustBadgesTitle: "Trusted By Travelers",
      trustBadge1: "Top Rated Agency",
      trustBadge2: "24/7 Support Abroad",
      trustBadge3: "Best Price Guarantee",
      footerText: "Your journey begins here. Book today!"
    },
    food: {
      headline: `Savor the Flavor at ${name}`,
      subheadline: `Authentic cuisine and exceptional dining experiences. Reserve your table today.`,
      ctaText: "Book a Table",
      formTitle: "Request Reservation",
      formDescription: "Fill out the form below and we'll confirm your reservation shortly.",
      featuresTitle: "Why Dine With Us",
      featureCards: [
        { icon: "🍽️", title: "Chef-Crafted Menus", description: "Expert chefs using only the freshest, seasonal ingredients." },
        { icon: "🍷", title: "Curated Wine List", description: "Expertly selected wines to complement every dish." },
        { icon: "✨", title: "Exceptional Service", description: "Attentive staff dedicated to making your experience memorable." }
      ],
      showTrustBadges: true,
      trustBadgesTitle: "Trusted By Food Lovers",
      trustBadge1: "Michelin Recommended",
      trustBadge2: "Fresh Ingredients",
      trustBadge3: "Award Winning",
      footerText: "Culinary excellence served with passion."
    },
    general: {
      headline: `Welcome to ${name}`,
      subheadline: `Your trusted partner for quality products and services. Let's build something great together.`,
      ctaText: "Get in Touch",
      formTitle: "Send Us a Message",
      formDescription: "Fill out the form below and our team will get back to you within 24 hours.",
      featuresTitle: "Why Choose Us",
      featureCards: [
        { icon: "⭐", title: "Quality Guaranteed", description: "We stand behind every product and service we provide." },
        { icon: "🤝", title: "Customer First", description: "Your satisfaction is our top priority." },
        { icon: "🚀", title: "Fast Delivery", description: "Quick turnaround without compromising quality." }
      ],
      showTrustBadges: true,
      trustBadgesTitle: "Trusted By Customers",
      trustBadge1: "Satisfaction Guaranteed",
      trustBadge2: "Secure Transactions",
      trustBadge3: "24/7 Support",
      footerText: "Building relationships that last."
    }
  };

  const content = categoryContent[category] || categoryContent.general;
  
  return {
    ...content,
    metaDescription: `${description || `Your trusted partner for quality ${category} services. Contact ${name} today for more information.`}`
  };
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

// ─── Generate Hero Section ─────────────────────────────────────────────────────

function generateHeroSection(category: string, aiContent: any, styles: any): string {
  return `
  <div class="hero">
    <h1>${aiContent.headline}</h1>
    <p>${aiContent.subheadline}</p>
    <a href="#form" class="hero-cta">
      <span class="material-symbols-outlined">arrow_forward</span>
      ${aiContent.ctaText}
    </a>
  </div>`;
}

// ─── Generate Features Section ─────────────────────────────────────────────────

function generateFeaturesSection(category: string, aiContent: any, styles: any): string {
  return `
  <div class="features">
    <h2>${aiContent.featuresTitle}</h2>
    <div class="features-grid">
      ${aiContent.featureCards.map((card: any) => `
      <div class="feature-card">
        <h3>${card.icon} ${card.title}</h3>
        <p>${card.description}</p>
      </div>
      `).join('')}
    </div>
  </div>`;
}

// ─── Generate Trust Badges Section ─────────────────────────────────────────────

function generateTrustBadgesSection(category: string, aiContent: any, styles: any): string {
  if (!aiContent.showTrustBadges) return '';
  return `
  <div class="trust-badges">
    <h3>${aiContent.trustBadgesTitle}</h3>
    <div class="badges-grid">
      <div class="badge"><span class="badge-icon">✓</span>${aiContent.trustBadge1}</div>
      <div class="badge"><span class="badge-icon">✓</span>${aiContent.trustBadge2}</div>
      <div class="badge"><span class="badge-icon">✓</span>${aiContent.trustBadge3}</div>
    </div>
  </div>`;
}

// ─── Category-specific styles ──────────────────────────────────────────────────

function getCategoryStyles(category: string): any {
  const styles: Record<string, any> = {
    finance: {
      background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
      text: '#ffffff',
      primary: '#00d4ff',
      heroBackground: 'linear-gradient(135deg, #0f3460 0%, #16213e 100%)',
      featureBackground: 'rgba(255, 255, 255, 0.1)',
      footerBackground: '#0a0a1a',
      footerText: '#888',
    },
    'real-estate': {
      background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
      text: '#2d3748',
      primary: '#2b6cb0',
      heroBackground: 'linear-gradient(135deg, #4299e1 0%, #2b6cb0 100%)',
      featureBackground: 'rgba(255, 255, 255, 0.8)',
      footerBackground: '#2d3748',
      footerText: '#a0aec0',
    },
    ecommerce: {
      background: 'linear-gradient(135deg, #fff1eb 0%, #ace0f9 100%)',
      text: '#2d3748',
      primary: '#ed8936',
      heroBackground: 'linear-gradient(135deg, #f6ad55 0%, #ed8936 100%)',
      featureBackground: 'rgba(255, 255, 255, 0.9)',
      footerBackground: '#2d3748',
      footerText: '#a0aec0',
    },
    healthcare: {
      background: 'linear-gradient(135deg, #e0f2f1 0%, #b2dfdb 100%)',
      text: '#263238',
      primary: '#00897b',
      heroBackground: 'linear-gradient(135deg, #4db6ac 0%, #00897b 100%)',
      featureBackground: 'rgba(255, 255, 255, 0.9)',
      footerBackground: '#263238',
      footerText: '#b0bec5',
    },
    education: {
      background: 'linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%)',
      text: '#1565c0',
      primary: '#1976d2',
      heroBackground: 'linear-gradient(135deg, #42a5f5 0%, #1976d2 100%)',
      featureBackground: 'rgba(255, 255, 255, 0.9)',
      footerBackground: '#1565c0',
      footerText: '#90caf9',
    },
    technology: {
      background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
      text: '#ffffff',
      primary: '#00d4ff',
      heroBackground: 'linear-gradient(135deg, #0f3460 0%, #16213e 100%)',
      featureBackground: 'rgba(255, 255, 255, 0.1)',
      footerBackground: '#0a0a1a',
      footerText: '#888',
    },
    legal: {
      background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
      text: '#ffffff',
      primary: '#e94560',
      heroBackground: 'linear-gradient(135deg, #0f3460 0%, #16213e 100%)',
      featureBackground: 'rgba(255, 255, 255, 0.1)',
      footerBackground: '#0a0a1a',
      footerText: '#888',
    },
    travel: {
      background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 100%)',
      text: '#006064',
      primary: '#00bcd4',
      heroBackground: 'linear-gradient(135deg, #4dd0e1 0%, #00bcd4 100%)',
      featureBackground: 'rgba(255, 255, 255, 0.9)',
      footerBackground: '#006064',
      footerText: '#80deea',
    },
    food: {
      background: 'linear-gradient(135deg, #fff3e0 0%, #ffe0b2 100%)',
      text: '#e65100',
      primary: '#ff6f00',
      heroBackground: 'linear-gradient(135deg, #ffca28 0%, #ff6f00 100%)',
      featureBackground: 'rgba(255, 255, 255, 0.9)',
      footerBackground: '#e65100',
      footerText: '#ffcc80',
    },
    general: {
      background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
      text: '#2d3748',
      primary: '#4299e1',
      heroBackground: 'linear-gradient(135deg, #63b3ed 0%, #4299e1 100%)',
      featureBackground: 'rgba(255, 255, 255, 0.8)',
      footerBackground: '#2d3748',
      footerText: '#a0aec0',
    },
  };

  return styles[category] || styles.general;
}