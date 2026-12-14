import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, QrCode, ReceiptText } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Combobox } from '../../components/ui/Combobox';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { groupPurchaseHistory } from '../items/history';
import { QuantityStepper } from '../items/QuantityStepper';
import { stepForUnit, unitFromReceipt } from '../items/quantity';
import { formatQuantity } from '../items/normalize';
import {
  addPurchasedItem,
  findCatalogEntry,
  undoPurchase,
  updateItem,
  upsertCatalogEntry,
} from '../items/item-service';
import { UNITS, type Item, type ItemDraft, type Unit } from '../items/types';
import { useListCatalog, useListItems } from '../items/use-list-items';
import { fetchListCard, subscribeList } from '../lists/list-service';
import type { ListCard, ListRecord } from '../lists/types';
import { formatCurrency } from '../lists/currency';
import { savePlaceAlias } from '../expenses/alias-service';
import { ManualPricingBuilder } from '../expenses/ManualPricingBuilder';
import { PlacePicker } from '../expenses/PlacePicker';
import { useListAliases } from '../expenses/use-list-aliases';
import {
  readNfceRemote,
  saveReportRemote,
  subscribeReports,
  updateReportRemote,
} from '../expenses/expense-service';
import { manualExtraction, manualSessionLines, type ManualLine } from '../expenses/manual';
import { linesTotal } from '../expenses/matching';
import {
  buildReviewLines,
  planPurchaseChanges,
  unmatchedPurchases,
  type ReviewLine,
} from '../expenses/reconcile';
import { buildReportPayload, type ReportPlace } from '../expenses/report-payload';
import { orderSession, sessionHasReport } from '../expenses/session-range';
import { groupReceiptLines } from '../expenses/group-lines';
import type { ExpenseReport, ReceiptExtraction } from '../expenses/types';
import {
  createPlace,
  findPlaceByCnpj,
  savePlaceCnpj,
  subscribePlaces,
  touchPlace,
} from '../places/place-service';
import type { Place } from '../places/types';

