'use client';

import { Badge } from '@/components/reui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  ArrowDown,
  ArrowUp,
  Info,
  ListChecks,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
  MaterialMaster,
  ProductMaster,
  ScenarioDraft,
  ScenarioStepConfig,
  ScenarioWorkstationConfig,
  WORKSTATION_TYPE_LABELS,
  createClientKey,
} from './types';

interface WorkstationConfigPanelProps {
  station: ScenarioWorkstationConfig;
  draft: ScenarioDraft;
  products: ProductMaster[];
  materials: MaterialMaster[];
  onChange: (updater: (prev: ScenarioDraft) => ScenarioDraft) => void;
}

export function WorkstationConfigPanel({
  station,
  draft,
  products,
  materials,
  onChange,
}: WorkstationConfigPanelProps) {
  const [productToAdd, setProductToAdd] = useState<string>('');

  const assignedProductConfigs = draft.workstation_products.filter(
    (wp) => wp.id_workstation === station.id_workstation,
  );
  const assignedProductIds = new Set(assignedProductConfigs.map((wp) => wp.id_produk));
  const unassignedProducts = products.filter((p) => !assignedProductIds.has(p.id));

  const getProductById = (id: number) => products.find((p) => p.id === id);

  const handleAssignProduct = (productId: number) => {
    if (assignedProductIds.has(productId)) return;
    onChange((prev) => ({
      ...prev,
      workstation_products: [
        ...prev.workstation_products,
        {
          id_workstation: station.id_workstation,
          id_produk: productId,
          safety_stock: 1,
          total_waktu_standar_detik: 90,
        },
      ],
    }));
    setProductToAdd('');
  };

  const handleRemoveAssignedProduct = (productId: number) => {
    onChange((prev) => ({
      ...prev,
      workstation_products: prev.workstation_products.filter(
        (wp) =>
          !(
            wp.id_workstation === station.id_workstation &&
            wp.id_produk === productId
          ),
      ),
      steps: prev.steps.filter(
        (s) =>
          !(
            s.id_workstation === station.id_workstation &&
            s.id_produk === productId
          ),
      ),
    }));
  };

  const handleUpdateProductTarget = (
    productId: number,
    field: 'safety_stock' | 'total_waktu_standar_detik',
    rawValue: string,
  ) => {
    const parsed = parseInt(rawValue.replace(/[^\d]/g, '') || '0', 10);
    const val = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
    onChange((prev) => ({
      ...prev,
      workstation_products: prev.workstation_products.map((wp) =>
        wp.id_workstation === station.id_workstation && wp.id_produk === productId
          ? { ...wp, [field]: val }
          : wp,
      ),
    }));
  };

  const getStepsForProduct = (productId: number): ScenarioStepConfig[] =>
    draft.steps
      .filter(
        (s) =>
          s.id_workstation === station.id_workstation && s.id_produk === productId,
      )
      .sort((a, b) => a.urutan_langkah - b.urutan_langkah);

  const replaceStepsForProduct = (
    productId: number,
    nextProductSteps: ScenarioStepConfig[],
  ) => {
    const reindexed = nextProductSteps.map((step, index) => ({
      ...step,
      urutan_langkah: index + 1,
    }));
    onChange((prev) => ({
      ...prev,
      steps: [
        ...prev.steps.filter(
          (s) =>
            !(
              s.id_workstation === station.id_workstation &&
              s.id_produk === productId
            ),
        ),
        ...reindexed,
      ],
    }));
  };

  const handleAddStep = (productId: number) => {
    const current = getStepsForProduct(productId);
    replaceStepsForProduct(productId, [
      ...current,
      {
        clientKey: createClientKey(),
        id_workstation: station.id_workstation,
        id_produk: productId,
        urutan_langkah: current.length + 1,
        deskripsi_tugas: '',
        catatan_tambahan: '',
        gambar_utama_url: '',
        bom: [],
      },
    ]);
  };

  const handleMoveStep = (productId: number, index: number, direction: -1 | 1) => {
    const current = getStepsForProduct(productId);
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= current.length) return;
    const copy = [...current];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    replaceStepsForProduct(productId, copy);
  };

  const handleUpdateStep = (
    productId: number,
    clientKey: string,
    patch: Partial<ScenarioStepConfig>,
  ) => {
    const current = getStepsForProduct(productId);
    replaceStepsForProduct(
      productId,
      current.map((s) => (s.clientKey === clientKey ? { ...s, ...patch } : s)),
    );
  };

  const handleRemoveStep = (productId: number, clientKey: string) => {
    const current = getStepsForProduct(productId);
    replaceStepsForProduct(
      productId,
      current.filter((s) => s.clientKey !== clientKey),
    );
  };

  const handleAddBomItem = (productId: number, stepKey: string) => {
    const current = getStepsForProduct(productId);
    const step = current.find((s) => s.clientKey === stepKey);
    if (!step || materials.length === 0) return;
    const usedIds = new Set(step.bom.map((b) => b.id_bahan));
    const nextMaterial = materials.find((m) => !usedIds.has(m.id)) ?? materials[0];
    handleUpdateStep(productId, stepKey, {
      bom: [
        ...step.bom,
        {
          id_bahan: nextMaterial.id,
          qty_dibutuhkan: 1,
          safety_stock: nextMaterial.kuantitas_pack,
        },
      ],
    });
  };

  const handleUpdateBomItem = (
    productId: number,
    stepKey: string,
    bomIndex: number,
    patch: Partial<{ id_bahan: number; qty_dibutuhkan: number; safety_stock: number }>,
  ) => {
    const current = getStepsForProduct(productId);
    const step = current.find((s) => s.clientKey === stepKey);
    if (!step) return;
    handleUpdateStep(productId, stepKey, {
      bom: step.bom.map((b, idx) => (idx === bomIndex ? { ...b, ...patch } : b)),
    });
  };

  const handleRemoveBomItem = (
    productId: number,
    stepKey: string,
    bomIndex: number,
  ) => {
    const current = getStepsForProduct(productId);
    const step = current.find((s) => s.clientKey === stepKey);
    if (!step) return;
    handleUpdateStep(productId, stepKey, {
      bom: step.bom.filter((_, idx) => idx !== bomIndex),
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-4 py-3">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-sm">
            {station.id_workstation}
          </Badge>
          <span className="font-semibold">{station.nama_ws}</span>
          <Badge variant="secondary">{WORKSTATION_TYPE_LABELS[station.tipe]}</Badge>
          {station.is_pacemaker && <Badge variant="default">Pacemaker</Badge>}
        </div>
        <span className="text-xs text-muted-foreground">
          {assignedProductConfigs.length} produk dikonfigurasi
        </span>
      </div>

      {station.tipe === 'LOGISTICS' && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Workstation bertipe Logistik / Gudang bertugas menyuplai material ke lini produksi dan tidak memerlukan target WIP atau langkah perakitan.
          </AlertDescription>
        </Alert>
      )}

      {/* Assign products to this workstation */}
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Package className="h-4 w-4" aria-hidden="true" />
              Produk &amp; Target WIP di {station.id_workstation}
            </h3>
            <p className="text-xs text-muted-foreground">
              Tentukan produk yang dikerjakan stasiun ini, jumlah stok awal (Safety Stock WIP), dan waktu standar per siklus.
            </p>
          </div>
          {unassignedProducts.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor={`add-prod-${station.id_workstation}`} className="sr-only">
                Pilih produk untuk ditambahkan
              </label>
              <select
                id={`add-prod-${station.id_workstation}`}
                value={productToAdd}
                onChange={(e) => setProductToAdd(e.target.value)}
                className="min-h-10 rounded-md border border-input bg-background px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Pilih produk...</option>
                {unassignedProducts.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.kode_produk} — {p.nama_produk}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10"
                disabled={!productToAdd}
                onClick={() => {
                  const id = parseInt(productToAdd, 10);
                  if (!Number.isNaN(id)) handleAssignProduct(id);
                }}
              >
                <Plus className="mr-1 h-4 w-4" />
                Tambah Produk
              </Button>
            </div>
          )}
        </div>

        {assignedProductConfigs.length === 0 ? (
          <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            Belum ada produk yang ditambahkan ke {station.id_workstation}. Pilih produk di atas untuk mulai mengatur target WIP dan langkah kerja.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {assignedProductConfigs.map((wp) => {
              const prod = getProductById(wp.id_produk);
              const prodSteps = getStepsForProduct(wp.id_produk);
              const ssId = `ss-${station.id_workstation}-${wp.id_produk}`;
              const timeId = `time-${station.id_workstation}-${wp.id_produk}`;

              return (
                <div
                  key={wp.id_produk}
                  className="flex flex-col gap-4 rounded-lg border bg-muted/20 p-4"
                >
                  {/* Product Header & Targets */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="font-mono">
                          {prod?.kode_produk ?? `ID:${wp.id_produk}`}
                        </Badge>
                        <span className="font-semibold">
                          {prod?.nama_produk ?? `Produk #${wp.id_produk}`}
                        </span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleRemoveAssignedProduct(wp.id_produk)}
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" />
                      Hapus Produk
                    </Button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={ssId}>Safety Stock / WIP Awal (unit)</Label>
                      <Input
                        id={ssId}
                        type="text"
                        inputMode="numeric"
                        value={String(wp.safety_stock)}
                        onChange={(e) =>
                          handleUpdateProductTarget(
                            wp.id_produk,
                            'safety_stock',
                            e.target.value,
                          )
                        }
                        className="min-h-11"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={timeId}>Waktu Standar Siklus (detik)</Label>
                      <Input
                        id={timeId}
                        type="text"
                        inputMode="numeric"
                        value={String(wp.total_waktu_standar_detik)}
                        onChange={(e) =>
                          handleUpdateProductTarget(
                            wp.id_produk,
                            'total_waktu_standar_detik',
                            e.target.value,
                          )
                        }
                        className="min-h-11"
                      />
                    </div>
                  </div>

                  {/* Steps & BoM for this product */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                        Langkah Kerja &amp; Kebutuhan Bahan ({prodSteps.length})
                      </h4>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleAddStep(wp.id_produk)}
                      >
                        <Plus className="mr-1 h-3.5 w-3.5" />
                        Tambah Langkah
                      </Button>
                    </div>

                    {prodSteps.length === 0 ? (
                      <p className="rounded-md border border-dashed bg-background/60 p-3 text-xs text-muted-foreground">
                        Belum ada langkah kerja. Klik &ldquo;Tambah Langkah&rdquo; untuk menambahkan instruksi operator.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {prodSteps.map((step, stepIndex) => {
                          const descId = `desc-${step.clientKey}`;
                          const noteId = `note-${step.clientKey}`;
                          const imgId = `img-${step.clientKey}`;

                          return (
                            <div
                              key={step.clientKey}
                              className="flex flex-col gap-3 rounded-md border bg-background p-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <Badge variant="outline" className="font-mono">
                                  Langkah {step.urutan_langkah}
                                </Badge>
                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    disabled={stepIndex === 0}
                                    aria-label={`Pindah langkah ${step.urutan_langkah} ke atas`}
                                    onClick={() =>
                                      handleMoveStep(wp.id_produk, stepIndex, -1)
                                    }
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    disabled={stepIndex === prodSteps.length - 1}
                                    aria-label={`Pindah langkah ${step.urutan_langkah} ke bawah`}
                                    onClick={() =>
                                      handleMoveStep(wp.id_produk, stepIndex, 1)
                                    }
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Hapus langkah ${step.urutan_langkah}`}
                                    onClick={() =>
                                      handleRemoveStep(wp.id_produk, step.clientKey)
                                    }
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                  </Button>
                                </div>
                              </div>

                              <div className="flex flex-col gap-1.5">
                                <Label htmlFor={descId}>
                                  Deskripsi Tugas <span aria-hidden="true">*</span>
                                </Label>
                                <textarea
                                  id={descId}
                                  rows={3}
                                  value={step.deskripsi_tugas}
                                  onChange={(e) =>
                                    handleUpdateStep(wp.id_produk, step.clientKey, {
                                      deskripsi_tugas: e.target.value,
                                    })
                                  }
                                  placeholder="Tuliskan instruksi kerja untuk operator..."
                                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  required
                                />
                              </div>

                              <div className="grid gap-3 sm:grid-cols-2">
                                <div className="flex flex-col gap-1.5">
                                  <Label htmlFor={noteId}>
                                    Catatan Tambahan (Opsional)
                                  </Label>
                                  <Input
                                    id={noteId}
                                    value={step.catatan_tambahan}
                                    onChange={(e) =>
                                      handleUpdateStep(wp.id_produk, step.clientKey, {
                                        catatan_tambahan: e.target.value,
                                      })
                                    }
                                    placeholder="Poin penting kualitas / keselamatan..."
                                    className="min-h-10"
                                  />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                  <Label htmlFor={imgId}>
                                    URL Gambar Instruksi (Opsional)
                                  </Label>
                                  <Input
                                    id={imgId}
                                    value={step.gambar_utama_url}
                                    onChange={(e) =>
                                      handleUpdateStep(wp.id_produk, step.clientKey, {
                                        gambar_utama_url: e.target.value,
                                      })
                                    }
                                    placeholder="/images/s2_ws1.png"
                                    className="min-h-10 font-mono"
                                    autoCorrect="off"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                  />
                                </div>
                              </div>

                              {/* BoM Materials for this step */}
                              <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-medium text-muted-foreground">
                                    Material / Bill of Materials (BoM)
                                  </span>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    disabled={materials.length === 0}
                                    onClick={() =>
                                      handleAddBomItem(wp.id_produk, step.clientKey)
                                    }
                                  >
                                    <Plus className="mr-1 h-3 w-3" />
                                    Tambah Bahan
                                  </Button>
                                </div>

                                {step.bom.length === 0 ? (
                                  <p className="text-xs text-muted-foreground">
                                    Tidak ada material yang dikonsumsi pada langkah ini.
                                  </p>
                                ) : (
                                  <div className="flex flex-col gap-2">
                                    {step.bom.map((bomItem, bomIdx) => {
                                      const matSelectId = `bom-mat-${step.clientKey}-${bomIdx}`;
                                      const qtyId = `bom-qty-${step.clientKey}-${bomIdx}`;
                                      const matSsId = `bom-ss-${step.clientKey}-${bomIdx}`;

                                      return (
                                        <div
                                          key={`${step.clientKey}-bom-${bomIdx}`}
                                          className="grid gap-2 sm:grid-cols-12 sm:items-end"
                                        >
                                          <div className="flex flex-col gap-1 sm:col-span-6">
                                            <Label htmlFor={matSelectId} className="text-xs">
                                              Bahan
                                            </Label>
                                            <select
                                              id={matSelectId}
                                              value={String(bomItem.id_bahan)}
                                              onChange={(e) =>
                                                handleUpdateBomItem(
                                                  wp.id_produk,
                                                  step.clientKey,
                                                  bomIdx,
                                                  {
                                                    id_bahan: parseInt(e.target.value, 10),
                                                  },
                                                )
                                              }
                                              className="min-h-10 w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                              {materials.map((m) => (
                                                <option key={m.id} value={String(m.id)}>
                                                  {m.nama_bahan} ({m.kuantitas_pack}/pack)
                                                </option>
                                              ))}
                                            </select>
                                          </div>
                                          <div className="flex flex-col gap-1 sm:col-span-2">
                                            <Label htmlFor={qtyId} className="text-xs">
                                              Qty / Unit
                                            </Label>
                                            <Input
                                              id={qtyId}
                                              type="text"
                                              inputMode="numeric"
                                              value={String(bomItem.qty_dibutuhkan)}
                                              onChange={(e) => {
                                                const v = parseInt(
                                                  e.target.value.replace(/[^\d]/g, '') || '1',
                                                  10,
                                                );
                                                handleUpdateBomItem(
                                                  wp.id_produk,
                                                  step.clientKey,
                                                  bomIdx,
                                                  { qty_dibutuhkan: Math.max(1, v || 1) },
                                                );
                                              }}
                                              className="min-h-10"
                                            />
                                          </div>
                                          <div className="flex flex-col gap-1 sm:col-span-3">
                                            <Label htmlFor={matSsId} className="text-xs">
                                              Safety Stock
                                            </Label>
                                            <Input
                                              id={matSsId}
                                              type="text"
                                              inputMode="numeric"
                                              value={String(bomItem.safety_stock)}
                                              onChange={(e) => {
                                                const v = parseInt(
                                                  e.target.value.replace(/[^\d]/g, '') || '0',
                                                  10,
                                                );
                                                handleUpdateBomItem(
                                                  wp.id_produk,
                                                  step.clientKey,
                                                  bomIdx,
                                                  { safety_stock: Math.max(0, v || 0) },
                                                );
                                              }}
                                              className="min-h-10"
                                            />
                                          </div>
                                          <div className="flex justify-end sm:col-span-1">
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="icon-sm"
                                              aria-label="Hapus bahan dari langkah"
                                              onClick={() =>
                                                handleRemoveBomItem(
                                                  wp.id_produk,
                                                  step.clientKey,
                                                  bomIdx,
                                                )
                                              }
                                            >
                                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                            </Button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
