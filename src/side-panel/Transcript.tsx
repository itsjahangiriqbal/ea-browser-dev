// The transcript: the user's messages, answers as sanitised Markdown, notices. The replies of one run share one
// activity block. Under a user's message, on hover: its time, Copy, Edit and Restart from here. Under an answer,
// always: Copy and its time. Retry after an error. A new turn keeps the question in view; auto-scroll resumes only at
// the bottom, with a jump-to-latest arrow otherwise.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { AttachmentRef, DisplayEntry, ToolRow } from '@src/ui/protocol';
import { runRows } from '@src/ui/protocol';
import { AttachmentChips } from './Composer';
import { t, useLanguage } from '@src/ui/i18n';
import type { MessageKey } from '@src/ui/i18n';
import en from '@src/ui/locales/en.json';
import { Markdown, safeUrl } from './Markdown';
import { EvidenceChip } from './EvidenceChip';
import { AuditView } from './AuditView';
import { ReportView } from '@src/report-ui/ReportView';
import type { ReportPayload } from '@src/report-ui/schema';
import { addMemory } from '@src/store/memory';
import { addReading } from '@src/store/reading';
import { saveShortcut } from '@src/store/shortcuts';
import type { EvidenceSummary } from '@src/evidence/schema';
import type { SourceTab } from '@src/store/sources';
import { canonicalUrl } from '@src/store/sources';
import { plain } from './Cards';