export function PricingPage() {
  const { t, i18n } = useTranslation();
  const { user, profile } = useAuth();
  const { listId } = useParams();
  const [searchParams] = useSearchParams();
  const reportId = searchParams.get('report');
  const editingReport = Boolean(reportId);
  const navigate = useNavigate();
  const toast = useToast();

  const [card, setCard] = useState<ListCard | null>(null);
  const [cardLoading, setCardLoading] = useState(true);
  const [list, setList] = useState<ListRecord | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const { items, loading: itemsLoading } = useListItems(listId ?? '');
  const catalog = useListCatalog(listId ?? '');
  const aliases = useListAliases(listId ?? '');
  const [sessionIndex, setSessionIndex] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extraction, setExtraction] = useState<ReceiptExtraction | null>(null);
  const [reviewLines, setReviewLines] = useState<ReviewLine[]>([]);
  const [missingDecisions, setMissingDecisions] = useState<Record<string, boolean>>({});
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [newPlaceName, setNewPlaceName] = useState('');
  const [manualLines, setManualLines] = useState<ManualLine[] | null>(null);
  const [expandedLine, setExpandedLine] = useState<number | null>(null);
  const [reports, setReports] = useState<ExpenseReport[]>([]);
  const [reportsLoaded, setReportsLoaded] = useState(false);
  const [ScannerComponent, setScannerComponent] = useState<
    (typeof import('../items/BarcodeScanner'))['BarcodeScanner'] | null
  >(null);
  const loadedReport = useRef<string | null>(null);
  const nfceEnabled = profile?.nfcePricingEnabled === true;

  const sessions = groupPurchaseHistory(items);
  const availableSessions = sessions.filter(
    (group) => !reports.some((report) => sessionHasReport(report, group)),
  );
  const session = availableSessions[sessionIndex] ?? null;
  const savedReport = reportId ? (reports.find((report) => report.id === reportId) ?? null) : null;
  const savedStart = savedReport?.sessionStart?.toMillis();
  const savedEnd = savedReport?.sessionEnd?.toMillis();
  const reportRange =
    savedStart !== undefined && savedEnd !== undefined ? orderSession(savedStart, savedEnd) : null;
  const reportSession = reportRange
    ? (sessions.find(
        (group) =>
          reportRange.start >= group.startAt.getTime() &&
          reportRange.start <= group.endAt.getTime(),
      ) ?? null)
    : null;
  const activeSession = editingReport ? reportSession : session;
  const isles = list?.isles ?? [];
  const manualEffectiveLines =
    manualLines ?? (activeSession ? manualSessionLines(activeSession.items, reports) : []);
  const reportPlace: ReportPlace | null =
    savedReport?.placeId && savedReport.placeName !== null
      ? {
          id: savedReport.placeId,
          name: savedReport.placeName,
          cnpj: savedReport.placeCnpj,
        }
      : null;
  const selectedPlace =
    places.find((place) => place.id === selectedPlaceId && place.archivedAt === null) ?? null;
  const knownCnpjPlace = extraction?.placeCnpj
    ? findPlaceByCnpj(places, extraction.placeCnpj)
    : null;
  const lockedPlace: ReportPlace | null = editingReport
    ? reportPlace
    : knownCnpjPlace
      ? { id: knownCnpjPlace.id, name: knownCnpjPlace.name, cnpj: knownCnpjPlace.cnpj }
      : null;
  const placeReady = Boolean(
    (editingReport && reportPlace) || selectedPlaceId || newPlaceName.trim().length > 0,
  );

  useEffect(() => {
    if (!user || !listId) return;
    let cancelled = false;
    void fetchListCard(user.uid, listId)
      .then((nextCard) => {
        if (!cancelled) {
          setCard(nextCard);
          setCardLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setCardLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, listId]);

  useEffect(() => {
    if (!listId) return;
    return subscribePlaces(listId, setPlaces);
  }, [listId]);

  useEffect(() => {
    if (!listId) return;
    return subscribeReports(listId, (next) => {
      setReports(next);
      setReportsLoaded(true);
      if (!reportId || loadedReport.current === reportId) return;

      const report = next.find((candidate) => candidate.id === reportId);
      if (!report) return;

      loadedReport.current = reportId;
      const reportLines = groupReceiptLines(report.lines);
      setExtraction({
        currency: report.currency,
        total: report.receiptTotal,
        tax: report.tax,
        tip: report.tip,
        lines: reportLines,
        photosDeleted: report.photosDeleted,
        source: report.source,
        placeCnpj: report.placeCnpj,
        placeName: report.placeName,
      });
      setReviewLines(
        reportLines.map((line) => ({
          ...line,
          product: null,
          sourceName: line.sourceName ?? line.name,
        })),
      );
      setMissingDecisions({});
    });
  }, [listId, reportId]);

  useEffect(() => {
    if (!listId) return;
    return subscribeList(listId, setList);
  }, [listId]);

  useEffect(() => {
    if (expandedLine === null) return;
    document
      .getElementById(`review-line-${expandedLine}`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [expandedLine]);

  if (!user) return null;

  if (cardLoading || itemsLoading || !reportsLoaded) {
    return <div className="py-16 text-center text-sm text-muted">{t('status.loading')}</div>;
  }

  if (!card) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <p className="text-xl font-bold">{t('lists.notFoundTitle')}</p>
        <Link to="/" className="text-sm font-semibold text-accent-strong">
          {t('lists.backHome')}
        </Link>
      </section>
    );
  }

  if (editingReport && !savedReport) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <p className="text-xl font-bold">{t('expenses.reportNotFound')}</p>
        <Link
          to={`/lists/${card.list.id}/expenses`}
          className="text-sm font-semibold text-accent-strong"
        >
          {t('expenses.backToReports')}
        </Link>
      </section>
    );
  }

  const sessionLabel = (start: Date, end: Date): string => {
    const date = new Intl.DateTimeFormat(i18n.language, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(start);
    const time = new Intl.DateTimeFormat(i18n.language, { timeStyle: 'short' });
    return t('expenses.sessionRange', {
      date,
      start: time.format(start),
      end: time.format(end),
    });
  };

  const missingPurchases = activeSession
    ? unmatchedPurchases(activeSession.items, reviewLines)
    : [];

  const lineName = (line: ReviewLine): string =>
    (line.itemId ? items.find((item) => item.id === line.itemId)?.name : null) ?? line.name;

  const applyExtraction = (result: ReceiptExtraction, purchases: Item[]) => {
    const known = result.placeCnpj ? findPlaceByCnpj(places, result.placeCnpj) : null;
    setSelectedPlaceId(known?.id ?? null);
    setNewPlaceName(known ? '' : (result.placeName ?? ''));
    const nextLines = buildReviewLines(result.lines, purchases, aliases, catalog);
    setExtraction(result);
    setReviewLines(nextLines);
    setMissingDecisions({});
    setExpandedLine(null);
  };

  const analyzeNfce = async (url: string) => {
    if (!activeSession || !listId) return;
    setScanning(true);
    try {
      const result = await readNfceRemote(url);
      if (!result.ok) {
        toast.show(
          t(
            result.reason === 'invalid_url'
              ? 'expenses.nfceInvalid'
              : result.reason === 'unreachable'
                ? 'expenses.nfceUnreachable'
                : result.reason === 'unconfigured'
                  ? 'expenses.nfceUnconfigured'
                  : 'expenses.analyzeFailed',
          ),
        );
        return;
      }
      applyExtraction(result.extraction, activeSession.items);
    } catch {
      toast.show(t('expenses.analyzeFailed'));
    } finally {
      setScanning(false);
    }
  };

  const openNfceScanner = async () => {
    const component = (await import('../items/BarcodeScanner')).BarcodeScanner;
    setScannerComponent(() => component);
  };

  const updateLine = (index: number, patch: Partial<ReviewLine>) => {
    setReviewLines((current) =>
      current.map((line, position) => (position === index ? { ...line, ...patch } : line)),
    );
  };

  const toggleLine = (index: number) => {
    setExpandedLine((current) => (current === index ? null : index));
  };

  const changeMatch = (index: number, itemId: string) => {
    const item = activeSession?.items.find((candidate) => candidate.id === itemId);
    const current = reviewLines[index];
    updateLine(index, {
      itemId: item?.id ?? null,
      isleId: item?.isleId ?? null,
      brand: item?.brand ?? item?.product?.brand ?? null,
      matched: Boolean(item),
      name: item?.name ?? current?.name ?? '',
    });
  };

  const setMissing = (itemId: string, bought: boolean) => {
    setMissingDecisions((current) => ({ ...current, [itemId]: bought }));
  };

  const draftFromLine = (line: ReviewLine): ItemDraft => ({
    name: line.name,
    isleId: line.isleId,
    quantity: { value: line.quantity, unit: unitFromReceipt(line.unit, 'unit') },
    brand: line.brand ?? null,
    product: line.product,
  });

  const resolvePlace = async (): Promise<ReportPlace | null> => {
    if (editingReport && reportPlace) return reportPlace;
    if (selectedPlace) {
      let cnpj = selectedPlace.cnpj;
      if (!cnpj && extraction?.placeCnpj) {
        await savePlaceCnpj(selectedPlace.id, extraction.placeCnpj);
        cnpj = extraction.placeCnpj;
      }
      return { id: selectedPlace.id, name: selectedPlace.name, cnpj };
    }
    const name = newPlaceName.trim();
    if (!name || !listId || !user) return null;
    const id = await createPlace(listId, { cnpj: extraction?.placeCnpj ?? null, name }, user.uid);
    return { id, name, cnpj: extraction?.placeCnpj ?? null };
  };

  const save = async () => {
    if (!listId || !extraction) return;
    if (!editingReport && !activeSession) return;
    if (!placeReady) {
      toast.show(t('expenses.placeRequired'));
      return;
    }

    setSaving(true);
    try {
      const place = await resolvePlace();
      if (!place) {
        toast.show(t('expenses.placeRequired'));
        setSaving(false);
        return;
      }

      if (!editingReport && activeSession) {
        const actor = {
          uid: user.uid,
          displayName: profile?.displayName || user.displayName || '',
        };
        const changes = planPurchaseChanges(reviewLines, activeSession.items, missingDecisions);

        for (const change of changes) {
          if (change.kind === 'update') {
            await updateItem(change.itemId, change.draft);
          } else if (change.kind === 'revert') {
            await undoPurchase(change.itemId);
          } else {
            await addPurchasedItem(listId, change.draft, actor, activeSession.startAt);
          }
        }

        for (const line of reviewLines) {
          if (line.lineTotal <= 0) continue;
          const draft = draftFromLine(line);
          const itemId = await upsertCatalogEntry(listId, draft, findCatalogEntry(catalog, draft));
          if (extraction.source !== 'manual') {
            await savePlaceAlias(listId, place.id, { receiptName: line.sourceName, itemId });
          }
        }
      }

      const payload = buildReportPayload({
        listId,
        fallbackCurrency: card.list.currency,
        extraction,
        lines: reviewLines,
        isles,
        place,
        sessionStart: reportRange?.start ?? activeSession?.startAt.getTime() ?? 0,
        sessionEnd: reportRange?.end ?? activeSession?.endAt.getTime() ?? 0,
      });

      if (reportId) {
        await updateReportRemote({ reportId, ...payload });
      } else {
        await saveReportRemote(payload);
      }
      await touchPlace(place.id).catch(() => undefined);
      toast.show(t('expenses.saved'));
      navigate(`/lists/${listId}/expenses`);
    } catch {
      toast.show(t('expenses.saveFailed'));
      setSaving(false);
    }
  };

  const resetReview = () => {
    setExtraction(null);
    setReviewLines([]);
    setMissingDecisions({});
    setSelectedPlaceId(null);
    setNewPlaceName('');
    setExpandedLine(null);
  };

  const startManualReview = () => {
    if (!activeSession || manualEffectiveLines.length === 0) return;
    const result = manualExtraction(manualEffectiveLines, card.list.currency);
    setExtraction(result);
    setReviewLines(buildReviewLines(result.lines, activeSession.items, [], catalog));
    setMissingDecisions({});
    setSelectedPlaceId(null);
    setNewPlaceName('');
    setExpandedLine(null);
  };

  const backToManualItems = () => {
    setExtraction(null);
    setReviewLines([]);
    setMissingDecisions({});
    setExpandedLine(null);
  };

  return (
    <section className="mx-auto w-full max-w-3xl py-8">
      <Link
        to={editingReport ? `/lists/${card.list.id}/expenses` : `/lists/${card.list.id}`}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden />
        {editingReport ? t('expenses.backToReports') : t('expenses.back')}
      </Link>

      <h1 className="mt-3 flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
        <ReceiptText size={22} aria-hidden />
        {editingReport ? t('expenses.editReportTitle') : t('expenses.sessionTitle')}
      </h1>

      {!editingReport && availableSessions.length === 0 ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-10 text-center shadow-sm">
          <ReceiptText size={36} className="mx-auto text-accent" aria-hidden />
          <p className="mt-4 text-lg font-bold">
            {sessions.length === 0 ? t('expenses.noSessions') : t('expenses.allSessionsPriced')}
          </p>
          {sessions.length > 0 ? (
            <>
              <p className="mt-2 text-sm text-muted">{t('expenses.allSessionsPricedBody')}</p>
              <Link
                to={`/lists/${card.list.id}/expenses`}
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-2xl btn-primary px-5 text-sm font-semibold text-on-accent"
              >
                {t('expenses.editPricedSession')}
              </Link>
            </>
          ) : null}
        </div>
      ) : (
        <>
          {!editingReport ? (
            <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
              <span className="text-sm font-semibold">{t('expenses.sessionLabel')}</span>
              <Select
                className="mt-1.5"
                value={String(sessionIndex)}
                ariaLabel={t('expenses.sessionLabel')}
                onChange={(value) => {
                  setSessionIndex(Number(value));
                  resetReview();
                  setManualLines(null);
                }}
                options={availableSessions.map((group, index) => ({
                  value: String(index),
                  label: `${sessionLabel(group.startAt, group.endAt)} · ${t('items.count', {
                    count: group.items.length,
                  })}`,
                }))}
              />
              {nfceEnabled ? (
                <>
                  <h2 className="mt-5 flex items-center gap-2 text-base font-bold">
                    <QrCode size={16} aria-hidden />
                    {t('expenses.nfceTitle')}
                  </h2>
                  <p className="mt-1 text-sm text-muted">{t('expenses.nfceBody')}</p>
                  <div className="mt-5 flex justify-end">
                    <Button type="button" loading={scanning} onClick={() => void openNfceScanner()}>
                      {scanning ? t('expenses.analyzing') : t('expenses.nfceScan')}
                    </Button>
                  </div>
                </>
              ) : null}
            </div>
          ) : null}

          {!editingReport && !nfceEnabled && !extraction ? (
            <ManualPricingBuilder
              catalog={catalog}
              isles={isles}
              currency={card.list.currency}
              lines={manualEffectiveLines}
              onChange={setManualLines}
              onReview={startManualReview}
            />
          ) : null}

          {extraction ? (
            <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight">
                    {extraction.source === 'manual'
                      ? t('expenses.manualReviewTitle')
                      : t('expenses.reviewTitle')}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {extraction.source === 'manual'
                      ? t('expenses.manualReviewBody')
                      : t('expenses.reviewBody')}
                  </p>
                </div>
                {extraction.source === 'manual' && !editingReport ? (
                  <Button type="button" variant="secondary" onClick={backToManualItems}>
                    {t('expenses.manualBack')}
                  </Button>
                ) : null}
              </div>

              <div className="mt-4">
                <PlacePicker
                  places={places}
                  locked={lockedPlace}
                  selectedPlaceId={selectedPlaceId}
                  newName={newPlaceName}
                  allowExistingCnpj={!extraction.placeCnpj}
                  onSelect={(value) => {
                    setSelectedPlaceId(value);
                    if (value) setNewPlaceName('');
                  }}
                  onName={setNewPlaceName}
                />
              </div>

              <div className="mt-4 flex flex-col gap-2">
                {reviewLines.map((line, index) => {
                  if (line.lineTotal < 0) {
                    return (
                      <div
                        key={index}
                        className="flex items-center gap-2 rounded-2xl border border-line bg-surface-2 px-3 py-2"
                      >
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                          {line.sourceName}
                        </span>
                        <span className="shrink-0 text-sm font-semibold text-tomato-strong">
                          {formatCurrency(
                            line.lineTotal,
                            extraction.currency || card.list.currency,
                          )}
                        </span>
                      </div>
                    );
                  }

                  const unit = unitFromReceipt(line.unit, 'unit');
                  const isle = isles.find((candidate) => candidate.id === line.isleId);
                  const expanded = expandedLine === index;
                  return (
                    <div
                      key={index}
                      id={`review-line-${index}`}
                      className="rounded-2xl border border-line"
                      style={{ scrollMarginTop: '0.75rem', scrollMarginBottom: '1rem' }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleLine(index)}
                        aria-expanded={expanded}
                        className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-surface-2"
                      >
                        <span className="shrink-0 text-sm" aria-hidden>
                          {isle?.emoji ?? '🛒'}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                          {lineName(line)}
                        </span>
                        <span className="shrink-0 text-xs text-muted">
                          {formatQuantity(line.quantity, t(`items.units.${unit}`), i18n.language)}
                        </span>
                        <span className="shrink-0 text-sm font-semibold">
                          {formatCurrency(
                            line.lineTotal,
                            extraction.currency || card.list.currency,
                          )}
                        </span>
                        <ChevronDown
                          size={15}
                          aria-hidden
                          className={`shrink-0 text-muted transition-transform ${
                            expanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {expanded ? (
                        <div className="border-t border-line p-3">
                          <label className="block">
                            <span className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                              {t('expenses.receiptName')}
                            </span>
                            <input
                              readOnly
                              aria-label={t('expenses.receiptName')}
                              value={line.sourceName}
                              className="mt-0.5 h-11 w-full rounded-xl bg-surface-2 px-3 text-sm font-semibold text-muted outline-none"
                            />
                          </label>

                          <div className="mt-2">
                            <span className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                              {t('expenses.match')}
                            </span>
                            <Combobox
                              className="mt-0.5"
                              value={line.itemId ?? ''}
                              ariaLabel={t('expenses.match')}
                              placeholder={t('expenses.matchSearch')}
                              emptyLabel={t('expenses.matchNoResults')}
                              clearLabel={t('expenses.clearMatch')}
                              onChange={(value) => changeMatch(index, value)}
                              options={(activeSession?.items ?? []).map((item) => ({
                                value: item.id,
                                label: item.name,
                                description: item.brand ?? item.product?.brand ?? undefined,
                              }))}
                            />
                          </div>

                          {!line.itemId ? (
                            <label className="mt-2 block">
                              <span className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                                {t('expenses.desiredName')}
                              </span>
                              <input
                                aria-label={t('expenses.desiredName')}
                                value={line.name}
                                onChange={(event) =>
                                  updateLine(index, { name: event.target.value })
                                }
                                className="mt-0.5 h-11 w-full rounded-xl bg-surface px-3 text-sm outline-none"
                              />
                            </label>
                          ) : null}

                          <div className="mt-2">
                            <span className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                              {t('expenses.quantity')}
                            </span>
                            <div className="mt-1 flex items-center gap-2">
                              <div className="min-w-0 flex-1">
                                <QuantityStepper
                                  value={line.quantity}
                                  step={stepForUnit(unit)}
                                  onChange={(quantity) =>
                                    updateLine(index, {
                                      quantity,
                                      unitPrice: line.lineTotal / Math.max(quantity, 0.001),
                                    })
                                  }
                                />
                              </div>
                              <Select
                                className="w-28 shrink-0"
                                value={unit}
                                ariaLabel={t('items.unitLabel')}
                                menuAlign="right"
                                onChange={(nextUnit) =>
                                  updateLine(index, { unit: nextUnit as Unit })
                                }
                                options={UNITS.map((candidate) => ({
                                  value: candidate,
                                  label: t(`items.units.${candidate}`),
                                }))}
                              />
                            </div>
                          </div>

                          <label className="mt-2 block">
                            <span className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                              {t('expenses.price')}
                            </span>
                            <input
                              aria-label={t('expenses.price')}
                              type="number"
                              step="0.01"
                              value={line.lineTotal}
                              onChange={(event) => {
                                const lineTotal = Number(event.target.value);
                                updateLine(index, {
                                  lineTotal,
                                  unitPrice: lineTotal / Math.max(line.quantity, 0.001),
                                });
                              }}
                              className="mt-0.5 h-11 w-full rounded-xl bg-surface px-3 text-sm tabular-nums outline-none"
                            />
                          </label>

                          <label className="mt-2 block">
                            <span className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                              {t('expenses.brand')}
                            </span>
                            <input
                              aria-label={t('expenses.brand')}
                              value={line.brand ?? ''}
                              onChange={(event) => updateLine(index, { brand: event.target.value })}
                              className="mt-0.5 h-11 w-full rounded-xl bg-surface px-3 text-sm outline-none"
                            />
                          </label>

                          <div className="mt-2">
                            <span className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                              {t('expenses.isle')}
                            </span>
                            <Select
                              className="mt-0.5"
                              value={line.isleId ?? ''}
                              ariaLabel={t('expenses.isle')}
                              menuPlacement="above"
                              onChange={(value) => updateLine(index, { isleId: value || null })}
                              options={[
                                { value: '', label: t('items.unsorted') },
                                ...isles.map((isle) => ({
                                  value: isle.id,
                                  label: isle.name,
                                  leading: isle.emoji,
                                })),
                              ]}
                            />
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {!editingReport && missingPurchases.length > 0 ? (
                <div className="mt-4 rounded-2xl border border-line p-3">
                  <h3 className="text-sm font-bold">{t('expenses.missingTitle')}</h3>
                  <p className="mt-1 text-xs text-muted">{t('expenses.missingBody')}</p>
                  <div className="mt-2 space-y-2">
                    {missingPurchases.map((item) => {
                      const bought = missingDecisions[item.id] ?? true;
                      return (
                        <div key={item.id} className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                            {item.name}
                          </span>
                          <div
                            role="group"
                            aria-label={item.name}
                            className="flex overflow-hidden rounded-xl border border-line"
                          >
                            <button
                              type="button"
                              aria-pressed={bought}
                              onClick={() => setMissing(item.id, true)}
                              className={`min-h-11 px-3 text-xs font-semibold transition-colors ${
                                bought
                                  ? 'bg-accent text-on-accent'
                                  : 'text-muted hover:bg-surface-2'
                              }`}
                            >
                              {t('expenses.missingYes')}
                            </button>
                            <button
                              type="button"
                              aria-pressed={!bought}
                              onClick={() => setMissing(item.id, false)}
                              className={`min-h-11 px-3 text-xs font-semibold transition-colors ${
                                !bought
                                  ? 'bg-accent text-on-accent'
                                  : 'text-muted hover:bg-surface-2'
                              }`}
                            >
                              {t('expenses.missingNo')}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-4 text-sm">
                <span>
                  {t('expenses.total')}:{' '}
                  <strong>
                    {formatCurrency(extraction.total, extraction.currency || card.list.currency)}
                  </strong>
                </span>
                <span>
                  {t('expenses.lineSum')}:{' '}
                  <strong>
                    {formatCurrency(
                      linesTotal(reviewLines),
                      extraction.currency || card.list.currency,
                    )}
                  </strong>
                </span>
                {extraction.total > 0 &&
                Math.abs(extraction.total - linesTotal(reviewLines)) / extraction.total > 0.02 ? (
                  <span className="font-semibold text-tomato-strong">{t('expenses.mismatch')}</span>
                ) : null}
              </div>

              <div className="mt-5 flex items-center justify-end gap-4">
                {!placeReady ? (
                  <span className="text-xs font-semibold text-tomato-strong">
                    {t('expenses.placeRequired')}
                  </span>
                ) : null}
                <Button
                  type="button"
                  loading={saving}
                  disabled={!placeReady}
                  onClick={() => void save()}
                >
                  {saving ? t('expenses.saving') : t('expenses.save')}
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      {ScannerComponent ? (
        <ScannerComponent
          mode="nfce"
          onDetected={(url) => {
            setScannerComponent(null);
            void analyzeNfce(url);
          }}
          onClose={() => setScannerComponent(null)}
        />
      ) : null}
    </section>
  );
}
