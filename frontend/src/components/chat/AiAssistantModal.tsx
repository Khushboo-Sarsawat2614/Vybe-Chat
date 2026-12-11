import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Languages, ShieldCheck, Sparkles, Wand2 } from 'lucide-react';
import { featuresApi } from '../../services/featuresApi';
import { ModalShell } from '../ui/ModalShell';

interface AiAssistantModalProps {
  open: boolean;
  onClose: () => void;
  conversationId: string;
  currentDraft: string;
  onInsertText: (text: string) => void;
}

export function AiAssistantModal({
  open,
  onClose,
  conversationId,
  currentDraft,
  onInsertText,
}: AiAssistantModalProps) {
  const queryClient = useQueryClient();
  const [tone, setTone] = useState<'casual' | 'friendly' | 'professional' | 'poetic'>('friendly');
  const [language, setLanguage] = useState('Spanish');
  const [loading, setLoading] = useState(false);
  const [outputText, setOutputText] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [providerLabel, setProviderLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: consent } = useQuery({
    queryKey: ['ai-consent'],
    queryFn: featuresApi.getAiConsent,
    enabled: open,
  });

  const handleToggleConsent = async (granted: boolean) => {
    setError(null);
    await featuresApi.setAiConsent(granted);
    await queryClient.invalidateQueries({ queryKey: ['ai-consent'] });
  };

  const handleMissed = async () => {
    setError(null);
    setLoading(true);
    setSuggestions([]);
    try {
      const res = await featuresApi.whatDidIMiss(conversationId);
      setOutputText(res.summary);
      setProviderLabel(res.provider);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleAssist = async (
    mode: 'grammar' | 'rewrite' | 'translate' | 'smart_replies' | 'starters',
  ) => {
    setError(null);
    setLoading(true);
    try {
      const res = await featuresApi.aiAssist({
        mode,
        text: currentDraft,
        tone,
        targetLanguage: language,
        conversationId,
      });
      setOutputText(res.result);
      setSuggestions(res.suggestions);
      setProviderLabel(res.provider);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      variant="drawer-right"
      maxWidthClass="max-w-md"
      title="VYBE AI Co-Pilot"
      subtitle="Opt-in summaries, draft tuning & smart replies"
      icon={<Bot className="h-4 w-4" />}
    >
      <div className="space-y-4 text-xs">
        {/* Consent Control */}
        <div className="vybe-inset rounded-2xl p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Privacy-First AI Consent</span>
            </div>
            <input
              type="checkbox"
              checked={Boolean(consent?.consentGranted)}
              onChange={(e) => void handleToggleConsent(e.target.checked)}
              aria-label="Enable AI assistant consent"
              className="h-4 w-4 accent-[var(--vybe-primary)]"
            />
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--vybe-muted)]">
            Private messages are never sent to AI models without your explicit opt-in.{' '}
            {consent?.externalProviderConfigured
              ? 'External LLM provider configured.'
              : 'Running in local privacy-preserving mode.'}
          </p>
        </div>

        {error && (
          <div role="alert" className="vybe-alert-danger rounded-xl p-3">
            {error}
          </div>
        )}

        {/* Quick Actions */}
        <div className="space-y-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleMissed()}
            className="vybe-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold"
          >
            <Sparkles className="h-4 w-4" /> What did I miss? (Catch-Up Summary)
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleAssist('smart_replies')}
              className="vybe-inset rounded-xl py-2 font-medium transition hover:border-[var(--vybe-accent)]"
            >
              Smart Replies
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleAssist('starters')}
              className="vybe-inset rounded-xl py-2 font-medium transition hover:border-[var(--vybe-accent)]"
            >
              Icebreakers
            </button>
          </div>
        </div>

        {/* Draft Enhancer */}
        <div className="vybe-inset space-y-3 rounded-2xl p-4">
          <p className="font-semibold text-[var(--vybe-accent)]">
            Draft Enhancer ({currentDraft ? `"${currentDraft.slice(0, 32)}…"` : 'type in composer first'})
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleAssist('grammar')}
              className="rounded-xl border border-[var(--vybe-border)] bg-[var(--vybe-bg)] py-2 transition hover:border-[var(--vybe-accent)]"
            >
              Fix Grammar
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleAssist('rewrite')}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--vybe-border)] bg-[var(--vybe-bg)] py-2 transition hover:border-[var(--vybe-accent)]"
            >
              <Wand2 className="h-3.5 w-3.5" /> Rewrite ({tone})
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {(['friendly', 'casual', 'professional', 'poetic'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                className={`rounded-lg py-1.5 capitalize transition ${
                  tone === t
                    ? 'bg-[var(--vybe-primary)] text-white'
                    : 'border border-[var(--vybe-border)] bg-[var(--vybe-bg)] text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="vybe-input flex-1 px-2.5 py-2"
            >
              <option value="Spanish">Spanish</option>
              <option value="French">French</option>
              <option value="Japanese">Japanese</option>
              <option value="Hindi">Hindi</option>
              <option value="German">German</option>
            </select>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleAssist('translate')}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--vybe-border)] bg-[var(--vybe-bg)] px-3 py-2 transition hover:border-[var(--vybe-accent)]"
            >
              <Languages className="h-3.5 w-3.5" /> Translate
            </button>
          </div>
        </div>

        {/* Output Area */}
        {loading && (
          <div className="vybe-inset rounded-2xl p-4 text-center text-[var(--vybe-muted)]">
            Synthesizing response…
          </div>
        )}

        {outputText && !loading && (
          <div className="space-y-2.5 rounded-2xl border border-[var(--vybe-accent)]/40 bg-[color-mix(in_srgb,var(--vybe-primary)_10%,transparent)] p-4">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[var(--vybe-accent)]">
              <span>AI Output</span>
              {providerLabel && <span>Mode: {providerLabel}</span>}
            </div>
            <p className="whitespace-pre-wrap leading-relaxed text-[var(--vybe-text)]">
              {outputText}
            </p>
            <button
              type="button"
              onClick={() => {
                onInsertText(outputText);
                onClose();
              }}
              className="rounded-xl bg-[var(--vybe-primary)] px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              Insert into Composer
            </button>
          </div>
        )}

        {suggestions.length > 0 && !loading && (
          <div className="space-y-2">
            <p className="font-semibold text-[var(--vybe-muted)]">Tap to use suggestion:</p>
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  onInsertText(s);
                  onClose();
                }}
                className="vybe-inset block w-full rounded-xl p-3 text-left transition hover:border-[var(--vybe-accent)]"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
