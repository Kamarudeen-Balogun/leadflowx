import { prisma } from './prisma';
import { decrypt } from './encryption';
import { searchTweets, getMentions } from './twitter-oauth';

/**
 * Configuration for Twitter monitoring
 */
interface TwitterMonitorConfig {
  searchQueries: string[];
  mentionQueries: string[];
  maxResultsPerQuery: number;
  monitorIntervalMinutes: number;
}

/**
 * Default monitoring configuration
 */
const DEFAULT_CONFIG: TwitterMonitorConfig = {
  searchQueries: [], // Add your search queries here (e.g., "#marketing", "SaaS founder", "tech startup")
  mentionQueries: [], // Queries to find mentions of your brand
  maxResultsPerQuery: 20,
  monitorIntervalMinutes: 15,
};

/**
 * Monitor Twitter for new leads and engagement
 * This function should be called periodically (e.g., via Vercel Cron)
 */
export async function monitorTwitterForLeads(organizationId: string): Promise<void> {
  const twitterAccount = await prisma.socialAccount.findFirst({
    where: {
      platform: 'twitter',
      organizationId,
      isActive: true,
    },
  });

  if (!twitterAccount) {
    console.log(`[TwitterMonitor] No Twitter account found for organization ${organizationId}`);
    return;
  }

  const accessToken = decrypt(twitterAccount.accessToken);
  const config = DEFAULT_CONFIG;

  // Process search queries
  for (const query of config.searchQueries) {
    try {
      const tweets = await searchTweets(accessToken, query, config.maxResultsPerQuery);

      for (const tweet of tweets) {
        await processTweet(organizationId, tweet, query, 'search');
      }
    } catch (err) {
      console.error(`[TwitterMonitor] Error searching for "${query}":`, err);
    }
  }

  // Process mention queries
  for (const query of config.mentionQueries) {
    try {
      const tweets = await getMentions(accessToken, twitterAccount.platformAccountId, config.maxResultsPerQuery);

      for (const tweet of tweets) {
        await processTweet(organizationId, tweet, query, 'mention');
      }
    } catch (err) {
      console.error(`[TwitterMonitor] Error getting mentions:`, err);
    }
  }

  // Update last sync time
  await prisma.socialAccount.update({
    where: { id: twitterAccount.id },
    data: { lastSyncAt: new Date() },
  });

  console.log(`[TwitterMonitor] Completed monitoring for organization ${organizationId}`);
}

/**
 * Process a tweet and create/update lead
 */
async function processTweet(
  organizationId: string,
  tweet: { id: string; text: string; author_id: string; created_at: string },
  query: string,
  type: 'search' | 'mention'
): Promise<void> {
  const email = `${tweet.author_id}@twitter.com`;

  // Check if lead already exists
  let existingLead = await prisma.lead.findFirst({
    where: {
      email,
      organizationId,
    },
  });

  if (!existingLead) {
    // Create new lead from tweet author
    existingLead = await prisma.lead.create({
      data: {
        name: `Twitter User ${tweet.author_id}`,
        email,
        title: `Engaged with: ${query}`,
        company: null,
        location: null,
        twitter: `https://twitter.com/${tweet.author_id}`,
        source: 'TWITTER',
        pipelineStage: 'INBOUND',
        organizationId,
      },
    });
  }

  // Create activity for the lead
  await prisma.leadActivity.create({
    data: {
      leadId: existingLead.id,
      type: type === 'mention' ? 'twitter_mention' : 'twitter_engagement',
      title: `Engaged with: ${query}`,
      data: JSON.stringify({
        tweetId: tweet.id,
        text: tweet.text,
        query,
        type,
        createdAt: tweet.created_at,
      }),
    },
  });
}

/**
 * Monitor all organizations with Twitter accounts
 * This should be called periodically via Vercel Cron
 */
export async function monitorAllTwitterAccounts(): Promise<void> {
  const twitterAccounts = await prisma.socialAccount.findMany({
    where: {
      platform: 'twitter',
      isActive: true,
    },
    include: {
      organization: true,
    },
  });

  console.log(`[TwitterMonitor] Found ${twitterAccounts.length} Twitter accounts to monitor`);

  for (const account of twitterAccounts) {
    try {
      await monitorTwitterForLeads(account.organizationId);
    } catch (err) {
      console.error(`[TwitterMonitor] Error monitoring for org ${account.organizationId}:`, err);
    }
  }
}

/**
 * Start the Twitter monitoring scheduler
 * This should be called from a background task
 */
export async function startTwitterMonitoringScheduler(): Promise<void> {
  console.log('[TwitterMonitor] Starting Twitter monitoring scheduler...');

  // Run immediately on startup
  await monitorAllTwitterAccounts();

  // Then run periodically
  const intervalMs = DEFAULT_CONFIG.monitorIntervalMinutes * 60 * 1000;
  setInterval(async () => {
    try {
      await monitorAllTwitterAccounts();
    } catch (err) {
      console.error('[TwitterMonitor] Scheduler error:', err);
    }
  }, intervalMs);
}