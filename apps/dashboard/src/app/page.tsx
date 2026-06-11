'use client';

import {
  BarChart3,
  Bot,
  CalendarDays,
  ImagePlus,
  LogOut,
  MessageSquareText,
  Mic2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  UploadCloud,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { apiRequest, resolveImageUrl } from '../lib/api';

type Tab = 'status' | 'program' | 'speakers' | 'sessions' | 'analytics';

type Health = {
  telegramBot: { status: string };
  database: { status: string };
  aiService: { status: string; provider: string; model: string };
};

type ProgramItem = {
  id: string;
  title: string;
  startsAt: string;
  location?: string;
  description?: string;
};

type EventDay = {
  id: string;
  title: string;
  dayNumber: number;
  programItems: ProgramItem[];
};

type Speaker = {
  id: string;
  fullName: string;
  bio?: string;
  description?: string;
  photoUrl?: string;
};

type SessionOption = {
  id: string;
  title: string;
  questions: Array<{ id: string; text: string; broadcastedAt?: string; isActive?: boolean }>;
};

type Session = {
  id: string;
  title: string;
  type: 'REGULAR' | 'MULTI_GROUP';
  status: string;
  eventDayId: string;
  createdAt: string;
  eventDay?: { title: string };
  options: SessionOption[];
  questions: Array<{ id: string; text: string; broadcastedAt?: string; isActive?: boolean }>;
};

type AuthResponse = {
  accessToken: string;
  admin: { email: string };
};

type ProgramDraft = {
  id?: string;
  eventDayId: string;
  startsAt: string;
  description: string;
};

type SpeakerDraft = {
  id?: string;
  fullName: string;
  description: string;
  photoUrl: string;
  imageFile?: File | null;
};

type AiReport = {
  id: string;
  summary: string;
  themes?: unknown;
  problems?: unknown;
  recommendations?: unknown;
  rawResponse?: unknown;
  generatedAt: string;
};

type AnalyticsOverview = {
  totalParticipants: number;
  totalAnswers: number;
  totalSessions: number;
  lastGeneratedAt?: string | null;
  report?: AiReport | null;
};

const tabs: Array<{ id: Tab; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'status', label: 'Статус', icon: Bot },
  { id: 'program', label: 'Программа', icon: CalendarDays },
  { id: 'speakers', label: 'Спикеры', icon: Mic2 },
  { id: 'sessions', label: 'Сессии', icon: MessageSquareText },
  { id: 'analytics', label: 'Аналитика', icon: BarChart3 },
];

