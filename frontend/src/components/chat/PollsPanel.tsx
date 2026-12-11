import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Check, Plus, X } from 'lucide-react';
import { featuresApi, type PollItem } from '../../services/featuresApi';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { Panel } from '../ui/Panel';

interface PollsPanelProps {
  open: boolean;
  onClose: () => void;
  conversationId: string;
}

export function PollsPanel({ open, onClose, conversationId }: PollsPanelProps) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: polls = [] } = useQuery({
    queryKey: ['conversation-polls', conversationId],
    queryFn: () => featuresApi.listPolls(conversationId),
    enabled: open && Boolean(conversationId),
  });

  useEffect(() => {
    const sock = getSocket();
    if (!sock || !open) return;

    const refreshPolls = (poll: PollItem) => {
      if (poll.conversationId === conversationId) {
        void queryClient.invalidateQueries({ queryKey: ['conversation-polls', conversationId] });
      }
    };

    sock.on('poll:created', refreshPolls);
    sock.on('poll:voted', refreshPolls);
    return () => {
      sock.off('poll:created', refreshPolls);
      sock.off('poll:voted', refreshPolls);
    };
  }, [conversationId, open, queryClient]);

  if (!open) return null;

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const validOpts = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || validOpts.length < 2) {
      setError('Enter a question and at least 2 options.');
      return;
    }

    try {
      await featuresApi.createPoll(conversationId, {
        question: question.trim(),
        options: validOpts,
        allowMultiple,
      });
      setQuestion('');
      setOptions(['', '']);
      setCreating(false);
      await queryClient.invalidateQueries({ queryKey: ['conversation-polls', conversationId] });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleVote = async (pollId: string, optionId: string) => {
    await featuresApi.votePoll(pollId, optionId);
    await queryClient.invalidateQueries({ queryKey: ['conversation-polls', conversationId] });
  };

  return (
    <Panel variant="solid" className="relative z-20 mx-4 mt-2 rounded-2xl p-4 sm:mx-6">
      <div className="flex items-center justify-between border-b border-[var(--vybe-border)] pb-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <BarChart3 className="h-4 w-4 text-[var(--vybe-accent)]" />
          <span>Interactive Polls</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCreating((c) => !c)}
            className="inline-flex items-center gap-1 rounded-lg bg-[color-mix(in_srgb,var(--vybe-primary)_20%,transparent)] px-2.5 py-1 text-[11px] font-medium text-[var(--vybe-accent)]"
          >
            <Plus className="h-3 w-3" /> {creating ? 'Cancel' : 'New Poll'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close polls"
            className="text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {creating ? (
        <form onSubmit={handleCreatePoll} className="mt-3 space-y-2.5 text-xs">
          {error && <p className="text-[var(--vybe-danger-text)]">{error}</p>}
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask the room something…"
            className="vybe-input px-3 py-2"
          />
          {options.map((opt, idx) => (
            <input
              key={idx}
              type="text"
              value={opt}
              onChange={(e) => {
                const copy = [...options];
                copy[idx] = e.target.value;
                setOptions(copy);
              }}
              placeholder={`Option ${idx + 1}`}
              className="vybe-input px-3 py-1.5"
            />
          ))}
          <div className="flex items-center justify-between">
            {options.length < 6 && (
              <button
                type="button"
                onClick={() => setOptions((o) => [...o, ''])}
                className="text-[11px] font-medium text-[var(--vybe-accent)] hover:underline"
              >
                + Add option
              </button>
            )}
            <label className="flex items-center gap-1.5 text-[11px] text-[var(--vybe-muted)]">
              <input
                type="checkbox"
                checked={allowMultiple}
                onChange={(e) => setAllowMultiple(e.target.checked)}
                className="accent-[var(--vybe-primary)]"
              />
              Allow multiple votes
            </label>
          </div>
          <button type="submit" className="vybe-btn-primary w-full rounded-xl py-2 font-semibold">
            Launch Poll
          </button>
        </form>
      ) : (
        <div className="mt-3 max-h-60 space-y-3 overflow-y-auto text-xs">
          {polls.length === 0 ? (
            <p className="py-3 text-center text-[var(--vybe-muted)]">
              No active polls yet. Create one to rally your room!
            </p>
          ) : (
            polls.map((poll) => {
              const totalVotes = poll.options.reduce((s, o) => s + o.votes.length, 0);
              return (
                <div key={poll.id} className="vybe-inset rounded-xl p-3">
                  <p className="font-semibold">{poll.question}</p>
                  <div className="mt-2 space-y-1.5">
                    {poll.options.map((opt) => {
                      const pct =
                        totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
                      const voted = opt.votes.some((v) => v.userId === user?.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => void handleVote(poll.id, opt.id)}
                          className={`relative w-full overflow-hidden rounded-lg border px-3 py-1.5 text-left transition ${
                            voted
                              ? 'border-[var(--vybe-accent)]'
                              : 'border-[var(--vybe-border)] hover:border-[var(--vybe-accent)]/50'
                          }`}
                        >
                          <div
                            className="absolute inset-y-0 left-0 bg-[color-mix(in_srgb,var(--vybe-primary)_22%,transparent)] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                          <div className="relative flex items-center justify-between">
                            <span className="flex items-center gap-1.5">
                              {voted && <Check className="h-3 w-3 text-[var(--vybe-accent)]" />}
                              {opt.label}
                            </span>
                            <span className="font-mono text-[10px] text-[var(--vybe-muted)]">
                              {pct}% ({opt.votes.length})
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </Panel>
  );
}
