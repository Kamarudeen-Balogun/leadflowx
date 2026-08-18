import { prisma } from './prisma';
import { decrypt } from './encryption';
import { searchTweets, getMentions } from './twitter-oauth';

/**
 * Per-organization Twitter monitoring configuration.
 * Persisted in the `app_settings` table under the key below (JSON-encoded in
 * `value`, scoped by `organizationId`), so no schema migration is required.
 */
export interface TwitterMonitorConfig {
  enabled: boolean;
  searchQueries: string[];
  trackMentions: boolean;
  maxResultsPerQuery: number;
}

export const TWITTER_MONITOR_KEY = 'twitter_monitor';

/**
 * Defaults for an org that has never configured monitoring. `enabled: false`
 * means the cron sweep is a no-op until the user opts in from the UI.
 */
export const DEFAULT_MONITOR_CONFIG: TwitterMonitorConfig = {
  enabled: false,
  searchQueries: [],
  trackMentions: false,
  maxResultsPerQuery: 20,
};

/**
 * Read (and normalize) the monitoring config for an organization.
 * Always returns a complete config — unknown/missing fields fall back to defaults.
 */
export async function getTwitterMonitorConfig(organizationId: string): Promise<TwitterMonitorConfig> {
  const row = await prisma.appSettings.findFirst({
    where: { key: TWITTER_MONITOR_KEY, organizationId },
  });

  if (!row?.value) return { ...DEFAULT_MONITOR_CONFIG };

  try {
    const parsed = JSON.parse(row.value);
    return {
      enabled: !!parsed.enabled,
      searchQueries: Array.isArray(parsed.searchQueries)
        ? parsed.searchQueries.filter((q: unknown) => typeof q === 'string' && q.trim()).map((q: string) => q.trim())
        : [],
      trackMentions: !!parsed.trackMentions,
      maxResultsPerQuery:
        Number.isFinite(parsed.maxResultsPerQuery) && parsed.maxResultsPerQuery > 0
          ? Math.min(Math.floor(parsed.maxResultsPerQuery), 100)
          : DEFAULT_MONITOR_CONFIG.maxResultsPerQuery,
    };
  } catch {
    return { ...DEFAULT_MONITOR_CONFIG };
  }
}

/**
 * Persist the monitoring config for an organization (upsert on key+org).
 */
export async function saveTwitterMonitorConfig(
  organizationId: string,
  config: TwitterMonitorConfig,
): Promise<void> {
  const value = JSON.stringify(config);
  const existing = await prisma.appSettings.findFirst({
    where: { key: TWITTER_MONITOR_KEY, organizationId },
    select: { id: true },
  });

  if (existing) {
    await prisma.appSettings.update({ where: { id: existing.id }, data: { value } });
  } else {
    await prisma.appSettings.create({
      data: { key: TWITTER_MONITOR_KEY, value, organizationId },
    });
  }
}

/**
 * Monitor Twitter for new leads and engagement for a single organization.
 * Self-gates on the org's saved config — when monitoring is disabled, or there
 * is nothing to watch, it returns without touching the Twitter API.
 *
 * Returns a small summary so callers (the cron route, the "Run now" button) can
 * report what happened.
 */
export async function monitorTwitterForLeads(
  organizationId: string,
  opts: { force?: boolean } = {},
): Promise<{ ran: boolean; reason?: string; processed: number }> {
  const config = await getTwitterMonitorConfig(organizationId);

  if (!config.enabled && !opts.force) {
    return { ran: false, reason: 'disabled', processed: 0 };
  }
  if (config.searchQueries.length === 0 && !config.trackMentions) {
    return { ran: false, reason: 'nothing_to_monitor', processed: 0 };
  }

  const twitterAccount = await prisma.socialAccount.findFirst({
    where: {
      platform: 'twitter',
      organizationId,
      isActive: true,
    },
  });

  if (!twitterAccount) {
    return { ran: false, reason: 'not_connected', processed: 0 };
  }

  const accessToken = decrypt(twitterAccount.accessToken);
  let processed = 0;

  // Process search queries
  for (const query of config.searchQueries) {
    try {
      const tweets = await searchTweets(accessToken, query, config.maxResultsPerQuery);
      for (const tweet of tweets) {
        await processTweet(organizationId, tweet, query, 'search');
        processed++;
      }
    } catch (err) {
      console.error(`[TwitterMonitor] Error searching for "${query}":`, err);
    }
  }

  // Process mentions of the connected account
  if (config.trackMentions) {
    try {
      const tweets = await getMentions(
        accessToken,
        twitterAccount.platformAccountId,
        config.maxResultsPerQuery,
      );
      for (const tweet of tweets) {
        await processTweet(organizationId, tweet, 'mentions', 'mention');
        processed++;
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

  console.log(`[TwitterMonitor] Completed monitoring for organization ${organizationId} — ${processed} tweets processed`);
  return { ran: true, processed };
}

/**
 * Process a tweet and create/update a lead + activity.
 */
async function processTweet(
  organizationId: string,
  tweet: { id: string; text: string; author_id: string; created_at: string },
  query: string,
  type: 'search' | 'mention',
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
 * Stable, deterministic bucket for an id (djb2). Lets the cron spread orgs
 * across ticks without storing a cursor: `hashBucket(orgId, n)` always returns
 * the same bucket for the same org, so a given tick handles the same ~1/n slice.
 */
function hashBucket(id: string, buckets: number): number {
  let h = 5381;
  for (let i = 0; i < id.length; i++) {
    h = ((h << 5) + h + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % buckets;
}

/**
 * Monitor organizations that have an active Twitter account.
 * Called by the process-workflows cron. Each org self-gates on its own saved
 * config, so disabled orgs cost nothing beyond the config lookup.
 *
 * Sharding: when `shardCount > 1`, only orgs whose id hashes to `shardIndex`
 * are processed this run. The cron advances `shardIndex` each tick, so the full
 * set is swept over `shardCount` ticks — one user (or 500) enabling monitoring
 * never turns a single invocation into a burst.
 */
export async function monitorAllTwitterAccounts(
  opts: { shardCount?: number; shardIndex?: number } = {},
): Promise<{ orgs: number; considered: number; ran: number; processed: number }> {
  const shardCount = opts.shardCount && opts.shardCount > 1 ? Math.floor(opts.shardCount) : 1;
  const shardIndex = shardCount > 1 ? ((opts.shardIndex ?? 0) % shardCount + shardCount) % shardCount : 0;

  const twitterAccounts = await prisma.socialAccount.findMany({
    where: {
      platform: 'twitter',
      isActive: true,
    },
    select: { organizationId: true },
  });

  const inShard =
    shardCount > 1
      ? twitterAccounts.filter((a) => hashBucket(a.organizationId, shardCount) === shardIndex)
      : twitterAccounts;

  let ran = 0;
  let processed = 0;

  for (const account of inShard) {
    try {
      const result = await monitorTwitterForLeads(account.organizationId);
      if (result.ran) {
        ran++;
        processed += result.processed;
      }
    } catch (err) {
      console.error(`[TwitterMonitor] Error monitoring for org ${account.organizationId}:`, err);
    }
  }

  console.log(
    `[TwitterMonitor] Shard ${shardIndex + 1}/${shardCount}: ${inShard.length}/${twitterAccounts.length} accounts — ${ran} active, ${processed} tweets processed`,
  );
  return { orgs: twitterAccounts.length, considered: inShard.length, ran, processed };
}
