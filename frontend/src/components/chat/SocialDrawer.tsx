import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Flag,
  MessageSquare,
  ShieldBan,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { chatApi } from '../../services/chatApi';
import { socialApi } from '../../services/socialApi';
import { Avatar } from '../ui/Avatar';
import { ModalShell } from '../ui/ModalShell';

interface SocialDrawerProps {
  open: boolean;
  onClose: () => void;
  onStartDirectChat: (conversationId: string) => void;
}

export function SocialDrawer({ open, onClose, onStartDirectChat }: SocialDrawerProps) {
  const queryClient = useQueryClient();
  const [targetUsername, setTargetUsername] = useState('');
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const { data, refetch } = useQuery({
    queryKey: ['social-friends'],
    queryFn: socialApi.listFriends,
    enabled: open,
  });

  const refreshAll = async () => {
    await Promise.all([
      refetch(),
      queryClient.invalidateQueries({ queryKey: ['dashboard-bootstrap'] }),
      queryClient.invalidateQueries({ queryKey: ['conversations'] }),
    ]);
  };

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!targetUsername.trim()) return;
    setSending(true);
    try {
      await socialApi.sendFriendRequest(targetUsername.trim(), note.trim() || undefined);
      setTargetUsername('');
      setNote('');
      setFeedback('Friend request sent!');
      await refreshAll();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const handleRespond = async (requestId: string, action: 'ACCEPT' | 'DECLINE') => {
    await socialApi.respondFriendRequest(requestId, action);
    await refreshAll();
  };

  const handleMessageFriend = async (friendId: string) => {
    const conversationId = await chatApi.startDirect(friendId);
    await queryClient.invalidateQueries({ queryKey: ['conversations'] });
    onStartDirectChat(conversationId);
    onClose();
  };

  const handleRemoveFriend = async (friendId: string) => {
    await socialApi.removeFriend(friendId);
    await refreshAll();
  };

  const handleBlock = async (userId: string) => {
    await socialApi.blockUser(userId);
    await refreshAll();
  };

  const handleReport = async (userId: string, username: string) => {
    await socialApi.reportUser(userId, `Reported user @${username} from Friends drawer`);
    setFeedback(`Report submitted for @${username}`);
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      variant="drawer-right"
      maxWidthClass="max-w-md"
      title="Friends & Connections"
      subtitle="Add contacts by username and start direct channels"
      icon={<Users className="h-4 w-4" />}
    >
      <div className="space-y-6">
        {/* Add Friend Form */}
        <form onSubmit={handleSendRequest} className="vybe-inset space-y-3 rounded-2xl p-4">
          <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--vybe-accent)]">
            <UserPlus className="h-3.5 w-3.5" /> Add by Username
          </p>
          {error && <p className="vybe-alert-danger rounded-lg px-2.5 py-1.5 text-xs">{error}</p>}
          {feedback && (
            <p className="vybe-alert-success rounded-lg px-2.5 py-1.5 text-xs">{feedback}</p>
          )}
          <input
            type="text"
            value={targetUsername}
            onChange={(e) => setTargetUsername(e.target.value.toLowerCase())}
            placeholder="Enter username (e.g. nova_star)"
            className="vybe-input px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional intro note…"
            className="vybe-input px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={sending}
            className="vybe-btn-primary w-full rounded-xl py-2 text-xs disabled:opacity-60"
          >
            {sending ? 'Sending…' : 'Send Friend Request'}
          </button>
        </form>

        {/* Incoming Requests */}
        {data && data.incomingRequests.length > 0 && (
          <div>
            <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--vybe-muted)]">
              Incoming Requests ({data.incomingRequests.length})
            </h3>
            <div className="space-y-2">
              {data.incomingRequests.map((req) => (
                <div
                  key={req.id}
                  className="vybe-inset flex items-center justify-between rounded-2xl p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold">{req.sender.displayName}</p>
                    <p className="text-[var(--vybe-muted)]">@{req.sender.username}</p>
                    {req.message && (
                      <p className="mt-1 italic text-[var(--vybe-muted)]">"{req.message}"</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleRespond(req.id, 'ACCEPT')}
                      aria-label="Accept request"
                      className="vybe-alert-success rounded-lg p-2"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRespond(req.id, 'DECLINE')}
                      aria-label="Decline request"
                      className="vybe-alert-danger rounded-lg p-2"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Friends List */}
        <div>
          <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--vybe-muted)]">
            Your Friends ({data?.friends.length ?? 0})
          </h3>
          {data?.friends.length ? (
            <div className="space-y-2">
              {data.friends.map((friend) => (
                <div
                  key={friend.id}
                  className="vybe-inset flex items-center justify-between rounded-2xl p-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={friend.displayName} size="sm" online={friend.isOnline} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {friend.displayName} {friend.moodEmoji}
                      </p>
                      <p className="truncate text-[var(--vybe-muted)]">@{friend.username}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleMessageFriend(friend.id)}
                      title="Message"
                      className="rounded-lg bg-[color-mix(in_srgb,var(--vybe-primary)_22%,transparent)] p-2 text-[var(--vybe-accent)] transition hover:bg-[color-mix(in_srgb,var(--vybe-primary)_36%,transparent)]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveFriend(friend.id)}
                      title="Remove friend"
                      className="rounded-lg p-2 text-[var(--vybe-muted)] transition hover:bg-[var(--vybe-hover)] hover:text-amber-400"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBlock(friend.id)}
                      title="Block user"
                      className="rounded-lg p-2 text-[var(--vybe-muted)] transition hover:bg-[var(--vybe-danger-bg)] hover:text-[var(--vybe-danger-text)]"
                    >
                      <ShieldBan className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReport(friend.id, friend.username)}
                      title="Report user"
                      className="rounded-lg p-2 text-[var(--vybe-muted)] transition hover:bg-[var(--vybe-warn-bg)] hover:text-[var(--vybe-warn-text)]"
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-[var(--vybe-border)] p-5 text-center text-xs text-[var(--vybe-muted)]">
              No friends added yet. Search by username above to connect!
            </p>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
