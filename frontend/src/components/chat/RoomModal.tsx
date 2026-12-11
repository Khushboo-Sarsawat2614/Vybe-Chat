import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Compass, Hash, KeyRound, Lock, Plus, Sparkles } from 'lucide-react';
import { UNIVERSE_ENVIRONMENTS } from '../../config/universes';
import { chatApi } from '../../services/chatApi';
import { ModalShell } from '../ui/ModalShell';
import { SegmentedControl } from '../ui/SegmentedControl';

interface RoomModalProps {
  open: boolean;
  onClose: () => void;
  onRoomEntered: (conversationId: string) => void;
}

export function RoomModal({ open, onClose, onRoomEntered }: RoomModalProps) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'create' | 'join' | 'discover'>('create');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'ROOM' | 'GROUP'>('ROOM');
  const [isPrivate, setIsPrivate] = useState(true);
  const [universeTheme, setUniverseTheme] = useState('aurora-nebula');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: publicRooms } = useQuery({
    queryKey: ['discover-rooms'],
    queryFn: chatApi.discoverRooms,
    enabled: open && mode === 'discover',
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Room name is required.');
      return;
    }

    setSubmitting(true);
    try {
      const room = await chatApi.createRoom({
        name: name.trim(),
        description: description.trim() || undefined,
        type,
        isPrivate,
        universeTheme,
      });
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setName('');
      setDescription('');
      onRoomEntered(room.id);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const room = await chatApi.joinByInviteCode(inviteCode.trim());
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setInviteCode('');
      onRoomEntered(room.id);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinPublic = async (roomId: string) => {
    const id = await chatApi.joinPublicRoom(roomId);
    await queryClient.invalidateQueries({ queryKey: ['conversations'] });
    onRoomEntered(id);
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Rooms & Universes"
      subtitle="Launch a spatial channel, enter an invite code, or explore public rooms"
      icon={<Sparkles className="h-4 w-4" />}
      maxWidthClass="max-w-lg"
    >
      <SegmentedControl<'create' | 'join' | 'discover'>
        layoutId="room-modal-tabs"
        fullWidth
        value={mode}
        onChange={(next) => {
          setMode(next);
          setError(null);
        }}
        options={[
          { id: 'create', label: 'Create', icon: <Plus className="h-3.5 w-3.5" /> },
          { id: 'join', label: 'Invite Code', icon: <KeyRound className="h-3.5 w-3.5" /> },
          { id: 'discover', label: 'Explore', icon: <Compass className="h-3.5 w-3.5" /> },
        ]}
      />

      {error && (
        <div role="alert" className="vybe-alert-danger mt-4 rounded-xl px-3.5 py-2.5 text-xs">
          {error}
        </div>
      )}

      {mode === 'create' && (
        <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]">
              Room Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cyberpunk Design Lab"
              className="vybe-input px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]">
              Description (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Late-night synth & code sessions"
              className="vybe-input px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]">
                Channel Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'ROOM' | 'GROUP')}
                className="vybe-input px-3 py-2 text-xs"
              >
                <option value="ROOM">Universe Room</option>
                <option value="GROUP">Private Group</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]">
                Universe Atmosphere
              </label>
              <select
                value={universeTheme}
                onChange={(e) => setUniverseTheme(e.target.value)}
                className="vybe-input px-3 py-2 text-xs"
              >
                {Object.values(UNIVERSE_ENVIRONMENTS).map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--vybe-muted)]">
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              className="h-4 w-4 accent-[var(--vybe-primary)]"
            />
            <Lock className="h-3.5 w-3.5 text-[var(--vybe-accent)]" />
            Private room (requires invite code or direct invite)
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="vybe-btn-primary w-full rounded-xl py-2.5 text-sm disabled:opacity-60"
          >
            {submitting ? 'Creating Space…' : 'Launch Room'}
          </button>
        </form>
      )}

      {mode === 'join' && (
        <form onSubmit={handleJoinCode} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]">
              Room Invite Code
            </label>
            <input
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="VYBE-A1B2C3"
              className="vybe-input px-4 py-2.5 font-mono text-sm uppercase tracking-wider"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="vybe-btn-primary w-full rounded-xl py-2.5 text-sm disabled:opacity-60"
          >
            {submitting ? 'Joining…' : 'Join Room'}
          </button>
        </form>
      )}

      {mode === 'discover' && (
        <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto pr-1">
          {publicRooms?.length ? (
            publicRooms.map((room) => (
              <div
                key={room.id}
                className="vybe-inset flex items-center justify-between rounded-2xl p-3.5 text-xs"
              >
                <div>
                  <p className="flex items-center gap-1 font-display text-sm font-bold">
                    <Hash className="h-3.5 w-3.5 text-[var(--vybe-accent)]" />
                    {room.name}
                  </p>
                  <p className="mt-0.5 text-[var(--vybe-muted)]">
                    {room.description || room.universeTheme} · {room.memberCount} members
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleJoinPublic(room.id)}
                  className="vybe-btn-primary rounded-xl px-3.5 py-1.5 text-xs"
                >
                  Join
                </button>
              </div>
            ))
          ) : (
            <p className="rounded-2xl border border-dashed border-[var(--vybe-border)] p-6 text-center text-xs text-[var(--vybe-muted)]">
              No public rooms available yet. Switch to Create to launch the first public universe!
            </p>
          )}
        </div>
      )}
    </ModalShell>
  );
}
