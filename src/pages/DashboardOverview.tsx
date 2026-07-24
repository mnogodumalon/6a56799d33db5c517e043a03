import { useDashboardData } from '@/hooks/useDashboardData';
import type { Testergebnisse } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate, lookupKey } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { Skeleton } from '@/components/ui/skeleton';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconClipboardCheck, IconStar,
} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import {
  KanbanWidget,
  KanbanSkeleton,
  type KanbanCard,
  type KanbanColumn,
  type KanbanTone,
} from '@/components/widgets/KanbanWidget';
import {
  ChartWidget,
  type ChartRow,
} from '@/components/widgets/ChartWidget';
import {
  RecordOverlay,
  RecordHeader,
  useRecordOverlayStack,
} from '@/components/widgets/RecordView';
import { TestergebnisseDetails } from '@/components/details/TestergebnisseDetails';
import { TestergebnisseDialog } from '@/components/dialogs/TestergebnisseDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';

const CARD_PREFIX = 'testergebnisse';

const COLUMNS: KanbanColumn[] = (LOOKUP_OPTIONS['testergebnisse']?.['bewertung'] ?? []).map(o => ({
  key: o.key,
  label: o.label,
}));

function toneForBewertung(key: string | undefined): KanbanTone {
  if (key === 'sehr_gut') return 'success';
  if (key === 'gut') return 'primary';
  if (key === 'befriedigend' || key === 'ausreichend') return 'default';
  if (key === 'mangelhaft' || key === 'ungenuegend') return 'destructive';
  return 'default';
}

