/**
 * Mattermost integration for notifications
 * Sends notifications via webhook to #UnlockMyDataActivite
 */

interface MattermostMessage {
  text: string;
  attachments?: Array<{
    color: string;
    title: string;
    text: string;
    fields?: Array<{ title: string; value: string; short: boolean }>;
  }>;
}

const WEBHOOK_URL = process.env.NEXT_PUBLIC_MATTERMOST_WEBHOOK_URL || process.env.MATTERMOST_WEBHOOK_URL;
const CHANNEL = 'UnlockMyDataActivite';

/**
 * Send a message to Mattermost via webhook
 */
export async function notifyMattermost(message: MattermostMessage): Promise<void> {
  if (!WEBHOOK_URL) {
    console.warn('⚠️ MATTERMOST_WEBHOOK_URL not set, skipping notification');
    return;
  }

  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      console.error(
        `❌ Mattermost notification failed: ${response.statusText}`
      );
    } else {
      console.log(
        `✅ Mattermost notification sent to #${CHANNEL}`
      );
    }
  } catch (error) {
    console.error('❌ Mattermost notification error:', error);
  }
}

/**
 * Notify that feedback has been added to a card
 */
export async function notifyReview(
  serviceName: string,
  fieldsCount: number,
  reviewer: string,
  reviewedAt: string
): Promise<void> {
  return notifyMattermost({
    text: `🔍 Feedback added to: **${serviceName}**`,
    attachments: [
      {
        color: '#ff8c00',
        title: 'Changes requested',
        text: `A moderator added feedback to this card`,
        fields: [
          {
            title: 'Service',
            value: serviceName,
            short: true,
          },
          {
            title: 'Moderator',
            value: reviewer,
            short: true,
          },
          {
            title: 'Fields to fix',
            value: `${fieldsCount} field(s)`,
            short: true,
          },
          {
            title: 'Added',
            value: new Date(reviewedAt).toLocaleString('en-US'),
            short: true,
          },
          {
            title: 'Status',
            value: 'changes_requested',
            short: false,
          },
          {
            title: 'Action required',
            value: 'Contributor must fix and resubmit',
            short: false,
          },
        ],
      },
    ],
  });
}

/**
 * Notify that a card has been approved and published
 */
export async function notifyPublished(
  serviceName: string,
  reviewer: string,
  approvedAt: string
): Promise<void> {
  return notifyMattermost({
    text: `✅ Card published: **${serviceName}**`,
    attachments: [
      {
        color: '#228b22',
        title: 'Publication approved',
        text: `The card is now publicly visible`,
        fields: [
          {
            title: 'Service',
            value: serviceName,
            short: true,
          },
          {
            title: 'Approved by',
            value: reviewer,
            short: true,
          },
          {
            title: 'Published',
            value: new Date(approvedAt).toLocaleString('en-US'),
            short: false,
          },
          {
            title: 'Status',
            value: 'published ✅',
            short: false,
          },
        ],
      },
    ],
  });
}