const URL_RE = /(https?:\/\/[^\s<>"')\]]+)/g;

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** A page can put a malformed escape in a URL; that must not crash the whole transcript. */
function safeDecode(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** A URL shown as a container: what it is, and what can be done with it. */
function LinkCard({ url, onAsk }: { url: string; onAsk?: (text: string) => void }) {
  const [copied, setCopied] = useState(false);
  const host = hostOf(url);
  const path = (() => {
    try {
      const u = new URL(url);
      return u.pathname === '/' ? '' : u.pathname;
    } catch {
      return '';
    }
  })();
  return (
    <div
      className="flex flex-col gap-1 rounded-xl border border-nb-border bg-nb-surface px-2.5 py-2"
      data-role="link-card">
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden
          className="flex size-5 shrink-0 items-center justify-center rounded bg-nb-accent/15 text-[10px] font-semibold text-nb-accent">
          {host.charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 truncate text-xs font-medium">{host}</span>
        <span className="min-w-0 truncate text-[11px] text-nb-muted">{safeDecode(path)}</span>
      </div>
      <div className="flex items-center gap-2 text-[11px]">
        <a className="text-nb-link underline" href={url} target="_blank" rel="noreferrer">
          {t('link.open')}
        </a>
        <button
          type="button"
          className="text-nb-muted underline transition-colors hover:text-nb-fg"
          onClick={() => void addReading(url, `${host}${path}`)}>
          {t('reading.save')}
        </button>
        <button
          type="button"
          className="text-nb-muted underline transition-colors hover:text-nb-fg"
          onClick={() => {
            void navigator.clipboard?.writeText(url).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}>
          {copied ? t('msg.copied') : t('link.copy')}
        </button>
        {onAsk ? (
          <button
            type="button"
            className="text-nb-muted underline transition-colors hover:text-nb-fg"
            onClick={() => onAsk(`Tell me about this page: ${url}`)}>
            {t('link.ask')}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Splits a message into URL-dominant cards and the rest; a message that is mostly a link becomes a card. */
function UrlAware({ text, onAsk }: { text: string; onAsk?: (t: string) => void }) {
  const parts = text.split(URL_RE);
  const cards = parts.filter(p => URL_RE.test(p));
  if (!cards.length) return <>{text}</>;
  const rest = parts
    .filter(p => !URL_RE.test(p))
    .join(' ')
    .trim();
  const dominant = rest.length <= 30;
  return (
    <div className={dominant ? 'flex flex-col gap-1.5' : 'whitespace-pre-wrap break-words'}>
      {dominant
        ? cards.map((u, i) => <LinkCard key={i} url={u} onAsk={onAsk} />)
        : parts.map((p, i) =>
            URL_RE.test(p) ? (
              <a key={i} className="break-all text-nb-link underline" href={p} target="_blank" rel="noreferrer">
                {p}
              </a>
            ) : (
              <span key={i}>{p}</span>
            ),
          )}
      {dominant && rest ? <span>{rest}</span> : null}
    </div>
  );
}
import { Activity, phaseOf } from './Activity';
import { messageTime, messageTimeFull } from './message-time';
import { ArrowDownIcon, CheckIcon, CopyIcon, FileIcon, PencilIcon, RestartIcon } from '@src/ui/icons';
import { useGrantedPermissions } from '@src/ui/optional-permissions';

export interface MessageActions {
  /** Pin or unpin a report entry (C3). */
  pin?: (entryId: string) => void;
  /** False while a run works: Edit, Restart and Retry wait for it. */
  idle: boolean;
  edit(entryId: string, text: string): void;
  /** Runs the conversation again from a user's message, as a new branch. */
  restart(entryId: string): void;
  retry(): void;
}

type AssistantEntry = Extract<DisplayEntry, { kind: 'assistant' }>;
type Opened = { messageId: string };
type RunItem = { kind: 'run'; id: string; replies: AssistantEntry[]; opened?: Opened; start: number };
type Item = Exclude<DisplayEntry, AssistantEntry> | RunItem;

/** When the run that wrote a reply began; a reply stored without it, from when its model call began. */
function runStart(e: AssistantEntry): number {
  return e.runStartedAt ? Date.parse(e.runStartedAt) : Date.parse(e.at) - (e.durationMs ?? 0);
}

/**
 * Consecutive replies form one run: one activity block, then the answers. The page the loop read when the run began,
 * attached to the user's message before it, is the run's first step. A run's time starts when it began, or at the
 * message or reply above it when that came later (a message sent while it worked, a file saved between replies).
 * `floor` is the time of the last message or reply, where the next run's time starts at the latest.
 */
function group(entries: DisplayEntry[]): { items: Item[]; floor: number } {
  const items: Item[] = [];
  let opened: Opened | undefined;
  let floor = 0;
  for (const e of entries) {
    const last = items.at(-1);
    if (e.kind === 'assistant') {
      if (last?.kind === 'run') last.replies.push(e);
      else {
        items.push({
          kind: 'run',
          id: e.id,
          replies: [e],
          start: Math.max(floor, runStart(e)),
          ...(opened ? { opened } : {}),
        });
        opened = undefined;
      }
    } else {
      if (e.kind === 'user') opened = e.opened ? { messageId: e.id } : undefined;
      items.push(e);
    }
    if (e.kind === 'assistant' || e.kind === 'user') floor = Math.max(floor, Date.parse(e.at) || 0);
  }
  return { items, floor };
}

export function Transcript({
  entries,
  streaming,
  live,
  footer,
  actions,
  conversationId,
  showEvidence = true,
  showReport = true,
  showAudit = true,
  showMemory = true,
  sources = [],
}: {
  entries: DisplayEntry[];
  streaming: { id: string; text: string } | null;
  /** Set while the run works: when it began, and whether it waits for the user's answer. */
  live?: { startedAt?: string; waiting: boolean };
  footer?: ReactNode;
  actions?: MessageActions;
  conversationId?: string;
  /** View switches from Settings. Defaults keep direct renders (tests, previews) unchanged. */
  showEvidence?: boolean;
  showReport?: boolean;
  showAudit?: boolean;
  showMemory?: boolean;
  /** Tabs the user chose as sources; only those actually read are labelled under the answer. */
  sources?: SourceTab[];
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const lastUser = [...entries].reverse().find(e => e.kind === 'user')?.id;

  // A new question scrolls to the bottom, so it is in view while the answer streams.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastUser]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && atBottom) el.scrollTop = el.scrollHeight;
  });

  const now = useMinute();
  // A report may cite evidence ids; map them to the summaries already carried by the run's tool rows.
  const evidenceById: Record<string, EvidenceSummary> = {};
  for (const entry of entries) {
    if (entry.kind !== 'assistant') continue;
    for (const row of runRows(entry.tools)) if (row.evidence) evidenceById[row.evidence.id] = row.evidence;
  }
  const { items, floor } = group(entries);
  const lastItem = items.at(-1);
  const pending = streaming && !entries.some(e => e.id === streaming.id) ? streaming : null;
  // The working run's block is the last one; before its first reply, its status line stands alone.
  const working = !!live || !!pending;
  const liveRun = working && lastItem?.kind === 'run' ? lastItem : undefined;
  // Every block after the last user message belongs to the working run, also one a saved file split off: none of them
  // shows its answer's line until the run stops.
  const settledBefore = working ? items.findLastIndex(i => i.kind === 'user') + 1 : items.length;
  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scroller}
        className="h-full overflow-y-auto p-4"
        onScroll={e => {
          const el = e.currentTarget;
          setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
        }}>
        <ol className="flex flex-col gap-6" aria-label={t('panel.transcript')} data-role="transcript">
          {items.map((item, i) => (
            <li key={item.id}>
              <ItemView
                item={item}
                now={now}
                streaming={streaming}
                live={item === liveRun ? { waiting: !!live?.waiting } : undefined}
                settled={i < settledBefore}
                actions={actions}
                retry={item === lastItem && item.kind === 'notice' && item.tone === 'error'}
                conversationId={conversationId}
                showEvidence={showEvidence}
                showReport={showReport}
                showAudit={showAudit}
                showMemory={showMemory}
                sources={sources}
                evidence={evidenceById}
              />
            </li>
          ))}
          {working && !liveRun ? (
            <li className="text-sm">
              <Activity
                rows={[]}
                phase={live?.waiting ? 'waiting' : 'thinking'}
                start={Math.max(floor, live?.startedAt ? Date.parse(live.startedAt) : 0) || Date.now()}
              />
            </li>
          ) : null}
          {pending?.text ? (
            <li>
              <div className="nb-answer">
                <Markdown text={pending.text} />
              </div>
            </li>
          ) : null}
        </ol>
        {footer}
      </div>
      {!atBottom ? (
        <button
          type="button"
          aria-label={t('panel.jumpToLatest')}
          title={t('panel.jumpToLatest')}
          className="absolute bottom-3 left-1/2 flex size-8 -translate-x-1/2 items-center justify-center rounded-full border border-nb-border bg-nb-bg text-nb-muted shadow-pop transition-colors hover:bg-nb-surface hover:text-nb-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent"
          onClick={() => {
            const el = scroller.current;
            if (el) el.scrollTop = el.scrollHeight;
          }}>
          <ArrowDownIcon size={16} />
        </button>
      ) : null}
    </div>
  );
}

const action =
  'rounded-md px-1.5 py-0.5 text-[11px] text-nb-muted transition-colors hover:bg-nb-surface hover:text-nb-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent';
const iconAction =
  'flex size-6 items-center justify-center rounded-md text-nb-muted transition-colors hover:bg-nb-surface hover:text-nb-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent';

/** The current time, every 30 seconds, for the times under the messages. */
function useMinute(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** A message's time: short under it, in full as the tooltip. */
function Time({ at, now }: { at: string; now: number }) {
  const language = useLanguage();
  const ms = Date.parse(at);
  if (!ms) return null;
  return (
    <time dateTime={at} title={messageTimeFull(ms, language)} className="px-1 text-xs text-nb-muted">
      {messageTime(ms, now, language)}
    </time>
  );
}

/** Copy as an icon, with a check for a moment once copied. */
function CopyButton({ text }: { text: string }) {
  // When it last copied, so a second copy shows the check for its own 1.5 s.
  const [copiedAt, setCopiedAt] = useState(0);
  const copied = copiedAt > 0;
  useEffect(() => {
    if (!copiedAt) return;
    const timer = setTimeout(() => setCopiedAt(0), 1500);
    return () => clearTimeout(timer);
  }, [copiedAt]);
  const label = copied ? t('msg.copied') : t('msg.copy');
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={iconAction}
      onClick={() =>
        void navigator.clipboard
          ?.writeText(text)
          .then(() => setCopiedAt(Date.now()))
          .catch(() => undefined)
      }>
      {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
    </button>
  );
}

/** A labelled one-click copy, with the same short "Copied" feedback as the icon button. */
function CopyTextButton({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      className="ml-2 text-xs text-nb-muted underline transition-colors hover:text-nb-fg"
      onClick={() =>
        void navigator.clipboard
          ?.writeText(value)
          .then(() => setCopied(true))
          .catch(() => undefined)
      }>
      {copied ? t('msg.copied') : label}
    </button>
  );
}

function ItemView({
  item,
  now,
  streaming,
  live,
  settled,
  actions,
  retry,
  conversationId,
  showEvidence,
  showReport,
  showAudit,
  showMemory,
  sources,
  evidence,
}: {
  item: Item;
  now: number;
  streaming: { id: string; text: string } | null;
  live?: { waiting: boolean };
  /** The run this block belongs to has stopped. */
  settled: boolean;
  actions?: MessageActions;
  retry: boolean;
  conversationId?: string;
  showEvidence: boolean;
  showReport: boolean;
  showAudit: boolean;
  showMemory: boolean;
  sources: SourceTab[];
  evidence: Record<string, EvidenceSummary>;
}) {
  if (item.kind === 'user')
    return (
      <UserMessage
        id={item.id}
        text={item.text}
        attachments={item.attachments}
        quotes={item.quotes}
        at={item.at}
        now={now}
        actions={actions}
      />
    );
  if (item.kind === 'notice') {
    const tone =
      item.tone === 'error'
        ? 'text-red-700 dark:text-red-300'
        : item.tone === 'warn'
          ? 'text-amber-700 dark:text-amber-300'
          : 'text-nb-muted';
    return (
      <p className={`text-xs ${tone}`}>
        {noticeText(item.text)}
        {retry && actions?.idle ? (
          <button type="button" className={`${action} ml-2 underline`} onClick={() => actions.retry()}>
            {t('msg.retry')}
          </button>
        ) : null}
      </p>
    );
  }
  if (item.kind === 'download') return <SavedFile name={item.name} downloadId={item.downloadId} bytes={item.bytes} />;
  if (item.kind === 'report')
    return (
      <div className="text-sm">
        {showReport ? <ReportView payload={item.data as ReportPayload} evidence={evidence} /> : null}
        {actions?.pin ? (
          <button
            type="button"
            className="mt-1 rounded-md text-xs text-nb-muted underline transition-colors hover:text-nb-fg"
            onClick={() => actions.pin?.(item.id)}>
            {t('pins.pin')}
          </button>
        ) : null}
      </div>
    );
  if (item.kind === 'plan')
    return (
      <div className="rounded-xl border border-nb-accent/40 bg-nb-surface px-3 py-2" data-role="plan-approved">
        <p className="text-xs font-semibold text-nb-muted">{t('plan.approvedTitle')}</p>
        <ol className="mt-1 flex flex-col gap-0.5 text-sm">
          {item.steps.map(st => (
            <li key={st.n}>
              {st.n}. {st.text}
            </li>
          ))}
        </ol>
      </div>
    );
  return (
    <RunView
      item={item}
      now={now}
      streaming={streaming}
      live={live}
      settled={settled}
      conversationId={conversationId}
      showEvidence={showEvidence}
      showAudit={showAudit}
      showMemory={showMemory}
      sources={sources}
    />
  );
}

/**
 * A notice is stored in English, as the worker wrote it; one that has a `notice.*` string in the catalogue is shown in
 * the panel's language.
 */
function noticeText(text: string): string {
  const key = NOTICE_KEYS.find(k => en[k] === text);
  return key ? t(key) : text;
}

const NOTICE_KEYS = (Object.keys(en) as MessageKey[]).filter(k => k.startsWith('notice.'));

/**
 * A file the agent saved: its name, Open and Show in folder. The two buttons need Chrome's downloads permissions; while
 * either is not allowed they are not shown, and they never ask for it.
 */
function SavedFile({ name, downloadId, bytes }: { name: string; downloadId: number; bytes: number }) {
  const granted = useGrantedPermissions();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-nb-border bg-nb-bg px-2.5 py-1.5 text-xs shadow-sm">
      <FileIcon size={14} className="text-nb-link" />
      <span>{t('download.saved', { name })}</span>
      <span className="text-nb-muted">{bytes.toLocaleString()} B</span>
      {granted?.['downloads.open'] && granted.downloads ? (
        <>
          <button type="button" className={action} onClick={() => void chrome.downloads.open(downloadId)}>
            {t('download.open')}
          </button>
          <button type="button" className={action} onClick={() => chrome.downloads.show(downloadId)}>
            {t('download.show')}
          </button>
        </>
      ) : null}
    </div>
  );
}

function UserMessage({
  id,
  text,
  attachments,
  quotes,
  at,
  now,
  actions,
}: {
  id: string;
  text: string;
  attachments?: AttachmentRef[];
  quotes?: Array<{ text: string; url: string; title: string }>;
  at: string;
  now: number;
  actions?: MessageActions;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(text);
  if (editing) {
    return (
      <form
        className="ml-8 flex flex-col gap-1"
        onSubmit={e => {
          e.preventDefault();
          setEditing(false);
          if (value.trim() && value !== text) actions?.edit(id, value);
        }}>
        <textarea
          aria-label={t('msg.edit')}
          value={value}
          onChange={e => setValue(e.target.value)}
          rows={3}
          className="rounded-2xl border border-nb-border bg-nb-bg px-3.5 py-2 text-[15px] focus:border-nb-accent focus:outline-none focus:ring-2 focus:ring-nb-accent/25"
        />
        <div className="flex justify-end gap-1">
          <button type="button" className={action} onClick={() => setEditing(false)}>
            {t('common.cancel')}
          </button>
          <button type="submit" className={`${action} font-medium`}>
            {t('composer.send')}
          </button>
        </div>
      </form>
    );
  }
  return (
    <div className="group relative ml-8 flex flex-col items-end">
      <div
        className="flex max-w-full flex-col gap-1 whitespace-pre-wrap break-words rounded-2xl bg-nb-surface px-3.5 py-2 text-[15px] leading-normal"
        data-role="user">
        {(quotes ?? []).map((q, i) => (
          <blockquote key={i} className="border-l-2 border-nb-sky pl-2 text-xs">
            <span className="line-clamp-3 italic">“{q.text}”</span>
            <span className="block truncate text-nb-muted">{q.title || q.url}</span>
          </blockquote>
        ))}
        <UrlAware text={text} onAsk={t => window.dispatchEvent(new CustomEvent('nb-send', { detail: t }))} />
        <AttachmentChips files={(attachments ?? []).map(ref => ({ ref }))} />
      </div>
      {/* Over the gap below the message, shown on hover or while a button in it has focus; the buttons stay in place
          for the keyboard. */}
      <div className="absolute right-0 top-full z-10 flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <Time at={at} now={now} />
        <CopyButton text={text} />
        {actions?.idle ? (
          <>
            <button
              type="button"
              aria-label={t('msg.edit')}
              title={t('msg.edit')}
              className={iconAction}
              onClick={() => {
                setValue(text);
                setEditing(true);
              }}>
              <PencilIcon size={14} />
            </button>
            <button
              type="button"
              aria-label={t('msg.restart')}
              title={t('msg.restart')}
              className={iconAction}
              onClick={() => actions.restart(id)}>
              <RestartIcon size={14} />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

/** A reply's text with [ev:ID] citations as chips and [plan:N] step markers as plan tags; unknown citations degrade. */
function ReplyText({ text, tools, showEvidence }: { text: string; tools: ToolRow[]; showEvidence: boolean }) {
  const parts = text.split(/(\[ev:[A-Za-z0-9-]+\]|\[plan:\d+\]|\[plan:deviation\])/g);
  if (parts.length === 1) return <Markdown text={text} />;
  return (
    <>
      {parts.map((part, i) => {
        const ev = /^\[ev:([A-Za-z0-9-]+)\]$/.exec(part);
        if (ev)
          return showEvidence ? (
            <EvidenceChip key={i} evidence={tools.find(t => t.evidence?.id === ev[1])?.evidence} />
          ) : null;
        const step = /^\[plan:(\d+)\]$/.exec(part);
        if (step)
          return (
            <span
              key={i}
              className="inline-flex items-center rounded-full border border-nb-border bg-nb-surface px-1.5 py-px align-middle text-[10px] text-nb-muted"
              title={t('plan.step', { n: Number(step[1]) })}>
              {t('plan.marker', { n: Number(step[1]) })}
            </span>
          );
        if (part === '[plan:deviation]')
          return (
            <span
              key={i}
              className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-1.5 py-px align-middle text-[10px] text-amber-700 dark:text-amber-400">
              {t('plan.deviation')}
            </span>
          );
        if (URL_RE.test(part)) return <UrlAware key={i} text={part} />;
        return <Markdown key={i} text={part} />;
      })}
    </>
  );
}

function RunView({
  item,
  now,
  streaming,
  live,
  settled,
  conversationId,
  showEvidence,
  showAudit,
  showMemory,
  sources,
}: {
  item: RunItem;
  now: number;
  streaming: { id: string; text: string } | null;
  live?: { waiting: boolean };
  settled: boolean;
  conversationId?: string;
  showEvidence: boolean;
  showAudit: boolean;
  showMemory: boolean;
  sources: SourceTab[];
}) {
  const { replies, opened, start } = item;
  const rows: ToolRow[] = runRows(
    replies.flatMap(r => r.tools),
    opened,
  );
  const last = replies.at(-1)!;
  const answer = replies
    .map(r => r.text)
    .filter(Boolean)
    .join('\n\n');
  const usedSources = sources.filter(source =>
    rows.some(row => row.evidence?.url && canonicalUrl(row.evidence.url) === canonicalUrl(source.url)),
  );
  return (
    <div className="flex flex-col gap-2 text-sm" data-role="assistant">
      <Activity
        rows={rows}
        phase={live ? phaseOf(rows, live.waiting) : undefined}
        start={start}
        end={Date.parse(last.at)}
      />
      {replies.map(r =>
        streaming?.id === r.id ? (
          streaming.text ? (
            <div key={r.id} className="nb-answer">
              <ReplyText text={streaming.text} tools={r.tools} showEvidence={showEvidence} />
            </div>
          ) : null
        ) : r.text ? (
          <div key={r.id} className="nb-answer">
            <ReplyText text={r.text} tools={r.tools} showEvidence={showEvidence} />
          </div>
        ) : null,
      )}
      {showEvidence && usedSources.length ? (
        <div className="flex flex-wrap items-center gap-1" data-role="sources">
          <span className="text-xs text-nb-muted">{t('sources.used')}</span>
          <CopyTextButton
            label={t('sources.copyAll')}
            value={usedSources
              .map(source => `[Source ${sources.indexOf(source) + 1}: ${source.title}] ${source.url}`)
              .join('\n')}
          />
          {usedSources.map(source =>
            !safeUrl(source.url) ? null : (
              <a
                key={source.id}
                href={safeUrl(source.url)}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-nb-border bg-nb-surface px-1.5 py-px text-[11px] text-nb-link">
                [Source {sources.indexOf(source) + 1}: {plain(source.title)}]
              </a>
            ),
          )}
        </div>
      ) : null}
      {/* Model, tokens and cost stay in the conversation's record and are not shown for now. */}
      {settled && streaming?.id !== last.id ? (
        <div className="-ml-1 flex items-center gap-0.5">
          {answer ? <CopyButton text={answer} /> : null}
          {answer ? (
            <CopyTextButton
              label={t('panel.copyMarkdown')}
              value={[
                answer,
                ...usedSources.map(source => `[Source ${sources.indexOf(source) + 1}: ${source.title}] ${source.url}`),
              ].join('\n\n')}
            />
          ) : null}
          {answer && showMemory ? (
            <button
              type="button"
              className="ml-2 text-xs text-nb-muted underline transition-colors hover:text-nb-fg"
              onClick={() =>
                void addMemory({
                  text: answer.replace(/\[ev:[A-Za-z0-9-]+\]/g, '').trim(),
                  source: 'saved',
                  url: rows.find(r => r.evidence?.url)?.evidence?.url,
                })
              }>
              {t('panel.remember')}
            </button>
          ) : null}
          {answer ? (
            <button
              type="button"
              className="ml-2 text-xs text-nb-muted underline transition-colors hover:text-nb-fg"
              onClick={() =>
                void saveShortcut({
                  name: `step-${Date.now().toString(36)}`,
                  description: answer.replace(/\s+/g, ' ').slice(0, 120),
                  text: answer.slice(0, 300),
                })
              }>
              {t('panel.saveStep')}
            </button>
          ) : null}
          <Time at={last.at} now={now} />
        </div>
      ) : null}
      {settled && conversationId && showAudit ? <AuditView conversationId={conversationId} /> : null}
    </div>
  );
}
