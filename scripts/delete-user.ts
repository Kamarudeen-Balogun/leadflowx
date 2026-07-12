/**
 * Delete a user from the local Prisma database
 * This is useful when a user was deleted from Supabase but still exists locally
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function deleteUser(email: string) {
  try {
    console.log(`Looking for user with email: ${email}`);
    
    // Find the user
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        organization: true,
      }
    });

    if (!user) {
      console.log('User not found in local database');
      return;
    }

    console.log(`Found user: ${user.name} (${user.id})`);
    console.log(`Organization: ${user.organization?.name || 'None'}`);

    // Delete in the correct order (respecting foreign key constraints)
    
    // 1. Delete verification codes for this email
    const deletedCodes = await prisma.verificationCode.deleteMany({
      where: { email: user.email }
    });
    console.log(`Deleted ${deletedCodes.count} verification codes`);

    // 2. Delete organization-related data if user has an organization
    if (user.organization) {
      const orgId = user.organization.id;

      // Delete leads
      const deletedLeads = await prisma.lead.deleteMany({
        where: { organizationId: orgId }
      });
      console.log(`Deleted ${deletedLeads.count} leads`);

      // Delete social accounts
      const deletedSocialAccounts = await prisma.socialAccount.deleteMany({
        where: { organizationId: orgId }
      });
      console.log(`Deleted ${deletedSocialAccounts.count} social accounts`);

      // Delete campaigns
      const deletedCampaigns = await prisma.campaign.deleteMany({
        where: { organizationId: orgId }
      });
      console.log(`Deleted ${deletedCampaigns.count} campaigns`);

      // Delete app settings
      const deletedSettings = await prisma.appSettings.deleteMany({
        where: { organizationId: orgId }
      });
      console.log(`Deleted ${deletedSettings.count} app settings`);

      // Delete credit consumptions
      const deletedConsumptions = await prisma.creditConsumption.deleteMany({
        where: { organizationId: orgId }
      });
      console.log(`Deleted ${deletedConsumptions.count} credit consumptions`);

      // Delete email templates
      const deletedTemplates = await prisma.emailTemplate.deleteMany({
        where: { organizationId: orgId }
      });
      console.log(`Deleted ${deletedTemplates.count} email templates`);

      // Delete workflows
      const deletedWorkflows = await prisma.workflow.deleteMany({
        where: { organizationId: orgId }
      });
      console.log(`Deleted ${deletedWorkflows.count} workflows`);
    }

    // 3. Delete the user
    await prisma.user.delete({
      where: { id: user.id }
    });
    console.log('Deleted user');

    // 4. Delete the organization (after user is deleted)
    if (user.organization) {
      await prisma.organization.delete({
        where: { id: user.organization.id }
      });
      console.log('Deleted organization');
    }

    console.log('\n✅ User and all related data deleted successfully!');
  } catch (error) {
    console.error('Error deleting user:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Get email from command line argument
const email = process.argv[2];

if (!email) {
  console.error('Please provide an email address');
  console.error('Usage: npx tsx scripts/delete-user.ts user@example.com');
  process.exit(1);
}

deleteUser(email.toLowerCase().trim());