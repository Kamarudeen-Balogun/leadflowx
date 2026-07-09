/**
 * AI-Powered Workflow Templates
 * 
 * These templates store "intent" instead of hardcoded content.
 * When a workflow is created from a template, the AI generates
 * personalized email content based on the user's business context.
 */

import { TriggerType, ActionType } from './workflow-engine';

// ── Types ────────────────────────────────────────────────────────────────────

export interface AIWorkflowTemplate {
  key: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  color: string;
  useCases: string[];
  
  // AI generation context
  aiContext: {
    workflowType: string; // e.g., "onboarding", "renewal", "follow-up"
    businessTypeHint: string; // e.g., "gym", "restaurant", "saas"
    emailPurposes: string[]; // Sequence of email purposes
    customInstructions?: string;
  };
  
  // Workflow structure (without hardcoded email content)
  steps: AIWorkflowStep[];
  
  // Default workflow settings
  defaultTriggerType: TriggerType;
  defaultLeadFilter?: any;
}

export interface AIWorkflowStep {
  stepOrder: number;
  actionType: ActionType;
  name: string;
  description?: string;
  
  // For send_email actions, this defines what to generate
  emailIntent?: {
    purpose: string; // e.g., "welcome", "follow-up", "reminder"
    placeholder: string; // e.g., "Welcome email for new gym member"
  };
  
  // For other action types
  actionConfig?: any;
}

// ── Template Categories ───────────────────────────────────────────────────────

export const TEMPLATE_CATEGORIES = [
  { key: 'gym_fitness', name: 'Gym & Fitness', icon: 'fitness_center', color: '#10B981', description: 'Membership management, renewals, and member engagement' },
  { key: 'restaurant', name: 'Restaurant', icon: 'restaurant', color: '#F59E0B', description: 'Reservations, events, and customer feedback' },
  { key: 'real_estate', name: 'Real Estate', icon: 'home', color: '#3B82F6', description: 'Buyer and seller journey automation' },
  { key: 'ecommerce', name: 'E-commerce', icon: 'shopping_cart', color: '#8B5CF6', description: 'Cart recovery, post-purchase, and loyalty' },
  { key: 'consulting', name: 'Consulting', icon: 'business_center', color: '#EC4899', description: 'Lead nurturing and client onboarding' },
  { key: 'saas', name: 'SaaS & Technology', icon: 'cloud', color: '#06B6D4', description: 'Trial conversion and user onboarding' },
  { key: 'healthcare', name: 'Healthcare', icon: 'medical_services', color: '#EF4444', description: 'Appointment reminders and patient care' },
  { key: 'education', name: 'Education', icon: 'school', color: '#F97316', description: 'Course enrollment and student engagement' },
  { key: 'general', name: 'General Business', icon: 'business', color: '#6B7280', description: 'Universal workflows for any business' },
];

// ── AI-Powered Templates ─────────────────────────────────────────────────────