export default function DashboardPage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tab, setTab] = useState<Tab>('status');
  const [health, setHealth] = useState<Health | null>(null);
  const [days, setDays] = useState<EventDay[]>([]);
  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setToken(localStorage.getItem('event_admin_token'));
  }, []);

  useEffect(() => {
    if (!token) return;
    void loadAll();
  }, [token]);

  async function loadAll() {
    try {
      setLoading(true);
      setError('');
      const [healthData, programData, speakerData, sessionData] = await Promise.all([
        apiRequest<Health>('/health'),
        apiRequest<EventDay[]>('/program'),
        apiRequest<Speaker[]>('/speakers'),
        apiRequest<Session[]>('/sessions', { token }),
      ]);
      setHealth(healthData);
      setDays(programData);
      setSpeakers(speakerData);
      setSessions(sessionData);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function login(event: FormEvent) {
    event.preventDefault();
    try {
      setError('');
      const data = await apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } });
      localStorage.setItem('event_admin_token', data.accessToken);
      setToken(data.accessToken);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  function logout() {
    localStorage.removeItem('event_admin_token');
    setToken(null);
  }

  if (!token) {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <form onSubmit={login} className="w-full max-w-sm rounded-lg border border-line bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold">Event Assistant Admin</h1>
          <div className="mt-5 space-y-3">
            <input className="w-full rounded-md border border-line px-3 py-2" placeholder="Email" value={email} onChange={(event) => setEmail(event.target.value)} />
            <input className="w-full rounded-md border border-line px-3 py-2" placeholder="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
            {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
            <button className="w-full rounded-md bg-brand px-4 py-2 font-medium text-white">Войти</button>
          </div>
        </form>
      </main>
    );
  }

  const activeTab = tabs.find((item) => item.id === tab);
  const showGlobalRefresh = tab !== 'program' && tab !== 'speakers' && tab !== 'sessions';

  return (
    <main className="min-h-screen overflow-y-auto">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <div>
            <h1 className="text-xl font-semibold">Event Assistant Platform</h1>
            <p className="text-sm text-slate-500">Admin Dashboard</p>
          </div>
          <button onClick={logout} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm">
            <LogOut size={16} /> Выйти
          </button>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-[220px_1fr] gap-5 px-5 py-5">
        <nav className="space-y-1">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);
                  setMessage('');
                  setError('');
                }}
                className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm ${tab === item.id ? 'bg-ink text-white' : 'hover:bg-white'}`}
              >
                <Icon size={16} /> {item.label}
              </button>
            );
          })}
        </nav>

        <section className="rounded-lg border border-line bg-white p-5">
          <div className="mb-4 flex min-h-10 items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{activeTab?.label}</h2>
            {showGlobalRefresh ? (
              <button onClick={loadAll} disabled={loading} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm disabled:opacity-60">
                <RefreshCw size={16} /> {loading ? 'Обновление...' : 'Обновить'}
              </button>
            ) : null}
          </div>
          {message ? <p className="mb-4 rounded-md bg-panel px-3 py-2 text-sm">{message}</p> : null}
          {error ? <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          {tab === 'status' && <StatusView health={health} />}
          {tab === 'program' && <ProgramView token={token} days={days} loading={loading} onChanged={loadAll} setMessage={setMessage} />}
          {tab === 'speakers' && <SpeakersView token={token} speakers={speakers} loading={loading} onRefresh={loadAll} />}
          {tab === 'sessions' && <SessionsView2 token={token} days={days} sessions={sessions} onChanged={loadAll} setMessage={setMessage} />}
          {tab === 'analytics' && <AnalyticsView token={token} days={days} sessions={sessions} />}
        </section>
      </div>
    </main>
  );
}

function StatusView({ health }: { health: Health | null }) {
  const cards = useMemo(
    () => [
      ['Telegram Bot', health?.telegramBot.status ?? 'loading'],
      ['Database', health?.database.status ?? 'loading'],
      ['AI Service', health ? `${health.aiService.provider} / ${health.aiService.status}` : 'loading'],
    ],
    [health],
  );

  return (
    <div className="grid grid-cols-3 gap-3">
      {cards.map(([label, status]) => (
        <div key={label} className="rounded-lg border border-line bg-panel p-4">
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-2 text-lg font-semibold">{status}</p>
        </div>
      ))}
    </div>
  );
}

function ProgramView({
  token,
  days,
  loading,
  onChanged,
  setMessage,
}: {
  token: string;
  days: EventDay[];
  loading: boolean;
  onChanged: () => Promise<void>;
  setMessage: (value: string) => void;
}) {
  const [selectedDayId, setSelectedDayId] = useState('');
  const [drafts, setDrafts] = useState<Record<string, ProgramDraft>>({});
  const [editing, setEditing] = useState<{ rowKey: string; field: 'date' | 'description' } | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedDayId && days[0]?.id) setSelectedDayId(days[0].id);
  }, [days, selectedDayId]);

  const selectedDay = days.find((day) => day.id === selectedDayId) ?? days[0];
  const rows = selectedDay?.programItems ?? [];
  const draftRows = Object.entries(drafts)
    .filter(([, draft]) => draft.eventDayId === selectedDay?.id && !draft.id)
    .map(([rowKey, draft]) => ({ rowKey, draft }));

  function openExisting(item: ProgramItem, field: 'date' | 'description') {
    setDrafts((current) => ({
      ...current,
      [item.id]: current[item.id] ?? {
        id: item.id,
        eventDayId: selectedDay!.id,
        startsAt: toDateTimeLocal(item.startsAt),
        description: item.description || item.title || '',
      },
    }));
    setEditing({ rowKey: item.id, field });
  }

  function addDraftRow() {
    if (!selectedDay) return;
    const rowKey = `new-${Date.now()}`;
    setDrafts((current) => ({
      ...current,
      [rowKey]: {
        eventDayId: selectedDay.id,
        startsAt: '',
        description: '',
      },
    }));
    setEditing({ rowKey, field: 'date' });
  }

  function updateDraft(rowKey: string, patch: Partial<ProgramDraft>) {
    setDrafts((current) => ({
      ...current,
      [rowKey]: { ...current[rowKey], ...patch },
    }));
  }

  async function saveRow(rowKey: string) {
    const draft = drafts[rowKey];
    if (!draft) return;

    if (!draft.startsAt || !draft.description.trim()) {
      setError('Заполните дату и описание события.');
      return;
    }

    const title = draft.description.trim().slice(0, 90);
    const body = {
      eventDayId: draft.eventDayId,
      startsAt: new Date(draft.startsAt).toISOString(),
      title,
      description: draft.description.trim(),
    };

    try {
      setSavingKey(rowKey);
      setError('');
      if (draft.id) {
        await apiRequest(`/program/${draft.id}`, { method: 'PATCH', token, body });
      } else {
        await apiRequest('/program', { method: 'POST', token, body });
      }
      await apiRequest<{ notified: number }>('/program/notify', { method: 'POST', token });
      setDrafts((current) => {
        const next = { ...current };
        delete next[rowKey];
        return next;
      });
      setMessage('Программа сохранена, участникам отправлено уведомление.');
      await onChanged();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <select className="rounded-md border border-line px-3 py-2 text-sm" value={selectedDay?.id ?? ''} onChange={(event) => setSelectedDayId(event.target.value)}>
          {days.map((day) => (
            <option key={day.id} value={day.id}>
              {day.title || `День ${day.dayNumber}`}
            </option>
          ))}
        </select>
      </div>

      {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      <div className="overflow-hidden rounded-lg border border-line">
        <div className="grid grid-cols-[220px_1fr_130px] bg-panel px-4 py-3 text-sm font-semibold text-slate-600">
          <span>Дата</span>
          <span>Описание</span>
          <span className="text-right">Действие</span>
        </div>

        {loading ? <TableEmpty text="Загрузка программы..." /> : null}
        {!loading && rows.length === 0 && draftRows.length === 0 ? <TableEmpty text="Для выбранного дня пока нет событий." /> : null}

        {rows.map((item) => {
          const draft = drafts[item.id];
          const visibleDate = draft?.startsAt ? new Date(draft.startsAt).toLocaleString('ru-RU') : new Date(item.startsAt).toLocaleString('ru-RU');
          const visibleDescription = draft?.description ?? item.description ?? item.title;
          const hasChanges = Boolean(draft);

          return (
            <div key={item.id} className="grid grid-cols-[220px_1fr_130px] items-start border-t border-line px-4 py-3 text-sm">
              <button onClick={() => openExisting(item, 'date')} className="rounded-md px-2 py-1 text-left hover:bg-panel">
                {visibleDate}
              </button>
              <button onClick={() => openExisting(item, 'description')} className="min-h-9 rounded-md px-2 py-1 text-left hover:bg-panel">
                {visibleDescription || 'Добавить описание'}
              </button>
              <div className="text-right">
                {hasChanges ? (
                  <button onClick={() => saveRow(item.id)} disabled={savingKey === item.id} className="inline-flex items-center gap-2 rounded-md bg-brand px-3 py-2 text-white disabled:opacity-60">
                    <Save size={15} /> {savingKey === item.id ? 'Сохранение' : 'Сохранить'}
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}

        {draftRows.map(({ rowKey, draft }) => (
          <div key={rowKey} className="grid grid-cols-[220px_1fr_130px] items-start border-t border-line bg-slate-50 px-4 py-3 text-sm">
            <button onClick={() => setEditing({ rowKey, field: 'date' })} className="rounded-md px-2 py-1 text-left hover:bg-white">
              {draft.startsAt ? new Date(draft.startsAt).toLocaleString('ru-RU') : 'Выбрать дату'}
            </button>
            <button onClick={() => setEditing({ rowKey, field: 'description' })} className="min-h-9 rounded-md px-2 py-1 text-left hover:bg-white">
              {draft.description || 'Добавить описание'}
            </button>
            <div className="text-right">
              <button onClick={() => saveRow(rowKey)} disabled={savingKey === rowKey} className="inline-flex items-center gap-2 rounded-md bg-brand px-3 py-2 text-white disabled:opacity-60">
                <Save size={15} /> {savingKey === rowKey ? 'Сохранение' : 'Сохранить'}
              </button>
            </div>
          </div>
        ))}

        <button onClick={addDraftRow} className="flex w-full items-center justify-center gap-2 border-t border-line px-4 py-3 text-sm font-medium text-brand hover:bg-panel">
          <Plus size={16} /> Добавить событие
        </button>
      </div>

      {editing ? (
        <ProgramEditModal
          field={editing.field}
          draft={drafts[editing.rowKey]}
          onClose={() => setEditing(null)}
          onChange={(patch) => updateDraft(editing.rowKey, patch)}
        />
      ) : null}
    </div>
  );
}

function ProgramEditModal({
  field,
  draft,
  onClose,
  onChange,
}: {
  field: 'date' | 'description';
  draft?: ProgramDraft;
  onClose: () => void;
  onChange: (patch: Partial<ProgramDraft>) => void;
}) {
  if (!draft) return null;

  return (
    <Modal title={field === 'date' ? 'Дата и время события' : 'Описание события'} onClose={onClose}>
      <div className="space-y-4">
        {field === 'date' ? (
          <input className="w-full rounded-md border border-line px-3 py-2" type="datetime-local" value={draft.startsAt} onChange={(event) => onChange({ startsAt: event.target.value })} />
        ) : (
          <textarea
            className="min-h-40 w-full resize-y rounded-md border border-line px-3 py-2"
            placeholder="Введите описание события"
            value={draft.description}
            onChange={(event) => onChange({ description: event.target.value })}
          />
        )}
        <div className="flex justify-end">
          <button onClick={onClose} className="rounded-md bg-ink px-4 py-2 text-white">
            Готово
          </button>
        </div>
      </div>
    </Modal>
  );
}

function SpeakersView({ token, speakers, loading, onRefresh }: { token: string; speakers: Speaker[]; loading: boolean; onRefresh: () => Promise<void> }) {
  const [modalMode, setModalMode] = useState<'create' | 'view' | 'edit' | null>(null);
  const [selectedSpeaker, setSelectedSpeaker] = useState<Speaker | null>(null);
  const [draft, setDraft] = useState<SpeakerDraft>({ fullName: '', description: '', photoUrl: '', imageFile: null });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  function openCreate() {
    setSelectedSpeaker(null);
    setDraft({ fullName: '', description: '', photoUrl: '', imageFile: null });
    setError('');
    setModalMode('create');
  }

  function openView(speaker: Speaker) {
    setSelectedSpeaker(speaker);
    setDraft({
      id: speaker.id,
      fullName: speaker.fullName,
      description: speaker.description ?? '',
      photoUrl: speaker.photoUrl ?? '',
      imageFile: null,
    });
    setError('');
    setModalMode('view');
  }

  function openEdit() {
    setModalMode('edit');
  }

  async function uploadImage(file: File) {
    setUploading(true);
    setError('');
    const previewUrl = URL.createObjectURL(file);
    setDraft((current) => ({ ...current, imageFile: file, photoUrl: previewUrl }));
    setUploading(false);
  }

  async function saveSpeaker(event: FormEvent) {
    event.preventDefault();
    if (!draft.fullName.trim()) {
      setError('Укажите ФИО спикера.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      const body = new FormData();
      body.append('fullName', draft.fullName.trim());
      body.append('name', draft.fullName.trim());
      body.append('description', draft.description.trim());
      if (draft.imageFile) {
        body.append('image', draft.imageFile);
      }

      if (modalMode === 'edit' && draft.id) {
        await apiRequest(`/speakers/${draft.id}`, { method: 'PATCH', token, body });
      } else {
        await apiRequest('/speakers', { method: 'POST', token, body });
      }

      setModalMode(null);
      await onRefresh();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        <button onClick={onRefresh} disabled={loading} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm disabled:opacity-60">
          <RefreshCw size={16} /> {loading ? 'Обновление...' : 'Обновить'}
        </button>
        <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-md bg-brand px-3 py-2 text-sm font-medium text-white">
          <Plus size={16} /> Добавить
        </button>
      </div>

      {error && !modalMode ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      {loading ? <TableEmpty text="Загрузка спикеров..." /> : null}
      {!loading && speakers.length === 0 ? <TableEmpty text="Спикеры пока не добавлены." /> : null}

      <div className="grid grid-cols-3 gap-3">
        {speakers.map((speaker) => (
          <button key={speaker.id} onClick={() => openView(speaker)} className="rounded-lg border border-line p-3 text-left transition hover:border-brand hover:shadow-sm">
            {speaker.photoUrl ? (
              <img className="mb-3 h-36 w-full rounded-md object-cover" src={resolveImageUrl(speaker.photoUrl)} alt={speaker.fullName} />
            ) : (
              <div className="mb-3 grid h-36 place-items-center rounded-md bg-panel text-slate-400">
                <Mic2 size={28} />
              </div>
            )}
            <h3 className="font-semibold">{speaker.fullName}</h3>
            <p className="mt-1 line-clamp-3 text-sm text-slate-600">{speaker.description || 'Описание не указано'}</p>
          </button>
        ))}
      </div>

      {modalMode ? (
        <SpeakerModal
          mode={modalMode}
          draft={draft}
          selectedSpeaker={selectedSpeaker}
          saving={saving}
          uploading={uploading}
          error={error}
          onClose={() => setModalMode(null)}
          onEdit={openEdit}
          onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))}
          onUpload={uploadImage}
          onSave={saveSpeaker}
        />
      ) : null}
    </div>
  );
}

function SpeakerModal({
  mode,
  draft,
  selectedSpeaker,
  saving,
  uploading,
  error,
  onClose,
  onEdit,
  onChange,
  onUpload,
  onSave,
}: {
  mode: 'create' | 'view' | 'edit';
  draft: SpeakerDraft;
  selectedSpeaker: Speaker | null;
  saving: boolean;
  uploading: boolean;
  error: string;
  onClose: () => void;
  onEdit: () => void;
  onChange: (patch: Partial<SpeakerDraft>) => void;
  onUpload: (file: File) => Promise<void>;
  onSave: (event: FormEvent) => Promise<void>;
}) {
  const isReadonly = mode === 'view';

  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (file) void onUpload(file);
  }

  return (
    <Modal title={mode === 'create' ? 'Добавить спикера' : isReadonly ? 'Карточка спикера' : 'Изменить спикера'} onClose={onClose}>
      {isReadonly ? (
        <div className="space-y-4">
          {selectedSpeaker?.photoUrl ? (
            <img className="h-64 w-full rounded-md object-cover" src={resolveImageUrl(selectedSpeaker.photoUrl)} alt={selectedSpeaker.fullName} />
          ) : (
            <div className="grid h-64 place-items-center rounded-md bg-panel text-slate-400">
              <Mic2 size={32} />
            </div>
          )}
          <div>
            <h3 className="text-xl font-semibold">{selectedSpeaker?.fullName}</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{selectedSpeaker?.description || 'Описание не указано'}</p>
          </div>
          <div className="flex justify-end">
            <button onClick={onEdit} className="inline-flex items-center gap-2 rounded-md bg-brand px-4 py-2 text-white">
              <Pencil size={16} /> Изменить
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSave} className="space-y-4">
          <input className="w-full rounded-md border border-line px-3 py-2" placeholder="ФИО" value={draft.fullName} onChange={(event) => onChange({ fullName: event.target.value })} />
          <textarea
            className="min-h-32 w-full resize-y rounded-md border border-line px-3 py-2"
            placeholder="Описание"
            value={draft.description}
            onChange={(event) => onChange({ description: event.target.value })}
          />
          <label
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              handleFiles(event.dataTransfer.files);
            }}
            className="block cursor-pointer rounded-lg border border-dashed border-line bg-panel p-4 text-center hover:bg-white"
          >
            {draft.photoUrl ? (
              <img className="mx-auto mb-3 h-48 w-full max-w-sm rounded-md object-cover" src={resolveImageUrl(draft.photoUrl)} alt="Предпросмотр" />
            ) : (
              <div className="mx-auto mb-3 grid h-32 w-full max-w-sm place-items-center rounded-md bg-white text-slate-400">
                <ImagePlus size={30} />
              </div>
            )}
            <span className="inline-flex items-center gap-2 text-sm font-medium text-brand">
              <UploadCloud size={16} /> {uploading ? 'Загрузка изображения...' : 'Загрузить или перетащить изображение'}
            </span>
            <input className="hidden" type="file" accept="image/*" onChange={(event) => handleFiles(event.target.files)} />
          </label>
          {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-md border border-line px-4 py-2">
              Отмена
            </button>
            <button disabled={saving || uploading} className="rounded-md bg-brand px-4 py-2 text-white disabled:opacity-60">
              {saving ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

type SessionOptionDraft = {
  id?: string;
  questionId?: string;
  title: string;
  question: string;
};

type SessionDraft = {
  eventDayId: string;
  title: string;
  question: string;
  type: 'REGULAR' | 'MULTI_GROUP';
  options: SessionOptionDraft[];
};

function SessionsView2({ token, days, sessions, onChanged, setMessage }: { token: string; days: EventDay[]; sessions: Session[]; onChanged: () => Promise<void>; setMessage: (value: string) => void }) {
  const [selectedDayId, setSelectedDayId] = useState('');
  const [modalMode, setModalMode] = useState<'create' | 'view' | 'edit' | null>(null);
  const [confirmingSend, setConfirmingSend] = useState(false);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [draft, setDraft] = useState({
    eventDayId: '',
    title: '',
    question: '',
    type: 'REGULAR' as 'REGULAR' | 'MULTI_GROUP',
    options: makeDefaultSessionOptions(),
  });
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedDayId && days[0]?.id) setSelectedDayId(days[0].id);
  }, [days, selectedDayId]);

  const selectedDay = days.find((day) => day.id === selectedDayId) ?? days[0];
  const filteredSessions = sessions.filter((session) => session.eventDayId === selectedDay?.id);

  function openCreate() {
    setSelectedSession(null);
    setDraft({ eventDayId: selectedDay?.id ?? days[0]?.id ?? '', title: '', question: '', type: 'REGULAR', options: makeDefaultSessionOptions() });
    setError('');
    setModalMode('create');
  }

  function openDetails(session: Session) {
    const question = getPrimaryQuestion(session);
    setSelectedSession(session);
    setDraft({
      eventDayId: session.eventDayId,
      title: session.title,
      question: session.type === 'REGULAR' ? question?.text ?? '' : '',
      type: session.type,
      options: session.type === 'MULTI_GROUP' ? getSessionOptionDrafts(session) : makeDefaultSessionOptions(),
    });
    setError('');
    setModalMode('view');
  }

  async function saveSession(event: FormEvent) {
    event.preventDefault();
    if (!isSessionDraftValid(draft)) {
      setError(draft.type === 'MULTI_GROUP' ? 'Заполните день, название сессии и минимум два варианта с вопросами.' : 'Заполните день, название сессии и вопрос.');
      return;
    }

    try {
      setSaving(true);
      setError('');

      if (modalMode === 'create') {
        await apiRequest<Session>('/sessions/manage', {
          method: 'POST',
          token,
          body: toSessionManageBody(draft),
        });
      }

      if (modalMode === 'edit' && selectedSession) {
        await apiRequest(`/sessions/${selectedSession.id}/manage`, {
          method: 'PATCH',
          token,
          body: toSessionManageBody(draft, selectedSession),
        });
      }

      setModalMode(null);
      setSelectedSession(null);
      await onChanged();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function sendToParticipants() {
    if (!selectedSession) return;
    if (!canBroadcastSession(selectedSession)) {
      setError('У этой сессии нет вопроса для отправки.');
      setConfirmingSend(false);
      return;
    }

    try {
      setSending(true);
      setError('');
      const result = await apiRequest<{ notified: number }>(`/sessions/${selectedSession.id}/broadcast`, { method: 'POST', token });
      setMessage(`Вопрос отправлен участникам: ${result.notified}`);
      setConfirmingSend(false);
      setModalMode(null);
      setSelectedSession(null);
      await onChanged();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <select className="rounded-md border border-line px-3 py-2 text-sm" value={selectedDay?.id ?? ''} onChange={(event) => setSelectedDayId(event.target.value)}>
          {days.map((day) => (
            <option key={day.id} value={day.id}>
              {day.title || `День ${day.dayNumber}`}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button onClick={onChanged} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm">
            <RefreshCw size={16} /> Обновить
          </button>
          <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-md bg-brand px-3 py-2 text-sm font-medium text-white">
            <Plus size={16} /> Создать
          </button>
        </div>
      </div>

      {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      <div className="overflow-hidden rounded-lg border border-line">
        <div className="grid grid-cols-[1fr_150px_150px_150px] bg-panel px-4 py-3 text-sm font-semibold text-slate-600">
          <span>Название</span>
          <span>Тип</span>
          <span>Статус</span>
          <span>Дата создания</span>
        </div>
        {filteredSessions.length === 0 ? <div className="border-t border-line px-4 py-8 text-center text-sm text-slate-500">Для выбранного дня пока нет сессий.</div> : null}
        {filteredSessions.map((session) => {
          const sent = isSessionSent(session);
          return (
            <button
              key={session.id}
              onClick={() => openDetails(session)}
              className={`grid w-full grid-cols-[1fr_150px_150px_150px] items-center border-t border-line px-4 py-3 text-left text-sm hover:bg-panel ${sent ? 'bg-slate-50 text-slate-500' : ''}`}
            >
              <span className={sent ? 'line-through' : 'font-medium'}>{session.title}</span>
              <span>{session.type === 'MULTI_GROUP' ? 'Мульти-сессия' : 'Обычная'}</span>
              <span>
                <span className={`rounded-full px-2 py-1 text-xs font-medium ${sent ? 'bg-slate-200 text-slate-700' : 'bg-amber-50 text-amber-700'}`}>
                  {sent ? 'Отправлена' : 'Не отправлена'}
                </span>
              </span>
              <span>{formatDate(session.createdAt)}</span>
            </button>
          );
        })}
      </div>

      {modalMode ? (
        <SessionModal
          mode={modalMode}
          days={days}
          session={selectedSession}
          draft={draft}
          saving={saving}
          error={error}
          onClose={() => {
            setModalMode(null);
            setSelectedSession(null);
            setError('');
          }}
          onEdit={() => setModalMode('edit')}
          onConfirmSend={() => setConfirmingSend(true)}
          onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))}
          onSave={saveSession}
        />
      ) : null}

      {confirmingSend ? (
        <Modal title="Подтверждение отправки" onClose={() => setConfirmingSend(false)}>
          <div className="space-y-4">
            <div className="rounded-md bg-panel p-4 text-sm leading-6">
              <p className="font-medium">Отправить этот вопрос всем участникам?</p>
              <p className="mt-2 text-slate-600">После отправки отменить действие нельзя.</p>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmingSend(false)} className="rounded-md border border-line px-4 py-2">
                Отмена
              </button>
              <button onClick={sendToParticipants} disabled={sending} className="rounded-md bg-brand px-4 py-2 text-white disabled:opacity-60">
                {sending ? 'Отправка...' : 'Отправить'}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function SessionModal({
  mode,
  days,
  session,
  draft,
  saving,
  error,
  onClose,
  onEdit,
  onConfirmSend,
  onChange,
  onSave,
}: {
  mode: 'create' | 'view' | 'edit';
  days: EventDay[];
  session: Session | null;
  draft: SessionDraft;
  saving: boolean;
  error: string;
  onClose: () => void;
  onEdit: () => void;
  onConfirmSend: () => void;
  onChange: (patch: Partial<SessionDraft>) => void;
  onSave: (event: FormEvent) => Promise<void>;
}) {
  const readonly = mode === 'view';
  const title = mode === 'create' ? 'Создать сессию' : readonly ? 'Детали сессии' : 'Изменить сессию';
  const selectedDayTitle = days.find((day) => day.id === draft.eventDayId)?.title ?? 'День';
  const sent = session ? isSessionSent(session) : false;
  const canSend = session ? canBroadcastSession(session) : false;

  return (
    <Modal title={title} onClose={onClose}>
      {readonly ? (
        <div className="space-y-4">
          <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-3 text-sm">
            <dt className="text-slate-500">День</dt>
            <dd>{selectedDayTitle}</dd>
            <dt className="text-slate-500">Название</dt>
            <dd className="font-medium">{draft.title}</dd>
            <dt className="text-slate-500">Вопрос</dt>
            <dd className="whitespace-pre-wrap">
              {draft.type === 'REGULAR' ? draft.question || 'Вопрос не добавлен' : `${draft.options.length} вариантов`}
            </dd>
            <dt className="text-slate-500">Тип</dt>
            <dd>{draft.type === 'MULTI_GROUP' ? 'Мульти-сессия' : 'Обычная'}</dd>
            <dt className="text-slate-500">Статус</dt>
            <dd>{sent ? 'Отправлена' : 'Не отправлена'}</dd>
          </dl>
          {draft.type === 'MULTI_GROUP' ? (
            <div className="space-y-2 rounded-lg border border-line p-3">
              {draft.options.map((option, index) => (
                <div key={`${option.id ?? 'option'}-${index}`} className="rounded-md bg-panel px-3 py-2 text-sm">
                  <p className="font-medium">{option.title}</p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-600">{option.question}</p>
                </div>
              ))}
            </div>
          ) : null}
          {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <button onClick={onEdit} className="inline-flex items-center gap-2 rounded-md border border-line px-4 py-2">
              <Pencil size={16} /> Изменить
            </button>
            <button onClick={onConfirmSend} disabled={sent || !canSend} className="rounded-md bg-brand px-4 py-2 text-white disabled:opacity-50">
              Отправить всем
            </button>
            <button onClick={onClose} className="rounded-md border border-line px-4 py-2">
              Закрыть
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSave} className="space-y-4">
          <select className="w-full rounded-md border border-line px-3 py-2" value={draft.eventDayId} onChange={(event) => onChange({ eventDayId: event.target.value })}>
            {days.map((day) => (
              <option key={day.id} value={day.id}>
                {day.title || `День ${day.dayNumber}`}
              </option>
            ))}
          </select>
          <input className="w-full rounded-md border border-line px-3 py-2" placeholder="Название сессии" value={draft.title} onChange={(event) => onChange({ title: event.target.value })} />
          {draft.type === 'REGULAR' ? (
            <textarea className="min-h-28 w-full resize-y rounded-md border border-line px-3 py-2" placeholder="Вопрос" value={draft.question} onChange={(event) => onChange({ question: event.target.value })} />
          ) : (
            <div className="space-y-3">
              {draft.options.map((option, index) => (
                <div key={`${option.id ?? 'new'}-${index}`} className="rounded-lg border border-line bg-panel p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-medium">Вариант {index + 1}</p>
                    <button
                      type="button"
                      onClick={() => onChange({ options: draft.options.filter((_, optionIndex) => optionIndex !== index) })}
                      disabled={draft.options.length <= 2}
                      className="rounded-md border border-line px-2 py-1 text-sm disabled:opacity-40"
                    >
                      -
                    </button>
                  </div>
                  <input
                    className="mb-2 w-full rounded-md border border-line px-3 py-2"
                    placeholder="Название кнопки"
                    value={option.title}
                    onChange={(event) => onChange({ options: updateSessionOptionDraft(draft.options, index, { title: event.target.value }) })}
                  />
                  <textarea
                    className="min-h-24 w-full resize-y rounded-md border border-line px-3 py-2"
                    placeholder="Вопрос"
                    value={option.question}
                    onChange={(event) => onChange({ options: updateSessionOptionDraft(draft.options, index, { question: event.target.value }) })}
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() => onChange({ options: [...draft.options, { title: '', question: '' }] })}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-line px-3 py-2 text-sm text-brand hover:bg-panel"
              >
                <Plus size={16} /> Добавить вариант
              </button>
            </div>
          )}
          <select className="w-full rounded-md border border-line px-3 py-2" value={draft.type} onChange={(event) => onChange({ type: event.target.value as 'REGULAR' | 'MULTI_GROUP' })}>
            <option value="REGULAR">Обычная</option>
            <option value="MULTI_GROUP">Мульти-сессия</option>
          </select>
          {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-md border border-line px-4 py-2">
              Отмена
            </button>
            <button disabled={saving} className="inline-flex items-center gap-2 rounded-md bg-brand px-4 py-2 text-white disabled:opacity-60">
              <Save size={16} /> {saving ? 'Сохранение...' : mode === 'create' ? 'Создать' : 'Сохранить'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function getPrimaryQuestion(session: Session) {
  return session.questions.find((question) => question.isActive !== false) ?? session.questions[0];
}

function isSessionSent(session: Session) {
  if (session.type === 'MULTI_GROUP') {
    return session.options.length >= 2 && session.options.every((option) => Boolean(getOptionQuestion(option)?.broadcastedAt));
  }

  return Boolean(getPrimaryQuestion(session)?.broadcastedAt);
}

function formatDate(value?: string) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('ru-RU');
}

function formatDateTime(value?: string | null) {
  if (!value) return '-';
  return new Date(value).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
}

function makeDefaultSessionOptions(): SessionOptionDraft[] {
  return [
    { title: '', question: '' },
    { title: '', question: '' },
  ];
}

function getOptionQuestion(option: SessionOption) {
  return option.questions.find((question) => question.isActive !== false) ?? option.questions[0];
}

function getSessionOptionDrafts(session: Session): SessionOptionDraft[] {
  const options = session.options.map((option) => {
    const question = getOptionQuestion(option);
    return {
      id: option.id,
      questionId: question?.id,
      title: option.title,
      question: question?.text ?? '',
    };
  });

  return options.length >= 2 ? options : makeDefaultSessionOptions();
}

function updateSessionOptionDraft(options: SessionOptionDraft[], index: number, patch: Partial<SessionOptionDraft>) {
  return options.map((option, optionIndex) => (optionIndex === index ? { ...option, ...patch } : option));
}

function isSessionDraftValid(draft: SessionDraft) {
  if (!draft.eventDayId || !draft.title.trim()) return false;

  if (draft.type === 'REGULAR') {
    return Boolean(draft.question.trim());
  }

  return draft.options.length >= 2 && draft.options.every((option) => option.title.trim() && option.question.trim());
}

function toSessionManageBody(draft: SessionDraft, session?: Session) {
  if (draft.type === 'REGULAR') {
    return {
      eventDayId: draft.eventDayId,
      title: draft.title.trim(),
      type: draft.type,
      question: draft.question.trim(),
      questionId: session ? getPrimaryQuestion(session)?.id : undefined,
    };
  }

  return {
    eventDayId: draft.eventDayId,
    title: draft.title.trim(),
    type: draft.type,
    options: draft.options.map((option) => ({
      id: option.id,
      questionId: option.questionId,
      title: option.title.trim(),
      question: option.question.trim(),
    })),
  };
}

function canBroadcastSession(session: Session) {
  if (session.type === 'MULTI_GROUP') {
    return session.options.length >= 2 && session.options.every((option) => Boolean(getOptionQuestion(option)));
  }

  return Boolean(getPrimaryQuestion(session));
}

function SessionsView({ token, days, sessions, onChanged, setMessage }: { token: string; days: EventDay[]; sessions: Session[]; onChanged: () => Promise<void>; setMessage: (value: string) => void }) {
  const [eventDayId, setEventDayId] = useState(days[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'REGULAR' | 'MULTI_GROUP'>('REGULAR');
  const [questionText, setQuestionText] = useState('');

  useEffect(() => setEventDayId(days[0]?.id ?? ''), [days]);

  async function create(event: FormEvent) {
    event.preventDefault();
    await apiRequest('/sessions', { method: 'POST', token, body: { eventDayId, title, type } });
    setTitle('');
    await onChanged();
  }

  async function addQuestion(sessionId: string) {
    await apiRequest('/sessions/questions', { method: 'POST', token, body: { sessionId, text: questionText } });
    setQuestionText('');
    await onChanged();
  }

  async function broadcast(questionId: string) {
    const result = await apiRequest<{ notified: number }>(`/sessions/questions/${questionId}/broadcast`, { method: 'POST', token });
    setMessage(`Вопрос отправлен участникам: ${result.notified}`);
    await onChanged();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={create} className="grid grid-cols-[1fr_1fr_160px] gap-2">
        <select className="rounded-md border border-line px-3 py-2" value={eventDayId} onChange={(event) => setEventDayId(event.target.value)}>
          {days.map((day) => (
            <option key={day.id} value={day.id}>
              {day.title}
            </option>
          ))}
        </select>
        <input className="rounded-md border border-line px-3 py-2" placeholder="Название сессии" value={title} onChange={(event) => setTitle(event.target.value)} />
        <select className="rounded-md border border-line px-3 py-2" value={type} onChange={(event) => setType(event.target.value as 'REGULAR' | 'MULTI_GROUP')}>
          <option value="REGULAR">Обычная</option>
          <option value="MULTI_GROUP">Мульти</option>
        </select>
        <button className="inline-flex items-center justify-center gap-2 rounded-md bg-brand px-3 py-2 text-white">
          <Plus size={16} /> Создать
        </button>
      </form>
      <input className="w-full rounded-md border border-line px-3 py-2" placeholder="Текст вопроса для выбранной сессии" value={questionText} onChange={(event) => setQuestionText(event.target.value)} />
      <div className="space-y-2">
        {sessions.map((session) => (
          <div key={session.id} className="rounded-lg border border-line p-3">
            <div className="flex items-center justify-between">
              <Row title={session.title} meta={`${session.eventDay?.title ?? ''} / ${session.type} / ${session.status}`} />
              <div className="flex gap-2">
                <button onClick={() => addQuestion(session.id)} className="rounded-md border border-line px-3 py-2 text-sm">
                  Добавить вопрос
                </button>
                <button onClick={() => apiRequest(`/sessions/${session.id}/complete`, { method: 'POST', token }).then(onChanged)} className="rounded-md border border-line px-3 py-2 text-sm">
                  Завершить
                </button>
              </div>
            </div>
            {session.questions.map((question) => (
              <div key={question.id} className="mt-2 flex items-center justify-between rounded-md bg-panel px-3 py-2 text-sm">
                <span>{question.text}</span>
                <button onClick={() => broadcast(question.id)} className="rounded-md bg-ink px-3 py-1 text-white">
                  Разослать
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function AnalyticsView({ token }: { token: string; days: EventDay[]; sessions: Session[] }) {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [report, setReport] = useState<AiReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void loadOverview();
  }, [token]);

  async function loadOverview() {
    try {
      setLoading(true);
      setError('');
      const data = await apiRequest<AnalyticsOverview>('/analytics/overview', { token });
      setOverview(data);
      setReport(data.report ?? null);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function generate(regenerate = false) {
    try {
      setGenerating(true);
      setError('');
      const data = await apiRequest<AiReport>(regenerate ? '/analytics/regenerate' : '/analytics/generate', {
        method: 'POST',
        token,
        body: { scope: 'EVENT' },
      });
      setReport(data);
      await loadOverview();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setGenerating(false);
    }
  }

  const raw = getReportRaw(report);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Аналитика</h2>
          <p className="text-sm text-slate-500">AI-анализ ответов участников по всему мероприятию.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => generate(false)} disabled={generating} className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
            {generating && !report ? 'Генерация...' : 'Сгенерировать аналитику'}
          </button>
          <button onClick={() => generate(true)} disabled={generating || !report} className="rounded-md border border-line px-4 py-2 text-sm disabled:opacity-50">
            {generating && report ? 'Обновление...' : 'Обновить аналитику'}
          </button>
        </div>
      </div>

      {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      <div className="grid gap-3 md:grid-cols-4">
        <MetricCard label="Участники" value={loading ? '...' : String(overview?.totalParticipants ?? 0)} />
        <MetricCard label="Ответы" value={loading ? '...' : String(overview?.totalAnswers ?? 0)} />
        <MetricCard label="Сессии" value={loading ? '...' : String(overview?.totalSessions ?? 0)} />
        <MetricCard label="Последний отчёт" value={formatDateTime(overview?.lastGeneratedAt)} />
      </div>

      {!report ? (
        <TableEmpty text="Отчёт ещё не создан. Нажмите «Сгенерировать аналитику», чтобы запустить Gemini-анализ." />
      ) : (
        <div className="space-y-4">
          <AnalyticsSection title="Общая сводка">
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{stringValue(raw.summary) || report.summary || 'Нет данных.'}</p>
          </AnalyticsSection>
          <AnalyticsSection title="Аналитика по дням">
            <StructuredList items={arrayValue(raw.days)} empty="Нет аналитики по дням." />
          </AnalyticsSection>
          <AnalyticsSection title="Аналитика по сессиям">
            <StructuredList items={arrayValue(raw.sessions)} empty="Нет аналитики по сессиям." />
          </AnalyticsSection>
          <AnalyticsSection title="Аналитика по мульти-сессиям">
            <StructuredList items={arrayValue(raw.multiSessions)} empty="Нет аналитики по мульти-сессиям." />
          </AnalyticsSection>
          <AnalyticsSection title="Основные темы">
            <BulletList items={arrayValue(raw.mainThemes).length ? arrayValue(raw.mainThemes) : arrayValue(report.themes)} />
          </AnalyticsSection>
          <AnalyticsSection title="Проблемы / непонятные моменты">
            <BulletList items={arrayValue(raw.problems).length ? arrayValue(raw.problems) : arrayValue(report.problems)} />
          </AnalyticsSection>
          <AnalyticsSection title="Рекомендации организаторам">
            <BulletList items={arrayValue(raw.recommendations).length ? arrayValue(raw.recommendations) : arrayValue(report.recommendations)} />
          </AnalyticsSection>
        </div>
      )}
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function AnalyticsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-white p-4">
      <h3 className="text-base font-semibold">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function StructuredList({ items, empty }: { items: unknown[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-slate-500">{empty}</p>;

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="rounded-md bg-panel p-3 text-sm leading-6 text-slate-700">
          {renderStructuredItem(item)}
        </div>
      ))}
    </div>
  );
}

function BulletList({ items }: { items: unknown[] }) {
  const strings = items.map((item) => renderInlineValue(item)).filter(Boolean);
  if (strings.length === 0) return <p className="text-sm text-slate-500">Нет данных.</p>;

  return (
    <ul className="space-y-2 text-sm leading-6 text-slate-700">
      {strings.map((item, index) => (
        <li key={index} className="rounded-md bg-panel px-3 py-2">
          {item}
        </li>
      ))}
    </ul>
  );
}

function getReportRaw(report: AiReport | null): Record<string, unknown> {
  if (!report?.rawResponse || typeof report.rawResponse !== 'object' || Array.isArray(report.rawResponse)) return {};
  return report.rawResponse as Record<string, unknown>;
}

function arrayValue(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function renderStructuredItem(item: unknown): React.ReactNode {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return renderInlineValue(item);
  const entries = Object.entries(item as Record<string, unknown>).filter(([, value]) => value !== undefined && value !== null && value !== '');

  return (
    <div className="space-y-2">
      {entries.map(([key, value]) => (
        <div key={key}>
          <span className="font-medium text-slate-900">{analyticsLabel(key)}: </span>
          {Array.isArray(value) ? <span>{value.map(renderInlineValue).filter(Boolean).join('; ')}</span> : <span>{renderInlineValue(value)}</span>}
        </div>
      ))}
    </div>
  );
}

function renderInlineValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(renderInlineValue).filter(Boolean).join('; ');
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, entryValue]) => `${analyticsLabel(key)}: ${renderInlineValue(entryValue)}`)
      .join('; ');
  }
  return '';
}

function analyticsLabel(key: string) {
  const labels: Record<string, string> = {
    day: 'День',
    sessionTitle: 'Сессия',
    optionTitle: 'Вариант',
    answersCount: 'Ответов',
    summary: 'Сводка',
    themes: 'Темы',
    insights: 'Инсайты',
    options: 'Варианты',
    overall: 'Итог',
    comparison: 'Сравнение',
    mainThemes: 'Основные темы',
  };
  return labels[key] ?? key;
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/30 px-4 py-6">
      <div className="flex max-h-[calc(100vh-48px)] w-full max-w-xl flex-col rounded-lg border border-line bg-white shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded-md p-2 hover:bg-panel" aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

function TableEmpty({ text }: { text: string }) {
  return <div className="rounded-lg border border-dashed border-line bg-panel px-4 py-8 text-center text-sm text-slate-500">{text}</div>;
}

function Row({ title, meta }: { title: string; meta?: string }) {
  return (
    <div>
      <p className="font-medium">{title}</p>
      {meta ? <p className="text-sm text-slate-500">{meta}</p> : null}
    </div>
  );
}

function toDateTimeLocal(value: string) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Произошла ошибка. Попробуйте еще раз.';
}
