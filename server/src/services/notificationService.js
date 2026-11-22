import { notificationStore, userStore } from './storeService.js';
import Team from '../models/Team.js';

export const createNotification = async ({
  recipientId,
  sender = null,
  teamId = null,
  type = 'system',
  title,
  message,
  link = '',
}) => {
  if (!recipientId) return null;

  try {
    const idStr = recipientId.toString();
    const recipientUser = await userStore.findById(idStr);
    if (!recipientUser) return null;

    const notifData = {
      recipient: recipientId,
      sender: {
        user: sender?._id || sender?.id || null,
        name: sender?.name || 'Teammate',
        avatar: sender?.avatar || '',
      },
      team: teamId || null,
      type,
      title,
      message,
      link,
      read: false,
      createdAt: new Date(),
    };

    return await notificationStore.create(notifData);
  } catch (err) {
    console.error('Failed to create notification:', err.message);
    return null;
  }
};

export const notifyTeamMembers = async ({
  teamId,
  excludeUserId = null,
  sender = null,
  type = 'system',
  title,
  message,
  link = '',
}) => {
  if (!teamId) return;

  try {
    const team = await Team.findById(teamId).lean();
    if (!team || !Array.isArray(team.members)) return;

    const excludeStr = excludeUserId ? excludeUserId.toString() : '';

    const memberUserIds = team.members
      .map((m) => (m.user ? m.user.toString() : null))
      .filter((uid) => uid && uid !== excludeStr);

    // Also include team owner if not the actor
    const ownerIdStr = team.owner ? team.owner.toString() : '';
    if (ownerIdStr && ownerIdStr !== excludeStr && !memberUserIds.includes(ownerIdStr)) {
      memberUserIds.push(ownerIdStr);
    }

    await Promise.allSettled(
      memberUserIds.map((uid) =>
        createNotification({
          recipientId: uid,
          sender,
          teamId,
          type,
          title,
          message,
          link,
        })
      )
    );
  } catch (err) {
    console.error('Failed to broadcast team notifications:', err.message);
  }
};
