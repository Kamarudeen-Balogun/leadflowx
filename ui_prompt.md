Design a complete web application UI for "LeadFlowX", an autonomous, AI-powered B2B CRM. Generate 4 connected screens.

VIBE & DESIGN SYSTEM:
- Visual Style: Dark mode, sleek, high-tech, and professional. 
- Colors: Deep charcoal/black backgrounds (#0F172A), crisp white text. Use electric blue (#3B82F6) for primary actions and neon purple (#8B5CF6) to highlight AI-driven insights and actions.
- Elements: Subtle glassmorphism on overlay cards, 8px rounded corners, clean sans-serif typography (Inter). Include subtle glowing borders around AI-generated data.

GLOBAL NAVIGATION (Applies to all screens):
- Left Sidebar: Logo "LeadFlowX" at the top. Menu items with subtle icons: Dashboard (active), Pipeline, AI Agents, Settings. User profile avatar and name at the bottom.
- Top Header Bar: Global search input, a notification bell with a red indicator, and a solid blue "New Lead" primary button on the right.

SCREEN 1: COMMAND DASHBOARD (The Overview)
- Layout: 3-row grid next to the sidebar.
- Top Row: 3 KPI metric cards. 
  - Card 1: "Active Leads" (Value: 1,240). 
  - Card 2: "AI Enrichment Rate" (Value: 94%, green trend arrow). 
  - Card 3: "High-Intent Prospects" (Value: 42).
- Middle Row: A wide, sleek area chart showing "Pipeline Value & AI Actions" over the last 30 days.
- Bottom Row: A data table titled "Recent Autonomous Actions". Columns: Lead Name, Company, AI Action (e.g., "LinkedIn Scraped", "Email Drafted", "Intent Scored"), and Time.

SCREEN 2: KANBAN PIPELINE (The Active Flow)
- Layout: A horizontal scrolling Kanban board.
- Columns: "Inbound", "AI Qualifying", "High Intent", "Ready for Human".
- "AI Qualifying" Column: Show lead cards with a subtle loading animation or purple glow indicating the AI is currently fetching data.
- "High Intent" Column: Lead cards must display Avatar, Name ("Sarah Jenkins"), Company ("Vercel"), and a bright green badge reading "Intent: 98/100".

SCREEN 3: LEAD DETAIL VIEW (The Context Page)
- Layout: A 2-column detailed profile layout.
- Header: Large Avatar, Name ("David Chen"), Job Title ("VP of Engineering"), and Company ("Stripe"). Include a button: "Approve AI Draft".
- Left Column (Standard CRM Data): Cards for Contact Info (Email, Phone) and Firmographics (Company Size, Tech Stack).
- Right Column (AI Intelligence): 
  - Card 1: "AI Context Summary" with a paragraph: "David recently posted on LinkedIn about scaling PostgreSQL. High probability of converting to our enterprise tier." Highlight this card with a purple border.
  - Card 2: "Suggested Outreach" showing a drafted email text block ready to be sent.

SCREEN 4: AI AGENT WORKFLOWS (The Brain)
- Layout: A grid of "Agent Cards" showing the active AI systems.
- Card 1: "Web Scraper Agent" - Status: Active (green dot). Subtext: "Enriches leads via Modal."
- Card 2: "Intent Scorer" - Status: Active. Subtext: "Runs on Claude 3.5 Sonnet."
- Card 3: "Outreach Drafter" - Status: Paused (gray dot). 
- Inside each card, include a toggle switch to turn the agent on/off and an "Edit Logic" secondary button.