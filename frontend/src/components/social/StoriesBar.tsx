import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Sparkles, Trash2, X } from 'lucide-react';
import { MOOD_DEFINITIONS } from '../../config/themes';
import { featuresApi, type StoryItem } from '../../services/featuresApi';
import { useAuthStore } from '../../store/authStore';
import type { MoodType } from '../../types/vybe';
import { ModalShell } from '../ui/ModalShell';
import { Panel } from '../ui/Panel';

const GRADIENTS = [
  'from-violet-600 to-cyan-500',
  'from-fuchsia-600 to-amber-500',
  'from-emerald-500 to-teal-600',
  'from-rose-500 to-indigo-600',
  'from-sky-500 to-blue-700',
];

export function StoriesBar() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewingStory, setViewingStory] = useState<StoryItem | null>(null);
  const [caption, setCaption] = useState('');
  const [moodTag, setMoodTag] = useState<MoodType>('HAPPY');
  const [bgGradient, setBgGradient] = useState(GRADIENTS[0]!);
  const [posting, setPosting] = useState(false);

  const { data: stories = [] } = useQuery({
    queryKey: ['vybe-stories'],
    queryFn: featuresApi.listStories,
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;
    setPosting(true);
    try {
      await featuresApi.createStory({ caption: caption.trim(), moodTag, bgGradient });
      setCaption('');
      setComposerOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['vybe-stories'] }),
        queryClient.invalidateQueries({ queryKey: ['gamification-overview'] }),
      ]);
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (storyId: string) => {
    await featuresApi.deleteStory(storyId);
    setViewingStory(null);
    await queryClient.invalidateQueries({ queryKey: ['vybe-stories'] });
  };

  return (
    <Panel className="rounded-2xl p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--vybe-muted)]">
          24h Mood Stories
        </h2>
        <span className="text-[11px] font-medium text-[var(--vybe-accent)]">
          Share your current frequency
        </span>
      </div>

      <div className="flex items-center gap-3.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="group flex shrink-0 flex-col items-center gap-1.5"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-dashed border-[var(--vybe-accent)] bg-[color-mix(in_srgb,var(--vybe-primary)_14%,transparent)] text-[var(--vybe-accent)] transition group-hover:scale-105 group-hover:bg-[color-mix(in_srgb,var(--vybe-primary)_24%,transparent)]">
            <Plus className="h-5 w-5" />
          </div>
          <span className="text-[11px] font-medium text-[var(--vybe-text)]">Add Story</span>
        </button>

        {stories.map((story) => (
          <button
            key={story.id}
            type="button"
            onClick={() => setViewingStory(story)}
            className="group flex shrink-0 flex-col items-center gap-1.5"
          >
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${story.bgGradient} p-0.5 shadow-vybe-glow transition group-hover:scale-105`}
            >
              <div className="flex h-full w-full items-center justify-center rounded-[14px] bg-[var(--vybe-bg)]/45 text-lg backdrop-blur-sm">
                {story.moodTag ? MOOD_DEFINITIONS[story.moodTag]?.emoji : '✨'}
              </div>
            </div>
            <span className="max-w-16 truncate text-[11px] text-[var(--vybe-muted)] group-hover:text-[var(--vybe-text)]">
              {story.user.profile?.displayName || story.user.username}
            </span>
          </button>
        ))}

        {stories.length === 0 && (
          <p className="text-xs text-[var(--vybe-muted)]">
            No live stories yet — post the first mood pulse for your circle.
          </p>
        )}
      </div>

      {/* Create Story Modal */}
      <ModalShell
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        title="Post a 24h Mood Story"
        subtitle="Broadcast a short frequency update to friends"
        icon={<Sparkles className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <textarea
            rows={3}
            required
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="What's your vibe right now?"
            className="vybe-input p-3 text-sm"
          />

          <div>
            <p className="mb-2 text-[11px] font-medium text-[var(--vybe-muted)]">Mood Tag</p>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(MOOD_DEFINITIONS) as MoodType[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMoodTag(m)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    moodTag === m
                      ? 'bg-[var(--vybe-primary)] text-white'
                      : 'vybe-inset text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]'
                  }`}
                >
                  <span>{MOOD_DEFINITIONS[m].emoji}</span>
                  <span>{MOOD_DEFINITIONS[m].label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--vybe-muted)]">Card Gradient</span>
            <div className="flex gap-2">
              {GRADIENTS.map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-label={`Select gradient ${g}`}
                  onClick={() => setBgGradient(g)}
                  className={`h-6 w-6 rounded-full bg-gradient-to-br ${g} transition ${
                    bgGradient === g ? 'ring-2 ring-[var(--vybe-text)] ring-offset-2 ring-offset-[var(--vybe-bg)]' : 'opacity-75 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={posting}
            className="vybe-btn-primary w-full rounded-xl py-2.5 text-sm disabled:opacity-60"
          >
            {posting ? 'Sharing…' : 'Publish Story'}
          </button>
        </form>
      </ModalShell>

      {/* Story Viewer */}
      <AnimatePresence>
        {viewingStory && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setViewingStory(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className={`relative z-10 flex h-96 w-full max-w-sm flex-col justify-between rounded-3xl bg-gradient-to-br ${viewingStory.bgGradient} p-6 text-white shadow-vybe-card`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-display text-sm font-bold">
                    {viewingStory.user.profile?.displayName || viewingStory.user.username}
                  </p>
                  <p className="text-[11px] opacity-85">
                    {viewingStory.moodTag
                      ? `${MOOD_DEFINITIONS[viewingStory.moodTag].emoji} ${
                          MOOD_DEFINITIONS[viewingStory.moodTag].label
                        }`
                      : 'Mood Story'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {viewingStory.userId === user?.id && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(viewingStory.id)}
                      aria-label="Delete story"
                      className="rounded-lg bg-black/25 p-1.5 transition hover:bg-black/45"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewingStory(null)}
                    aria-label="Close story"
                    className="rounded-lg bg-black/25 p-1.5 transition hover:bg-black/45"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="my-auto text-center">
                <Sparkles className="mx-auto mb-3 h-7 w-7 opacity-90" />
                <p className="font-display text-xl font-semibold leading-snug">
                  {viewingStory.caption}
                </p>
              </div>

              <p className="text-center font-mono text-[11px] opacity-80">
                Posted{' '}
                {new Date(viewingStory.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </Panel>
  );
}