export const AI_WORKFLOW_TEMPLATES: Record<string, AIWorkflowTemplate> = {
  // ── GYM & FITNESS ────────────────────────────────────────────────────────────
  gym_onboarding: {
    key: 'gym_onboarding',
    name: 'Gym Member Onboarding',
    description: 'Welcome new gym members with a structured onboarding sequence. AI generates personalized emails based on your gym\'s brand and offerings.',
    category: 'gym_fitness',
    icon: 'fitness_center',
    color: '#10B981',
    useCases: ['New member welcome', 'Class schedule delivery', 'Trainer introduction', 'Facility tour booking'],
    aiContext: {
      workflowType: 'onboarding',
      businessTypeHint: 'gym',
      emailPurposes: ['welcome', 'getting_started', 'check_in', 'upgrade_offer'],
      customInstructions: 'Include class schedules, trainer introductions, and membership benefits. Encourage members to book their first session.',
    },
    defaultTriggerType: 'new_lead',
    defaultLeadFilter: { sources: ['WEB_FORM', 'WEBHOOK'] },
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Welcome Email', emailIntent: { purpose: 'welcome', placeholder: 'Welcome new gym member with membership details' } },
      { stepOrder: 1, actionType: 'add_tag', name: 'Tag: New Member', actionConfig: { tagName: 'New Member' } },
      { stepOrder: 2, actionType: 'wait', name: 'Wait 2 days', actionConfig: { duration: 2, unit: 'days' } },
      { stepOrder: 3, actionType: 'send_email', name: 'Class Schedule & Trainer Intro', emailIntent: { purpose: 'getting_started', placeholder: 'Share class schedule and introduce trainers' } },
      { stepOrder: 4, actionType: 'wait', name: 'Wait 5 days', actionConfig: { duration: 5, unit: 'days' } },
      { stepOrder: 5, actionType: 'send_email', name: 'First Week Check-in', emailIntent: { purpose: 'check_in', placeholder: 'Check in on their first week experience' } },
      { stepOrder: 6, actionType: 'wait', name: 'Wait 7 days', actionConfig: { duration: 7, unit: 'days' } },
      { stepOrder: 7, actionType: 'send_email', name: 'Membership Upgrade Offer', emailIntent: { purpose: 'upgrade_offer', placeholder: 'Offer premium membership upgrade with special discount' } },
    ],
  },

  gym_renewal: {
    key: 'gym_renewal',
    name: 'Gym Membership Renewal',
    description: 'Automated reminders for membership renewals with special offers and loyalty rewards.',
    category: 'gym_fitness',
    icon: 'autorenew',
    color: '#10B981',
    useCases: ['Membership renewal', 'Loyalty rewards', 'Retention campaigns'],
    aiContext: {
      workflowType: 'renewal',
      businessTypeHint: 'gym',
      emailPurposes: ['reminder_30d', 'reminder_14d', 'reminder_7d', 'last_chance'],
      customInstructions: 'Include membership stats, loyalty rewards, and special renewal discounts. Create urgency without being pushy.',
    },
    defaultTriggerType: 'time_based',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: '30-Day Renewal Reminder', emailIntent: { purpose: 'reminder_30d', placeholder: 'Remind member of upcoming renewal with loyalty offer' } },
      { stepOrder: 1, actionType: 'wait', name: 'Wait 14 days', actionConfig: { duration: 14, unit: 'days' } },
      { stepOrder: 2, actionType: 'send_email', name: '14-Day Final Reminder', emailIntent: { purpose: 'reminder_14d', placeholder: 'Final reminder before renewal' } },
      { stepOrder: 3, actionType: 'wait', name: 'Wait 7 days', actionConfig: { duration: 7, unit: 'days' } },
      { stepOrder: 4, actionType: 'send_email', name: '7-Day Urgent Reminder', emailIntent: { purpose: 'last_chance', placeholder: 'Last chance renewal reminder' } },
    ],
  },

  // ── RESTAURANT ──────────────────────────────────────────────────────────────
  restaurant_reservation: {
    key: 'restaurant_reservation',
    name: 'Restaurant Reservation Follow-up',
    description: 'Automated follow-up for restaurant reservations including confirmation, reminders, and post-dining feedback requests.',
    category: 'restaurant',
    icon: 'restaurant',
    color: '#F59E0B',
    useCases: ['Reservation confirmation', 'Dining reminders', 'Feedback collection', 'Special occasions'],
    aiContext: {
      workflowType: 'reservation',
      businessTypeHint: 'restaurant',
      emailPurposes: ['confirmation', 'reminder', 'feedback', 'come_back'],
      customInstructions: 'Include reservation details, location info, and dietary accommodation offers. Request feedback after dining.',
    },
    defaultTriggerType: 'new_lead',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Reservation Confirmation', emailIntent: { purpose: 'confirmation', placeholder: 'Confirm reservation details' } },
      { stepOrder: 1, actionType: 'add_tag', name: 'Tag: Reservation', actionConfig: { tagName: 'Reservation' } },
      { stepOrder: 2, actionType: 'wait', name: 'Wait 1 day before', actionConfig: { duration: 24, unit: 'hours' } },
      { stepOrder: 3, actionType: 'send_email', name: 'Day-Before Reminder', emailIntent: { purpose: 'reminder', placeholder: 'Remind about tomorrow\'s reservation' } },
      { stepOrder: 4, actionType: 'wait', name: 'Wait 1 day after', actionConfig: { duration: 24, unit: 'hours' } },
      { stepOrder: 5, actionType: 'send_email', name: 'Feedback Request', emailIntent: { purpose: 'feedback', placeholder: 'Request feedback after dining' } },
      { stepOrder: 6, actionType: 'wait', name: 'Wait 14 days', actionConfig: { duration: 14, unit: 'days' } },
      { stepOrder: 7, actionType: 'send_email', name: 'Come Back Offer', emailIntent: { purpose: 'come_back', placeholder: 'Special offer to encourage return visit' } },
    ],
  },

  // ── REAL ESTATE ─────────────────────────────────────────────────────────────
  real_estate_buyer: {
    key: 'real_estate_buyer',
    name: 'Real Estate Buyer Journey',
    description: 'Comprehensive buyer journey from inquiry to closing with property recommendations and viewing schedules.',
    category: 'real_estate',
    icon: 'home',
    color: '#3B82F6',
    useCases: ['Property inquiries', 'Buyer nurturing', 'Viewing schedules', 'Closing support'],
    aiContext: {
      workflowType: 'buyer_journey',
      businessTypeHint: 'real_estate',
      emailPurposes: ['welcome', 'property_match', 'viewing_schedule', 'follow_up', 'closing'],
      customInstructions: 'Include property recommendations, viewing schedules, and market insights. Be professional and helpful throughout the journey.',
    },
    defaultTriggerType: 'new_lead',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Welcome & Property Match', emailIntent: { purpose: 'welcome', placeholder: 'Welcome buyer with matching properties' } },
      { stepOrder: 1, actionType: 'add_tag', name: 'Tag: Buyer Lead', actionConfig: { tagName: 'Buyer Lead' } },
      { stepOrder: 2, actionType: 'wait', name: 'Wait 2 days', actionConfig: { duration: 2, unit: 'days' } },
      { stepOrder: 3, actionType: 'send_email', name: 'Property Recommendations', emailIntent: { purpose: 'property_match', placeholder: 'Send curated property recommendations' } },
      { stepOrder: 4, actionType: 'wait', name: 'Wait 3 days', actionConfig: { duration: 3, unit: 'days' } },
      { stepOrder: 5, actionType: 'send_email', name: 'Schedule Viewing', emailIntent: { purpose: 'viewing_schedule', placeholder: 'Offer to schedule property viewing' } },
      { stepOrder: 6, actionType: 'wait', name: 'Wait 7 days', actionConfig: { duration: 7, unit: 'days' } },
      { stepOrder: 7, actionType: 'send_email', name: 'Follow-up', emailIntent: { purpose: 'follow_up', placeholder: 'Check in on buyer\'s property search' } },
    ],
  },

  // ── E-COMMERCE ──────────────────────────────────────────────────────────────
  ecommerce_cart_recovery: {
    key: 'ecommerce_cart_recovery',
    name: 'Cart Recovery Sequence',
    description: 'Recover abandoned carts with personalized reminders and special offers.',
    category: 'ecommerce',
    icon: 'shopping_cart',
    color: '#8B5CF6',
    useCases: ['Cart abandonment', 'Special offers', 'Urgency creation'],
    aiContext: {
      workflowType: 'cart_recovery',
      businessTypeHint: 'ecommerce',
      emailPurposes: ['reminder', 'incentive', 'last_chance'],
      customInstructions: 'Include cart contents, limited-time discount codes, and clear CTAs. Create urgency without being pushy.',
    },
    defaultTriggerType: 'tag_added',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Cart Reminder (1 hour)', emailIntent: { purpose: 'reminder', placeholder: 'Remind about items left in cart' } },
      { stepOrder: 1, actionType: 'wait', name: 'Wait 24 hours', actionConfig: { duration: 24, unit: 'hours' } },
      { stepOrder: 2, actionType: 'send_email', name: 'Discount Offer', emailIntent: { purpose: 'incentive', placeholder: 'Offer discount to complete purchase' } },
      { stepOrder: 3, actionType: 'wait', name: 'Wait 48 hours', actionConfig: { duration: 48, unit: 'hours' } },
      { stepOrder: 4, actionType: 'send_email', name: 'Last Chance', emailIntent: { purpose: 'last_chance', placeholder: 'Final reminder before cart expires' } },
    ],
  },

  // ── SAAS ────────────────────────────────────────────────────────────────────
  saas_trial_onboarding: {
    key: 'saas_trial_onboarding',
    name: 'SaaS Trial Onboarding',
    description: 'Convert trial users to paying customers with guided onboarding and value demonstrations.',
    category: 'saas',
    icon: 'cloud',
    color: '#06B6D4',
    useCases: ['Trial conversion', 'Feature adoption', 'Upgrade prompts'],
    aiContext: {
      workflowType: 'trial_onboarding',
      businessTypeHint: 'saas',
      emailPurposes: ['welcome', 'feature_highlight', 'tips', 'check_in', 'upgrade_offer'],
      customInstructions: 'Focus on value and quick wins. Highlight key features and provide helpful tips. Include upgrade incentives.',
    },
    defaultTriggerType: 'new_lead',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Welcome to Trial', emailIntent: { purpose: 'welcome', placeholder: 'Welcome user to trial with quick start guide' } },
      { stepOrder: 1, actionType: 'add_tag', name: 'Tag: Trial User', actionConfig: { tagName: 'Trial User' } },
      { stepOrder: 2, actionType: 'wait', name: 'Wait 2 days', actionConfig: { duration: 2, unit: 'days' } },
      { stepOrder: 3, actionType: 'send_email', name: 'Feature Highlight', emailIntent: { purpose: 'feature_highlight', placeholder: 'Highlight key features and capabilities' } },
      { stepOrder: 4, actionType: 'wait', name: 'Wait 3 days', actionConfig: { duration: 3, unit: 'days' } },
      { stepOrder: 5, actionType: 'send_email', name: 'Pro Tips', emailIntent: { purpose: 'tips', placeholder: 'Share pro tips and best practices' } },
      { stepOrder: 6, actionType: 'wait', name: 'Wait 4 days', actionConfig: { duration: 4, unit: 'days' } },
      { stepOrder: 7, actionType: 'send_email', name: 'Trial Check-in', emailIntent: { purpose: 'check_in', placeholder: 'Check in on trial experience' } },
      { stepOrder: 8, actionType: 'wait', name: 'Wait 3 days', actionConfig: { duration: 3, unit: 'days' } },
      { stepOrder: 9, actionType: 'send_email', name: 'Upgrade Offer', emailIntent: { purpose: 'upgrade_offer', placeholder: 'Special upgrade offer before trial ends' } },
    ],
  },

  // ── CONSULTING ──────────────────────────────────────────────────────────────
  consulting_lead_nurture: {
    key: 'consulting_lead_nurture',
    name: 'Consulting Lead Nurturing',
    description: 'Nurture consulting leads with valuable content and booking invitations.',
    category: 'consulting',
    icon: 'business_center',
    color: '#EC4899',
    useCases: ['Lead nurturing', 'Content delivery', 'Consultation booking'],
    aiContext: {
      workflowType: 'lead_nurturing',
      businessTypeHint: 'consulting',
      emailPurposes: ['introduction', 'value_add', 'case_study', 'booking_invite'],
      customInstructions: 'Establish expertise and build trust. Share valuable insights and invite for consultation.',
    },
    defaultTriggerType: 'new_lead',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Introduction', emailIntent: { purpose: 'introduction', placeholder: 'Introduce yourself and your expertise' } },
      { stepOrder: 1, actionType: 'add_tag', name: 'Tag: Prospect', actionConfig: { tagName: 'Prospect' } },
      { stepOrder: 2, actionType: 'wait', name: 'Wait 3 days', actionConfig: { duration: 3, unit: 'days' } },
      { stepOrder: 3, actionType: 'send_email', name: 'Value Add', emailIntent: { purpose: 'value_add', placeholder: 'Share valuable insight or tip' } },
      { stepOrder: 4, actionType: 'wait', name: 'Wait 4 days', actionConfig: { duration: 4, unit: 'days' } },
      { stepOrder: 5, actionType: 'send_email', name: 'Case Study', emailIntent: { purpose: 'case_study', placeholder: 'Share a relevant case study' } },
      { stepOrder: 6, actionType: 'wait', name: 'Wait 5 days', actionConfig: { duration: 5, unit: 'days' } },
      { stepOrder: 7, actionType: 'send_email', name: 'Book Consultation', emailIntent: { purpose: 'booking_invite', placeholder: 'Invite to book a consultation call' } },
    ],
  },

  // ── HEALTHCARE ──────────────────────────────────────────────────────────────
  healthcare_appointment: {
    key: 'healthcare_appointment',
    name: 'Appointment Reminders',
    description: 'Automated appointment reminders and follow-up care instructions.',
    category: 'healthcare',
    icon: 'medical_services',
    color: '#EF4444',
    useCases: ['Appointment reminders', 'Pre-visit instructions', 'Post-visit follow-up'],
    aiContext: {
      workflowType: 'appointment',
      businessTypeHint: 'healthcare',
      emailPurposes: ['confirmation', 'reminder', 'preparation', 'follow_up'],
      customInstructions: 'Be clear and professional. Include appointment details, preparation instructions, and follow-up care.',
    },
    defaultTriggerType: 'new_lead',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Appointment Confirmation', emailIntent: { purpose: 'confirmation', placeholder: 'Confirm appointment details' } },
      { stepOrder: 1, actionType: 'wait', name: 'Wait 1 day before', actionConfig: { duration: 24, unit: 'hours' } },
      { stepOrder: 2, actionType: 'send_email', name: 'Day-Before Reminder', emailIntent: { purpose: 'reminder', placeholder: 'Remind about tomorrow\'s appointment' } },
      { stepOrder: 3, actionType: 'wait', name: 'Wait 1 day after', actionConfig: { duration: 24, unit: 'hours' } },
      { stepOrder: 4, actionType: 'send_email', name: 'Post-Visit Follow-up', emailIntent: { purpose: 'follow_up', placeholder: 'Follow-up care instructions' } },
    ],
  },

  // ── EDUCATION ───────────────────────────────────────────────────────────────
  education_enrollment: {
    key: 'education_enrollment',
    name: 'Course Enrollment Sequence',
    description: 'Guide students through course enrollment and engagement.',
    category: 'education',
    icon: 'school',
    color: '#F97316',
    useCases: ['Course enrollment', 'Student onboarding', 'Engagement prompts'],
    aiContext: {
      workflowType: 'enrollment',
      businessTypeHint: 'education',
      emailPurposes: ['welcome', 'getting_started', 'resources', 'check_in', 'completion'],
      customInstructions: 'Be encouraging and supportive. Provide clear next steps and helpful resources.',
    },
    defaultTriggerType: 'new_lead',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Welcome to Course', emailIntent: { purpose: 'welcome', placeholder: 'Welcome student to the course' } },
      { stepOrder: 1, actionType: 'add_tag', name: 'Tag: Student', actionConfig: { tagName: 'Student' } },
      { stepOrder: 2, actionType: 'wait', name: 'Wait 1 day', actionConfig: { duration: 1, unit: 'days' } },
      { stepOrder: 3, actionType: 'send_email', name: 'Getting Started', emailIntent: { purpose: 'getting_started', placeholder: 'Guide to getting started with the course' } },
      { stepOrder: 4, actionType: 'wait', name: 'Wait 3 days', actionConfig: { duration: 3, unit: 'days' } },
      { stepOrder: 5, actionType: 'send_email', name: 'Additional Resources', emailIntent: { purpose: 'resources', placeholder: 'Share additional learning resources' } },
      { stepOrder: 6, actionType: 'wait', name: 'Wait 7 days', actionConfig: { duration: 7, unit: 'days' } },
      { stepOrder: 7, actionType: 'send_email', name: 'Progress Check-in', emailIntent: { purpose: 'check_in', placeholder: 'Check in on student progress' } },
    ],
  },

  // ── GENERAL ─────────────────────────────────────────────────────────────────
  general_welcome_series: {
    key: 'general_welcome_series',
    name: 'Welcome Email Series',
    description: 'A simple welcome series for any business. AI personalizes content based on your business type.',
    category: 'general',
    icon: 'mail',
    color: '#6B7280',
    useCases: ['New customer welcome', 'Introduction to services', 'Getting started guide'],
    aiContext: {
      workflowType: 'onboarding',
      businessTypeHint: 'general',
      emailPurposes: ['welcome', 'getting_started', 'check_in'],
      customInstructions: 'Adapt to any business type. Be warm, helpful, and professional.',
    },
    defaultTriggerType: 'new_lead',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Welcome Email', emailIntent: { purpose: 'welcome', placeholder: 'Welcome new customer' } },
      { stepOrder: 1, actionType: 'wait', name: 'Wait 2 days', actionConfig: { duration: 2, unit: 'days' } },
      { stepOrder: 2, actionType: 'send_email', name: 'Getting Started', emailIntent: { purpose: 'getting_started', placeholder: 'Help customer get started' } },
      { stepOrder: 3, actionType: 'wait', name: 'Wait 5 days', actionConfig: { duration: 5, unit: 'days' } },
      { stepOrder: 4, actionType: 'send_email', name: 'Check-in', emailIntent: { purpose: 'check_in', placeholder: 'Check in on customer experience' } },
    ],
  },

  general_follow_up: {
    key: 'general_follow_up',
    name: 'Lead Follow-up Sequence',
    description: 'A professional follow-up sequence for nurturing leads.',
    category: 'general',
    icon: 'follow_the_signs',
    color: '#6B7280',
    useCases: ['Lead nurturing', 'Follow-up', 'Relationship building'],
    aiContext: {
      workflowType: 'follow_up',
      businessTypeHint: 'general',
      emailPurposes: ['introduction', 'value_add', 'check_in', 'final_outreach'],
      customInstructions: 'Be professional and persistent without being pushy. Provide value in each email.',
    },
    defaultTriggerType: 'new_lead',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Introduction', emailIntent: { purpose: 'introduction', placeholder: 'Introduce yourself and your services' } },
      { stepOrder: 1, actionType: 'wait', name: 'Wait 3 days', actionConfig: { duration: 3, unit: 'days' } },
      { stepOrder: 2, actionType: 'send_email', name: 'Value Add', emailIntent: { purpose: 'value_add', placeholder: 'Provide value or insight' } },
      { stepOrder: 3, actionType: 'wait', name: 'Wait 4 days', actionConfig: { duration: 4, unit: 'days' } },
      { stepOrder: 4, actionType: 'send_email', name: 'Check-in', emailIntent: { purpose: 'check_in', placeholder: 'Check in on their needs' } },
      { stepOrder: 5, actionType: 'wait', name: 'Wait 7 days', actionConfig: { duration: 7, unit: 'days' } },
      { stepOrder: 6, actionType: 'send_email', name: 'Final Outreach', emailIntent: { purpose: 'final_outreach', placeholder: 'Final follow-up message' } },
    ],
  },
};

// ── Helper Functions ──────────────────────────────────────────────────────────

export function getAITemplatesByCategory(): Record<string, AIWorkflowTemplate[]> {
  const result: Record<string, AIWorkflowTemplate[]> = {};
  
  for (const template of Object.values(AI_WORKFLOW_TEMPLATES)) {
    if (!result[template.category]) {
      result[template.category] = [];
    }
    result[template.category].push(template);
  }
  
  return result;
}

export function getAICategories(): typeof TEMPLATE_CATEGORIES {
  return TEMPLATE_CATEGORIES;
}