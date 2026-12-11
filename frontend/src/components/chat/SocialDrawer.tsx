import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Flag,
  MessageSquare,
  Search,
  ShieldBan,
  ShieldCheck,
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
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(targetUsername.trim()), 220);
    return () => clearTimeout(timer);
  }, [targetUsername]);

  const { data, refetch } = useQuery({
    queryKey: ['social-friends'],
    queryFn: socialApi.listFriends,
    enabled: open,
  });

  const {
    data: searchResults,
    isFetching: searchingUsers,
    refetch: refetchSearch,
  } = useQuery({
    queryKey: ['social-user-search', debouncedSearch],
    queryFn: () => socialApi.searchUsers(debouncedSearch),
    enabled: open && debouncedSearch.length >= 1,
  });

  const refreshAll = async () => {
    await Promise.all([
      refetch(),
      debouncedSearch.length >= 1 ? refetchSearch() : Promise.resolve(),
      queryClient.invalidateQueries({ queryKey: ['dashboard-bootstrap'] }),
      queryClient.invalidateQueries({ queryKey: ['conversations'] }),
    ]);
  };

  const sendRequestToTarget = async (target: string) => {
    setError(null);
    setFeedback(null);
    if (!target.trim()) return;
    setSending(true);
    try {
      await socialApi.sendFriendRequest(target.trim(), note.trim() || undefined);
      setTargetUsername('');
      setDebouncedSearch('');
      setNote('');
      setFeedback('Friend request sent!');
      await refreshAll();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendRequestToTarget(targetUsername);
  };

  const handleRespond = async (requestId: string, action: 'ACCEPT' | 'DECLINE') => {
    setError(null);
    try {
      await socialApi.respondFriendRequest(requestId, action);
      await refreshAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleMessageFriend = async (friendId: string) => {
    setError(null);
    try {
      const conversationId = await chatApi.startDirect(friendId);
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      onStartDirectChat(conversationId);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    setError(null);
    try {
      await socialApi.removeFriend(friendId);
      await refreshAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleBlock = async (userId: string, username: string) => {
    setError(null);
    setFeedback(null);
    try {
      await socialApi.blockUser(userId);
      setFeedback(`Blocked @${username}`);
      await refreshAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleUnblock = async (userId: string, username: string) => {
    setError(null);
    setFeedback(null);
    try {
      await socialApi.unblockUser(userId);
      setFeedback(`Unblocked @${username}`);
      await refreshAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleReport = async (userId: string, username: string) => {
    setError(null);
    try {
      await socialApi.reportUser(userId, `Reported user @${username} from Friends drawer`);
      setFeedback(`Report submitted for @${username}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const blockedUsers = data?.blockedUsers ?? [];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      variant="drawer-right"
      maxWidthClass="max-w-md"
      title="Friends & Connections"
      subtitle="Find people by name or @username and manage connections"
      icon={<Users className="h-4 w-4" />}
    >
      <div className="space-y-6">
        {/* Find Friend & Add Form */}
        <form onSubmit={handleSendRequest} className="vybe-inset space-y-3 rounded-2xl p-4">
          <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--vybe-accent)]">
            <UserPlus className="h-3.5 w-3.5" /> Find Friend
          </p>
          {error && <p className="vybe-alert-danger rounded-lg px-2.5 py-1.5 text-xs">{error}</p>}
          {feedback && (
            <p className="vybe-alert-success rounded-lg px-2.5 py-1.5 text-xs">{feedback}</p>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--vybe-muted)]" />
            <input
              type="text"
              value={targetUsername}
              onChange={(e) => setTargetUsername(e.target.value)}
              placeholder="Search name or @username (any case)"
              className="vybe-input py-2 pl-8 pr-3 text-xs"
            />
          </div>

          {debouncedSearch.length >= 1 && (
            <div className="max-h-52 space-y-1.5 overflow-y-auto rounded-xl border border-[var(--vybe-border)] bg-[var(--vybe-surface-alt)]/50 p-2">
              {searchingUsers && !searchResults ? (
                <p className="px-2 py-1 text-[11px] text-[var(--vybe-muted)]">Searching…</p>
              ) : searchResults && searchResults.length > 0 ? (
                searchResults.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-xs hover:bg-[var(--vybe-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar name={u.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {u.displayName} {u.moodEmoji}
                        </p>
                        <p className="truncate text-[11px] text-[var(--vybe-muted)]">
                          @{u.username}
                        </p>
                      </div>
                    </div>

                    {u.relationship === 'FRIEND' && (
                      <button
                        type="button"
                        onClick={() => void handleMessageFriend(u.id)}
                        className="shrink-0 rounded-lg bg-[color-mix(in_srgb,var(--vybe-primary)_22%,transparent)] px-2.5 py-1 text-[11px] font-medium text-[var(--vybe-accent)]"
                      >
                        Message
                      </button>
                    )}
                    {u.relationship === 'NONE' && (
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => void sendRequestToTarget(u.username)}
                        className="vybe-btn-primary shrink-0 rounded-lg px-2.5 py-1 text-[11px]"
                      >
                        Add
                      </button>
                    )}
                    {u.relationship === 'OUTGOING_PENDING' && (
                      <span className="shrink-0 rounded-lg bg-[var(--vybe-hover)] px-2 py-1 text-[11px] text-[var(--vybe-muted)]">
                        Requested
                      </span>
                    )}
                    {u.relationship === 'INCOMING_PENDING' && u.requestId && (
                      <button
                        type="button"
                        onClick={() => void handleRespond(u.requestId!, 'ACCEPT')}
                        className="vybe-alert-success shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium"
                      >
                        Accept
                      </button>
                    )}
                    {u.relationship === 'BLOCKED_BY_ME' && (
                      <button
                        type="button"
                        onClick={() => void handleUnblock(u.id, u.username)}
                        className="vybe-alert-success shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium"
                      >
                        Unblock
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p className="px-2 py-1 text-[11px] text-[var(--vybe-muted)]">
                  No users found matching &ldquo;{debouncedSearch}&rdquo;.
                </p>
              )}
            </div>
          )}

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional intro note…"
            className="vybe-input px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={sending || !targetUsername.trim()}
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
                      onClick={() => void handleBlock(friend.id, friend.username)}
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
              No friends added yet. Search by name or @username above to connect!
            </p>
          )}
        </div>

        {/* Blocked Users */}
        {blockedUsers.length > 0 && (
          <div>
            <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--vybe-muted)]">
              Blocked Users ({blockedUsers.length})
            </h3>
            <div className="space-y-2">
              {blockedUsers.map((blocked) => (
                <div
                  key={blocked.id}
                  className="vybe-inset flex items-center justify-between rounded-2xl p-3 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={blocked.displayName} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{blocked.displayName}</p>
                      <p className="truncate text-[var(--vybe-muted)]">@{blocked.username}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleUnblock(blocked.id, blocked.username)}
                    className="vybe-alert-success inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Unblock
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