export default function DashboardOverview() {
  const {
    testergebnisse,
    setTestergebnisse,
    loading, error, fetchAll,
  } = useDashboardData();

  const clock = useClock();
  const overlay = useRecordOverlayStack<{ type: string; id: string }>();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Testergebnisse | null>(null);
  const [createDefaults, setCreateDefaults] = useState<Record<string, unknown>>({});

  // ALL hooks before any early return
  const today = format(clock, 'yyyy-MM-dd');

  const cards = useMemo<KanbanCard[]>(
    () => testergebnisse.map(r => {
      const bwKey = lookupKey(r.fields.bewertung);
      return {
        id: `${CARD_PREFIX}:${r.record_id}`,
        column: bwKey ?? '',
        title: `${r.fields.vorname ?? ''} ${r.fields.nachname ?? ''}`.trim() || 'Ohne Name',
        subtitle: r.fields.thema ?? formatDate(r.fields.testdatum),
        tone: toneForBewertung(bwKey),
      };
    }),
    [testergebnisse],
  );

  const chartRows = useMemo<ChartRow<Testergebnisse>[]>(
    () => testergebnisse
      .filter(r => r.fields.thema)
      .map(r => ({ id: `${CARD_PREFIX}:${r.record_id}`, data: r })),
    [testergebnisse],
  );

  const todayTests = useMemo(
    () => testergebnisse.filter(r => r.fields.testdatum?.slice(0, 10) === today),
    [testergebnisse, today],
  );

  const recentTests = useMemo(
    () => [...testergebnisse]
      .sort((a, b) => (b.fields.testdatum ?? '').localeCompare(a.fields.testdatum ?? ''))
      .slice(0, 8),
    [testergebnisse],
  );

  const sehrGutCount = useMemo(
    () => testergebnisse.filter(r => lookupKey(r.fields.bewertung) === 'sehr_gut').length,
    [testergebnisse],
  );
  const nichtBestanden = useMemo(
    () => testergebnisse.filter(r => {
      const k = lookupKey(r.fields.bewertung);
      return k === 'mangelhaft' || k === 'ungenuegend';
    }),
    [testergebnisse],
  );
  const avgErgebnis = useMemo(() => {
    const withScore = testergebnisse.filter(r => r.fields.ergebnis != null);
    if (!withScore.length) return null;
    return Math.round(withScore.reduce((s, r) => s + (r.fields.ergebnis ?? 0), 0) / withScore.length);
  }, [testergebnisse]);

  const contextLine = useMemo(() => {
    if (!testergebnisse.length) return 'Noch keine Testergebnisse erfasst.';
    if (todayTests.length > 0) {
      const names = todayTests.map(r => r.fields.vorname ?? r.fields.nachname ?? '').filter(Boolean);
      return `Heute getestet: ${namen(names, 3)} — ${testergebnisse.length} Ergebnisse insgesamt.`;
    }
    const latest = recentTests[0];
    if (latest) {
      return `Letzter Test: ${latest.fields.vorname ?? ''} ${latest.fields.nachname ?? ''} am ${formatDate(latest.fields.testdatum)} — ${testergebnisse.length} Ergebnisse gesamt.`;
    }
    return `${testergebnisse.length} Testergebnisse erfasst.`;
  }, [testergebnisse, todayTests, recentTests]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const currentId = overlay.top?.id ?? null;
  const currentRecord = currentId ? testergebnisse.find(r => r.record_id === currentId) : undefined;

  const moveCard = async (cardId: string, newColumn: string) => {
    const rid = cardId.split(':')[1];
    if (!rid) return;
    const prev = testergebnisse.find(r => r.record_id === rid);
    if (!prev) return;
    const prevKey = lookupKey(prev.fields.bewertung);
    setTestergebnisse(list =>
      list.map(r =>
        r.record_id === rid
          ? { ...r, fields: { ...r.fields, bewertung: { key: newColumn, label: newColumn } } }
          : r,
      ),
    );
    undoToast(
      `Bewertung geändert zu ${COLUMNS.find(c => c.key === newColumn)?.label ?? newColumn}`,
      async () => {
        setTestergebnisse(list =>
          list.map(r =>
            r.record_id === rid
              ? { ...r, fields: { ...r.fields, bewertung: prevKey ? { key: prevKey, label: prevKey } : undefined } }
              : r,
          ),
        );
        await LivingAppsService.updateTestergebnisseEntry(rid, { bewertung: prevKey ?? undefined });
      },
    );
    try {
      await LivingAppsService.updateTestergebnisseEntry(rid, { bewertung: newColumn });
    } catch {
      await fetchAll();
    }
  };

  const openCreate = (bewertung?: string) => {
    setEditRecord(null);
    setCreateDefaults(bewertung ? { bewertung } : {});
    setDialogOpen(true);
  };

  const openEdit = (r: Testergebnisse) => {
    setEditRecord(r);
    setCreateDefaults({});
    setDialogOpen(true);
  };

  if (testergebnisse.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
        <IconClipboardCheck size={48} className="text-muted-foreground" />
        <h2 className="text-xl font-semibold text-foreground">Testerfassung bereit</h2>
        <p className="text-muted-foreground max-w-xs">
          Noch keine Ergebnisse vorhanden. Erfasse das erste Testergebnis.
        </p>
        <Button onClick={() => openCreate()}>
          <IconPlus size={16} className="mr-1.5" />Erstes Ergebnis erfassen
        </Button>
        <TestergebnisseDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onSubmit={async fields => {
            await LivingAppsService.createTestergebnisseEntry(fields);
            fetchAll();
          }}
          defaultValues={createDefaults}
          enablePhotoScan={AI_PHOTO_SCAN['Testergebnisse']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Testergebnisse']}
        />
      </div>
    );
  }

  return (
    <>
      {/* Page header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-foreground">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground mt-0.5 truncate">{contextLine}</p>
        </div>
        <Button size="sm" onClick={() => openCreate()} className="shrink-0">
          <IconPlus size={16} className="mr-1" />Neues Ergebnis
        </Button>
      </div>

      <DashboardGrid
        variant="wide"
        kpis={
          <StatStrip>
            <StatStripItem
              title="Heute geprüft"
              value={todayTests.length}
              icon={<IconClipboardCheck size={16} />}
              tone={todayTests.length > 0 ? 'primary' : 'default'}
            />
            <StatStripItem
              title="Sehr gut"
              value={sehrGutCount}
              icon={<IconStar size={16} />}
              tone={sehrGutCount > 0 ? 'success' : 'default'}
            />
            <StatStripItem
              title="Nicht bestanden"
              value={nichtBestanden.length}
              icon={<IconAlertCircle size={16} />}
              tone={nichtBestanden.length > 0 ? 'destructive' : 'default'}
            />
            {avgErgebnis !== null && (
              <StatStripItem
                title="Ø Punkte"
                value={avgErgebnis}
                icon={<IconStar size={16} />}
              />
            )}
          </StatStrip>
        }
        primary={
          <KanbanWidget
            cards={cards}
            columns={COLUMNS}
            defaultCollapsed={['ungenuegend']}
            onCardClick={card => overlay.replace({ type: CARD_PREFIX, id: card.id.split(':')[1] ?? '' })}
            onCardMove={moveCard}
            onAddCard={column => openCreate(column)}
          />
        }
        aside={
          <>
            <WorkList
              title="Letzte Ergebnisse"
              icon={<IconClipboardCheck size={16} />}
              items={recentTests.map(r => ({
                id: r.record_id,
                title: `${r.fields.vorname ?? ''} ${r.fields.nachname ?? ''}`.trim() || 'Ohne Name',
                secondLine: (
                  <>
                    {r.fields.bewertung?.label && (
                      <span
                        className={
                          lookupKey(r.fields.bewertung) === 'sehr_gut' || lookupKey(r.fields.bewertung) === 'gut'
                            ? 'font-medium text-green-600'
                            : lookupKey(r.fields.bewertung) === 'mangelhaft' || lookupKey(r.fields.bewertung) === 'ungenuegend'
                              ? 'font-medium text-destructive'
                              : 'font-medium text-foreground'
                        }
                      >
                        {r.fields.bewertung.label}
                      </span>
                    )}
                    {r.fields.testdatum && (
                      <span className="text-muted-foreground"> · {formatDate(r.fields.testdatum)}</span>
                    )}
                    {r.fields.thema && (
                      <span className="text-muted-foreground"> · {r.fields.thema}</span>
                    )}
                  </>
                ),
                action: {
                  label: 'Bearbeiten',
                  onClick: () => openEdit(r),
                },
              }))}
              onItemClick={id => overlay.replace({ type: CARD_PREFIX, id })}
              empty={{
                text: 'Noch keine Ergebnisse — erfasse das erste Testergebnis.',
                action: { label: 'Jetzt erfassen', onClick: () => openCreate() },
              }}
            />
            <ChartWidget<Testergebnisse>
              title="Ergebnisse nach Thema"
              rows={chartRows}
              dimension={{ kind: 'category', accessor: r => r.data.fields.thema ?? null, label: 'Thema' }}
              footer={<>Stand: {format(clock, 'dd.MM.yyyy')}</>}
            />
          </>
        }
      />

      {/* Record overlay */}
      <RecordOverlay
        open={overlay.open}
        onClose={overlay.close}
        onEdit={currentRecord ? () => {
          overlay.close();
          openEdit(currentRecord);
        } : undefined}
        ariaLabel="Testergebnis"
      >
        {currentRecord && (
          <>
            <RecordHeader
              title={`${currentRecord.fields.vorname ?? ''} ${currentRecord.fields.nachname ?? ''}`.trim() || 'Ohne Name'}
              subtitle={currentRecord.fields.bewertung?.label}
            />
            <TestergebnisseDetails record={currentRecord} />
          </>
        )}
      </RecordOverlay>

      {/* Create / Edit dialog */}
      <TestergebnisseDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={async fields => {
          if (editRecord) {
            await LivingAppsService.updateTestergebnisseEntry(editRecord.record_id, fields);
            undoToast('Testergebnis aktualisiert');
          } else {
            await LivingAppsService.createTestergebnisseEntry(fields);
            undoToast('Testergebnis erfasst');
          }
          fetchAll();
        }}
        defaultValues={editRecord ? editRecord.fields : createDefaults}
        recordId={editRecord?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Testergebnisse']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Testergebnisse']}
      />
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const APPGROUP_ID = '6a56799d33db5c517e043a03';
  const REPAIR_ENDPOINT = '/claude/build/repair';

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Starting repair...');
    setRepairFailed(false);
    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });
    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });
      if (!resp.ok || !resp.body) { setRepairing(false); setRepairFailed(true); return; }
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          if (content.startsWith('[DONE]')) { setRepairDone(true); setRepairing(false); }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) setRepairFailed(true);
        }
      }
    } catch { setRepairing(false); setRepairFailed(true); }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte neu laden.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Repariere...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen.</p>}
    </div>
  );
}
