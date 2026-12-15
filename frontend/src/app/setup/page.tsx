'use client';

import { Badge } from '@/components/reui/badge';
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from '@/components/reui/frame';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Database,
  Factory,
  Loader2,
  Plus,
  Save,
  Settings2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MasterDataPanel } from '@/components/setup/master-data-panel';
import {
  MaterialMaster,
  ProductMaster,
  ScenarioDetailResponse,
  ScenarioDraft,
  ScenarioSummary,
  WORKSTATION_TYPE_LABELS,
  WorkstationMaster,
  WorkstationType,
  createBlankScenarioDraft,
  createClientKey,
  sortWorkstationsNaturally,
  toScenarioDraft,
} from '@/components/setup/types';
import { WorkstationConfigPanel } from '@/components/setup/workstation-config-panel';

type ActiveTab = 'scenario' | 'master';

export default function SetupPage() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

  const [activeTab, setActiveTab] = useState<ActiveTab>('scenario');
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeedingDefault, setIsSeedingDefault] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Bootstrap master data
  const [workstations, setWorkstations] = useState<WorkstationMaster[]>([]);
  const [products, setProducts] = useState<ProductMaster[]>([]);
  const [materials, setMaterials] = useState<MaterialMaster[]>([]);
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);

  // Scenario editor state
  const [draft, setDraft] = useState<ScenarioDraft | null>(null);
  const [activeWsId, setActiveWsId] = useState<string>('');
  const [isDirty, setIsDirty] = useState(false);

  // Add workstation controls
  const [selectedAddWsId, setSelectedAddWsId] = useState('');
  const [showNewWsForm, setShowNewWsForm] = useState(false);
  const [newWsId, setNewWsId] = useState('');
  const [newWsName, setNewWsName] = useState('');
  const [newWsType, setNewWsType] = useState<WorkstationType>('ASSEMBLY');
  const [isCreatingWs, setIsCreatingWs] = useState(false);

  // Feedback & validation
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);

  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const scenarioNameInputRef = useRef<HTMLInputElement>(null);

  const loadScenarioDetail = useCallback(
    async (scenarioId: number) => {
      setIsLoadingDetail(true);
      setNetworkError(null);
      setValidationErrors([]);
      try {
        const res = await fetch(`${apiUrl}/scenarios/${scenarioId}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Gagal memuat detail skenario.');
        const detail: ScenarioDetailResponse = await res.json();
        const nextDraft = toScenarioDraft(detail);
        setDraft(nextDraft);
        setActiveWsId(nextDraft.workstations[0]?.id_workstation ?? '');
        setIsDirty(false);
      } catch (err) {
        setNetworkError(
          err instanceof Error ? err.message : 'Gagal memuat detail skenario.',
        );
      } finally {
        setIsLoadingDetail(false);
      }
    },
    [apiUrl],
  );

  const fetchBootstrap = useCallback(
    async (selectScenarioId?: number | null) => {
      try {
        const res = await fetch(`${apiUrl}/setup/bootstrap`, { cache: 'no-store' });
        if (!res.ok) throw new Error('Gagal terhubung ke backend setup.');
        const data = await res.json();
        const nextWs: WorkstationMaster[] = data.workstations ?? [];
        const nextProducts: ProductMaster[] = data.products ?? [];
        const nextMaterials: MaterialMaster[] = data.materials ?? [];
        const nextScenarios: ScenarioSummary[] = data.scenarios ?? [];

        setNetworkError(null);
        setWorkstations(nextWs);
        setProducts(nextProducts);
        setMaterials(nextMaterials);
        setScenarios(nextScenarios);

        if (selectScenarioId !== undefined) {
          if (selectScenarioId !== null) {
            await loadScenarioDetail(selectScenarioId);
          } else {
            const blank = createBlankScenarioDraft(nextWs);
            setDraft(blank);
            setActiveWsId(blank.workstations[0]?.id_workstation ?? '');
            setIsDirty(false);
          }
          return;
        }

        if (nextScenarios.length > 0) {
          const mainDefault =
            nextScenarios.find((s) => s.nama_skenario === 'Main Configuration') ??
            nextScenarios[0];
          await loadScenarioDetail(mainDefault.id);
        } else {
          const blank = createBlankScenarioDraft(nextWs);
          setDraft(blank);
          setActiveWsId(blank.workstations[0]?.id_workstation ?? '');
          setIsDirty(false);
        }
      } catch (err) {
        setNetworkError(
          err instanceof Error ? err.message : 'Gagal memuat data awal setup.',
        );
      } finally {
        setIsLoading(false);
      }
    },
    [apiUrl, loadScenarioDetail],
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!active) return;
      await fetchBootstrap();
    };
    void init();
    return () => {
      active = false;
    };
  }, [fetchBootstrap]);

  const updateDraft = useCallback((updater: (prev: ScenarioDraft) => ScenarioDraft) => {
    setDraft((prev) => (prev ? updater(prev) : prev));
    setIsDirty(true);
    setStatusMessage(null);
    setValidationErrors([]);
  }, []);

  // Workstations not yet in the current scenario
  const availableToAdd = useMemo(() => {
    if (!draft) return [];
    const activeIds = new Set(draft.workstations.map((w) => w.id_workstation));
    return workstations.filter((w) => !activeIds.has(w.id));
  }, [draft, workstations]);

  // Suggest next WS ID (e.g. WS5) when opening inline create
  const suggestNextWsId = useMemo(() => {
    const wsNums = workstations
      .map((w) => /^WS(\d+)$/i.exec(w.id))
      .filter((m): m is RegExpExecArray => Boolean(m))
      .map((m) => parseInt(m[1], 10));
    const maxNum = wsNums.length > 0 ? Math.max(...wsNums) : 0;
    return `WS${maxNum + 1}`;
  }, [workstations]);

  const activeStation = useMemo(
    () => draft?.workstations.find((w) => w.id_workstation === activeWsId) ?? null,
    [draft, activeWsId],
  );

  const handleCreateNewDraft = () => {
    setValidationErrors([]);
    setStatusMessage(null);
    const blank = createBlankScenarioDraft(workstations);
    setDraft(blank);
    setActiveWsId(blank.workstations[0]?.id_workstation ?? '');
    setIsDirty(true);
  };

  const handleDuplicateDraft = () => {
    if (!draft) return;
    setValidationErrors([]);
    setStatusMessage(null);
    setDraft({
      ...draft,
      id: null,
      session_count: 0,
      nama_skenario: draft.nama_skenario
        ? `${draft.nama_skenario} (Salinan)`
        : 'Skenario Baru',
      steps: draft.steps.map((s) => ({ ...s, clientKey: createClientKey() })),
    });
    setIsDirty(true);
  };

  const handleSeedDefault = async () => {
    setIsSeedingDefault(true);
    setNetworkError(null);
    setStatusMessage(null);
    setValidationErrors([]);
    try {
      const res = await fetch(`${apiUrl}/scenarios/seed-default`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Gagal memuat preset default.');
      }
      await fetchBootstrap(data.id);
      setStatusMessage(
        `Preset default "${data.nama_skenario}" berhasil dimuat dan dipilih.`,
      );
      setActiveTab('scenario');
    } catch (err) {
      setNetworkError(
        err instanceof Error ? err.message : 'Gagal memuat preset default.',
      );
    } finally {
      setIsSeedingDefault(false);
    }
  };

  const handleDeleteScenario = async () => {
    if (!draft || draft.id === null) return;
    setIsDeleting(true);
    setNetworkError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`${apiUrl}/scenarios/${draft.id}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Gagal menghapus skenario.');
      }
      await fetchBootstrap();
      setStatusMessage('Skenario berhasil dihapus.');
    } catch (err) {
      setNetworkError(
        err instanceof Error ? err.message : 'Gagal menghapus skenario.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const addWorkstationToDraft = (ws: WorkstationMaster) => {
    updateDraft((prev) => {
      if (prev.workstations.some((w) => w.id_workstation === ws.id)) return prev;
      const hasPacemaker = prev.workstations.some((w) => w.is_pacemaker);
      const nextList = sortWorkstationsNaturally([
        ...prev.workstations,
        {
          id_workstation: ws.id,
          nama_ws: ws.nama_ws,
          tipe: ws.tipe,
          is_pacemaker: !hasPacemaker && ws.tipe !== 'LOGISTICS',
        },
      ]);
      return { ...prev, workstations: nextList };
    });
    setActiveWsId(ws.id);
    setSelectedAddWsId('');
  };

  const handleCreateAndAddWorkstation = async () => {
    const cleanId = newWsId.trim().toUpperCase();
    if (!cleanId || !newWsName.trim()) {
      setNetworkError('ID dan Nama Workstation baru wajib diisi.');
      return;
    }
    setIsCreatingWs(true);
    setNetworkError(null);
    try {
      const res = await fetch(`${apiUrl}/setup/workstations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: cleanId,
          nama_ws: newWsName.trim(),
          tipe: newWsType,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Gagal membuat workstation baru.');
      }
      setWorkstations((prev) => sortWorkstationsNaturally([...prev, data]));
      addWorkstationToDraft(data);
      setNewWsId('');
      setNewWsName('');
      setNewWsType('ASSEMBLY');
      setShowNewWsForm(false);
      setStatusMessage(`Workstation ${data.id} dibuat dan ditambahkan ke skenario.`);
    } catch (err) {
      setNetworkError(
        err instanceof Error ? err.message : 'Gagal membuat workstation baru.',
      );
    } finally {
      setIsCreatingWs(false);
    }
  };

  const handleRemoveWorkstationFromDraft = (wsId: string) => {
    updateDraft((prev) => {
      const remaining = prev.workstations.filter((w) => w.id_workstation !== wsId);
      const hasPacemaker = remaining.some((w) => w.is_pacemaker);
      const nextWorkstations =
        !hasPacemaker && remaining.some((w) => w.tipe !== 'LOGISTICS')
          ? remaining.map((w, idx, arr) =>
              idx === arr.findIndex((item) => item.tipe !== 'LOGISTICS')
                ? { ...w, is_pacemaker: true }
                : w,
            )
          : remaining;

      if (activeWsId === wsId) {
        setActiveWsId(nextWorkstations[0]?.id_workstation ?? '');
      }

      return {
        ...prev,
        workstations: nextWorkstations,
        workstation_products: prev.workstation_products.filter(
          (wp) => wp.id_workstation !== wsId,
        ),
        steps: prev.steps.filter((s) => s.id_workstation !== wsId),
      };
    });
  };

  const handleSetPacemaker = (wsId: string) => {
    updateDraft((prev) => ({
      ...prev,
      workstations: prev.workstations.map((w) => ({
        ...w,
        is_pacemaker: w.id_workstation === wsId,
      })),
    }));
  };

  const validateDraft = (target: ScenarioDraft): string[] => {
    const errors: string[] = [];
    if (!target.nama_skenario.trim()) {
      errors.push('Nama skenario wajib diisi.');
    }
    if (target.workstations.length === 0) {
      errors.push('Minimal harus ada 1 workstation dalam skenario.');
    }
    const hasProductionWs = target.workstations.some((w) => w.tipe !== 'LOGISTICS');
    if (hasProductionWs && !target.workstations.some((w) => w.is_pacemaker)) {
      errors.push('Pilih 1 workstation produksi sebagai Pacemaker untuk perhitungan OEE.');
    }
    for (const step of target.steps) {
      if (!step.deskripsi_tugas.trim()) {
        errors.push(
          `Deskripsi tugas pada ${step.id_workstation} Langkah ${step.urutan_langkah} tidak boleh kosong.`,
        );
      }
    }
    return errors;
  };

  const handleSubmitScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;

    const errors = validateDraft(draft);
    if (errors.length > 0) {
      setValidationErrors(errors);
      setStatusMessage(null);
      if (!draft.nama_skenario.trim()) {
        scenarioNameInputRef.current?.focus();
      } else {
        errorSummaryRef.current?.focus();
      }
      return;
    }

    setIsSaving(true);
    setNetworkError(null);
    setValidationErrors([]);
    setStatusMessage(null);

    const payload = {
      nama_skenario: draft.nama_skenario.trim(),
      deskripsi: draft.deskripsi.trim() || null,
      workstations: draft.workstations.map((w) => ({
        id_workstation: w.id_workstation,
        is_pacemaker: w.is_pacemaker,
      })),
      workstation_products: draft.workstation_products.map((wp) => ({
        id_workstation: wp.id_workstation,
        id_produk: wp.id_produk,
        safety_stock: wp.safety_stock,
        total_waktu_standar_detik: wp.total_waktu_standar_detik,
      })),
      steps: draft.steps.map((s) => ({
        id_workstation: s.id_workstation,
        id_produk: s.id_produk,
        urutan_langkah: s.urutan_langkah,
        deskripsi_tugas: s.deskripsi_tugas.trim(),
        catatan_tambahan: s.catatan_tambahan.trim() || null,
        gambar_utama_url: s.gambar_utama_url.trim() || null,
        bom: s.bom.map((b) => ({
          id_bahan: b.id_bahan,
          qty_dibutuhkan: b.qty_dibutuhkan,
          safety_stock: b.safety_stock,
        })),
      })),
    };

    try {
      const isUpdating = draft.id !== null;
      const res = await fetch(
        isUpdating ? `${apiUrl}/scenarios/${draft.id}` : `${apiUrl}/scenarios`,
        {
          method: isUpdating ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data?.message)
          ? data.message.join(', ')
          : data?.message || 'Gagal menyimpan konfigurasi skenario.';
        throw new Error(msg);
      }

      await fetchBootstrap(data.id);
      setStatusMessage(
        isUpdating
          ? `Konfigurasi "${data.nama_skenario}" berhasil diperbarui.`
          : `Konfigurasi baru "${data.nama_skenario}" berhasil dibuat.`,
      );
    } catch (err) {
      setNetworkError(
        err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Memuat konfigurasi setup...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild>
              <Link href="/">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Beranda
              </Link>
            </Button>
            <div>
              <h1 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">
                Setup Konfigurasi Game
              </h1>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Atur skenario lini produksi, jumlah workstation, langkah kerja, dan master data.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSeedDefault}
              disabled={isSeedingDefault}
              className="min-h-10"
            >
              {isSeedingDefault ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-1.5 h-4 w-4" />
              )}
              Muat Preset Default
            </Button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="mx-auto flex max-w-6xl gap-2 px-4 pb-3">
          <Button
            type="button"
            variant={activeTab === 'scenario' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('scenario')}
            className="min-h-10"
          >
            <Settings2 className="mr-1.5 h-4 w-4" />
            Konfigurasi Skenario
          </Button>
          <Button
            type="button"
            variant={activeTab === 'master' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('master')}
            className="min-h-10"
          >
            <Database className="mr-1.5 h-4 w-4" />
            Master Data ({workstations.length} WS &middot; {products.length} Produk &middot;{' '}
            {materials.length} Bahan)
          </Button>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
        {networkError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{networkError}</AlertDescription>
          </Alert>
        )}

        <div role="status" aria-live="polite" className="empty:hidden">
          {statusMessage && (
            <Alert>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <AlertDescription>{statusMessage}</AlertDescription>
            </Alert>
          )}
        </div>

        {activeTab === 'master' ? (
          <MasterDataPanel
            apiUrl={apiUrl}
            workstations={workstations}
            products={products}
            materials={materials}
            onRefresh={() => fetchBootstrap(draft?.id ?? undefined)}
          />
        ) : (
          <>
            {/* Empty DB / Quick Start Banner */}
            {scenarios.length === 0 && (
              <Frame>
                <FramePanel className="flex flex-wrap items-center justify-between gap-4 bg-card">
                  <div>
                    <h2 className="text-base font-semibold">
                      Belum ada skenario tersimpan di database
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Anda dapat memuat preset bawaan TPS Lab (4 workstation + Gudang) atau langsung mengisi formulir di bawah untuk membuat skenario baru.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={handleSeedDefault}
                    disabled={isSeedingDefault}
                  >
                    {isSeedingDefault ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="mr-1.5 h-4 w-4" />
                    )}
                    Muat Preset Default Sekarang
                  </Button>
                </FramePanel>
              </Frame>
            )}

            {/* Scenario Selector Toolbar */}
            <Frame stacked>
              <FrameHeader className="flex-row flex-wrap items-center justify-between gap-4">
                <div>
                  <FrameTitle className="text-base">Pilih atau Kelola Skenario</FrameTitle>
                  <FrameDescription>
                    Pilih skenario untuk diubah, duplikat untuk membuat variasi baru, atau mulai dari kosong.
                  </FrameDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCreateNewDraft}
                    className="min-h-10"
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Skenario Baru
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDuplicateDraft}
                    disabled={!draft}
                    className="min-h-10"
                  >
                    <Copy className="mr-1.5 h-4 w-4" />
                    Duplikat
                  </Button>

                  {draft && draft.id !== null && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={draft.session_count > 0 || isDeleting}
                          className="min-h-10"
                        >
                          <Trash2 className="mr-1.5 h-4 w-4" />
                          Hapus
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Hapus Skenario?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Skenario &ldquo;{draft.nama_skenario}&rdquo; beserta langkah kerjanya akan dihapus permanen.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Batal</AlertDialogCancel>
                          <AlertDialogAction
                            variant="destructive"
                            onClick={handleDeleteScenario}
                          >
                            Hapus Skenario
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </FrameHeader>
              <FramePanel className="flex flex-wrap items-center gap-4">
                <div className="flex min-w-64 flex-1 flex-col gap-1.5">
                  <Label htmlFor="scenario-picker">Skenario Aktif di Editor</Label>
                  <select
                    id="scenario-picker"
                    value={draft?.id !== null && draft?.id !== undefined ? String(draft.id) : ''}
                    onChange={(e) => {
                      const id = parseInt(e.target.value, 10);
                      if (!Number.isNaN(id)) loadScenarioDetail(id);
                    }}
                    className="min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="" disabled>
                      {draft?.id === null
                        ? `Draft Baru: ${draft.nama_skenario || '(Belum disimpan)'}`
                        : 'Pilih skenario...'}
                    </option>
                    {scenarios.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.nama_skenario} ({s.workstation_count} WS, {s.step_count} langkah)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-5">
                  {draft?.id === null ? (
                    <Badge variant="default">Mode: Skenario Baru</Badge>
                  ) : (
                    <Badge variant="outline">ID #{draft?.id}</Badge>
                  )}
                  {isDirty && <Badge variant="secondary">Belum disimpan</Badge>}
                  {draft && draft.session_count > 0 && (
                    <Badge variant="outline">
                      Dipakai di {draft.session_count} sesi
                    </Badge>
                  )}
                </div>
              </FramePanel>
            </Frame>

            {isLoadingDetail || !draft ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                <span>Memuat detail skenario...</span>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitScenario}
                aria-labelledby="scenario-form-heading"
                className="flex flex-col gap-6"
                noValidate
              >
                <h2 id="scenario-form-heading" className="sr-only">
                  Formulir Konfigurasi Skenario
                </h2>

                {validationErrors.length > 0 && (
                  <div
                    ref={errorSummaryRef}
                    tabIndex={-1}
                    role="alert"
                    className="rounded-lg border border-destructive bg-destructive/10 p-4 text-sm text-destructive outline-none"
                  >
                    <p className="font-semibold">Periksa kembali isian berikut:</p>
                    <ul className="mt-1.5 list-disc pl-5">
                      {validationErrors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Section 1: Basic Info */}
                <Frame stacked>
                  <FrameHeader>
                    <FrameTitle className="text-base">1. Informasi Dasar Skenario</FrameTitle>
                  </FrameHeader>
                  <FramePanel>
                    <fieldset className="flex flex-col gap-4">
                      <legend className="sr-only">Informasi Dasar Skenario</legend>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="scenario-name">
                          Nama Skenario <span aria-hidden="true">*</span>
                        </Label>
                        <Input
                          ref={scenarioNameInputRef}
                          id="scenario-name"
                          name="nama_skenario"
                          value={draft.nama_skenario}
                          onChange={(e) =>
                            updateDraft((prev) => ({
                              ...prev,
                              nama_skenario: e.target.value,
                            }))
                          }
                          placeholder="Contoh: Praktikum TPS 3 Workstation"
                          aria-invalid={
                            validationErrors.length > 0 && !draft.nama_skenario.trim()
                          }
                          className="min-h-11 max-w-xl"
                          required
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="scenario-desc">Deskripsi Singkat</Label>
                        <textarea
                          id="scenario-desc"
                          name="deskripsi"
                          rows={2}
                          value={draft.deskripsi}
                          onChange={(e) =>
                            updateDraft((prev) => ({
                              ...prev,
                              deskripsi: e.target.value,
                            }))
                          }
                          placeholder="Penjelasan singkat skenario yang tampil saat memilih sesi..."
                          className="w-full max-w-2xl rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </div>
                    </fieldset>
                  </FramePanel>
                </Frame>

                {/* Section 2: Flexible Workstation Line */}
                <Frame stacked>
                  <FrameHeader>
                    <FrameTitle className="flex items-center gap-2 text-base">
                      <Factory className="h-4 w-4" aria-hidden="true" />
                      2. Workstation Lini Produksi ({draft.workstations.length} aktif)
                    </FrameTitle>
                    <FrameDescription>
                      Gunakan berapa pun workstation yang Anda butuhkan. Urutan produksi mengikuti kode workstation (WS1, WS2, ...), dan pilih 1 workstation produksi sebagai Pacemaker.
                    </FrameDescription>
                  </FrameHeader>
                  <FramePanel className="flex flex-col gap-4">
                    <fieldset className="flex flex-col gap-3">
                      <legend className="sr-only">Daftar workstation aktif dan pilihan Pacemaker</legend>

                      {draft.workstations.length === 0 ? (
                        <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                          Belum ada workstation dipilih. Tambahkan workstation dari daftar di bawah.
                        </div>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {draft.workstations.map((ws, idx) => {
                            const isLogistics = ws.tipe === 'LOGISTICS';
                            const radioId = `pacemaker-${ws.id_workstation}`;
                            const isSelected = activeWsId === ws.id_workstation;

                            return (
                              <div
                                key={ws.id_workstation}
                                className={cn(
                                  'flex flex-col justify-between gap-3 rounded-lg border bg-card p-3.5 transition-colors',
                                  isSelected && 'border-primary ring-1 ring-primary/40',
                                )}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-mono text-muted-foreground">
                                        #{idx + 1}
                                      </span>
                                      <Badge variant="outline" className="font-mono">
                                        {ws.id_workstation}
                                      </Badge>
                                      <span className="font-semibold text-sm">
                                        {ws.nama_ws}
                                      </span>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                      {WORKSTATION_TYPE_LABELS[ws.tipe] ?? ws.tipe}
                                    </p>
                                  </div>

                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Hapus ${ws.id_workstation} dari skenario`}
                                    onClick={() =>
                                      handleRemoveWorkstationFromDraft(ws.id_workstation)
                                    }
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                  </Button>
                                </div>

                                <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                                  {!isLogistics ? (
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="radio"
                                        id={radioId}
                                        name="pacemaker_ws"
                                        checked={ws.is_pacemaker}
                                        onChange={() =>
                                          handleSetPacemaker(ws.id_workstation)
                                        }
                                        className="h-4 w-4 accent-primary"
                                      />
                                      <Label
                                        htmlFor={radioId}
                                        className="cursor-pointer text-xs font-medium"
                                      >
                                        Pacemaker (OEE)
                                      </Label>
                                    </div>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">
                                      Suplai Material
                                    </span>
                                  )}

                                  <Button
                                    type="button"
                                    variant={isSelected ? 'default' : 'outline'}
                                    size="xs"
                                    onClick={() => setActiveWsId(ws.id_workstation)}
                                  >
                                    {isSelected ? 'Sedang Diatur' : 'Atur Isi'}
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </fieldset>

                    {/* Add existing or create new workstation */}
                    <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3.5">
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
                          <Label htmlFor="add-existing-ws">
                            Tambah Workstation ke Skenario
                          </Label>
                          <select
                            id="add-existing-ws"
                            value={selectedAddWsId}
                            onChange={(e) => setSelectedAddWsId(e.target.value)}
                            disabled={availableToAdd.length === 0}
                            className="min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                          >
                            <option value="">
                              {availableToAdd.length === 0
                                ? 'Semua master workstation sudah ditambahkan'
                                : 'Pilih workstation yang tersedia...'}
                            </option>
                            {availableToAdd.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.id} — {w.nama_ws} ({w.tipe})
                              </option>
                            ))}
                          </select>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={!selectedAddWsId}
                          onClick={() => {
                            const found = workstations.find(
                              (w) => w.id === selectedAddWsId,
                            );
                            if (found) addWorkstationToDraft(found);
                          }}
                          className="min-h-11"
                        >
                          <Plus className="mr-1.5 h-4 w-4" />
                          Tambahkan
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          aria-expanded={showNewWsForm}
                          onClick={() => {
                            setShowNewWsForm((prev) => !prev);
                            if (!newWsId) setNewWsId(suggestNextWsId);
                          }}
                          className="min-h-11"
                        >
                          <Plus className="mr-1.5 h-4 w-4" />
                          Buat Workstation Baru
                        </Button>
                      </div>

                      {showNewWsForm && (
                        <div className="grid gap-3 border-t pt-3 sm:grid-cols-4 sm:items-end">
                          <div className="flex flex-col gap-1.5">
                            <Label htmlFor="quick-ws-id">ID Workstation</Label>
                            <Input
                              id="quick-ws-id"
                              value={newWsId}
                              onChange={(e) => setNewWsId(e.target.value)}
                              placeholder="Contoh: WS5"
                              className="min-h-10 font-mono uppercase"
                            />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <Label htmlFor="quick-ws-name">Nama Workstation</Label>
                            <Input
                              id="quick-ws-name"
                              value={newWsName}
                              onChange={(e) => setNewWsName(e.target.value)}
                              placeholder="Contoh: Finishing / Packing"
                              className="min-h-10"
                            />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <Label htmlFor="quick-ws-type">Tipe</Label>
                            <select
                              id="quick-ws-type"
                              value={newWsType}
                              onChange={(e) =>
                                setNewWsType(e.target.value as WorkstationType)
                              }
                              className="min-h-10 w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {(
                                Object.keys(
                                  WORKSTATION_TYPE_LABELS,
                                ) as WorkstationType[]
                              ).map((t) => (
                                <option key={t} value={t}>
                                  {WORKSTATION_TYPE_LABELS[t]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <Button
                            type="button"
                            disabled={isCreatingWs}
                            onClick={handleCreateAndAddWorkstation}
                            className="min-h-10"
                          >
                            {isCreatingWs && (
                              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                            )}
                            Simpan &amp; Tambahkan
                          </Button>
                        </div>
                      )}
                    </div>
                  </FramePanel>
                </Frame>

                {/* Section 3: Per-Workstation Configuration */}
                <Frame stacked>
                  <FrameHeader>
                    <FrameTitle className="text-base">
                      3. Pengaturan Produk, Langkah Kerja &amp; BoM per Workstation
                    </FrameTitle>
                    <FrameDescription>
                      Pilih salah satu workstation di bawah untuk mengatur produk yang dikerjakan, safety stock, waktu standar, langkah kerja, dan kebutuhan materialnya.
                    </FrameDescription>
                  </FrameHeader>
                  <FramePanel className="flex flex-col gap-4">
                    {draft.workstations.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Tambahkan minimal satu workstation pada Bagian 2 terlebih dahulu.
                      </p>
                    ) : (
                      <>
                        <div
                          className="flex flex-wrap gap-2 border-b pb-3"
                          role="tablist"
                          aria-label="Pilih workstation untuk dikonfigurasi"
                        >
                          {draft.workstations.map((ws) => {
                            const prodCount = draft.workstation_products.filter(
                              (wp) => wp.id_workstation === ws.id_workstation,
                            ).length;
                            const isCurrent = activeWsId === ws.id_workstation;

                            return (
                              <Button
                                key={ws.id_workstation}
                                type="button"
                                role="tab"
                                aria-selected={isCurrent}
                                variant={isCurrent ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setActiveWsId(ws.id_workstation)}
                                className="min-h-10 gap-2"
                              >
                                <span className="font-mono">{ws.id_workstation}</span>
                                <span className="hidden sm:inline">{ws.nama_ws}</span>
                                <Badge variant="secondary" size="sm">
                                  {prodCount}
                                </Badge>
                              </Button>
                            );
                          })}
                        </div>

                        {activeStation && (
                          <WorkstationConfigPanel
                            station={activeStation}
                            draft={draft}
                            products={products}
                            materials={materials}
                            onChange={updateDraft}
                          />
                        )}
                      </>
                    )}
                  </FramePanel>
                </Frame>

                {/* Save Bar */}
                <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-background/95 p-4 shadow-lg backdrop-blur">
                  <div className="text-sm text-muted-foreground">
                    {draft.id === null
                      ? 'Menyimpan konfigurasi sebagai skenario baru.'
                      : `Mengubah skenario "${draft.nama_skenario || `#${draft.id}`}".`}
                  </div>
                  <div className="flex items-center gap-3">
                    {draft.id !== null && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isSaving}
                        onClick={() => loadScenarioDetail(draft.id!)}
                        className="min-h-11"
                      >
                        Batalkan Perubahan
                      </Button>
                    )}
                    <Button
                      type="submit"
                      disabled={isSaving}
                      className="min-h-11 px-6"
                    >
                      {isSaving ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="mr-2 h-4 w-4" />
                      )}
                      {isSaving
                        ? 'Menyimpan...'
                        : draft.id === null
                          ? 'Simpan Skenario Baru'
                          : 'Simpan Konfigurasi'}
                    </Button>
                  </div>
                </div>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
