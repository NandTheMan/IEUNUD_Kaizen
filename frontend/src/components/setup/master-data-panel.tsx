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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertCircle,
  CheckCircle2,
  Factory,
  Loader2,
  Package,
  Pencil,
  Plus,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  MaterialMaster,
  ProductMaster,
  WORKSTATION_TYPE_LABELS,
  WorkstationMaster,
  WorkstationType,
} from './types';

interface MasterDataPanelProps {
  apiUrl: string;
  workstations: WorkstationMaster[];
  products: ProductMaster[];
  materials: MaterialMaster[];
  onRefresh: () => Promise<void>;
}

const currencyFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function MasterDataPanel({
  apiUrl,
  workstations,
  products,
  materials,
  onRefresh,
}: MasterDataPanelProps) {
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Workstation form state
  const [editingWsId, setEditingWsId] = useState<string | null>(null);
  const [wsId, setWsId] = useState('');
  const [wsName, setWsName] = useState('');
  const [wsType, setWsType] = useState<WorkstationType>('ASSEMBLY');

  // Product form state
  const [editingProdId, setEditingProdId] = useState<number | null>(null);
  const [prodCode, setProdCode] = useState('');
  const [prodName, setProdName] = useState('');

  // Material form state
  const [editingMatId, setEditingMatId] = useState<number | null>(null);
  const [matName, setMatName] = useState('');
  const [matPackQty, setMatPackQty] = useState('1');
  const [matPrice, setMatPrice] = useState('0');

  const clearNotices = () => {
    setError(null);
    setStatusMessage(null);
  };

  const resetWsForm = () => {
    setEditingWsId(null);
    setWsId('');
    setWsName('');
    setWsType('ASSEMBLY');
  };

  const resetProdForm = () => {
    setEditingProdId(null);
    setProdCode('');
    setProdName('');
  };

  const resetMatForm = () => {
    setEditingMatId(null);
    setMatName('');
    setMatPackQty('1');
    setMatPrice('0');
  };

  const runRequest = async (
    key: string,
    url: string,
    options: RequestInit,
    successMsg: string,
  ) => {
    clearNotices();
    setBusyKey(key);
    try {
      const res = await fetch(url, {
        ...options,
        headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data?.message)
          ? data.message.join(', ')
          : data?.message || 'Operasi gagal.';
        throw new Error(msg);
      }
      await onRefresh();
      setStatusMessage(successMsg);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveWorkstation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wsName.trim() || (!editingWsId && !wsId.trim())) {
      setError('ID dan Nama Workstation wajib diisi.');
      return;
    }
    if (editingWsId) {
      const ok = await runRequest(
        'ws-save',
        `${apiUrl}/setup/workstations/${encodeURIComponent(editingWsId)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ nama_ws: wsName.trim(), tipe: wsType }),
        },
        `Workstation ${editingWsId} berhasil diperbarui.`,
      );
      if (ok) resetWsForm();
    } else {
      const cleanId = wsId.trim().toUpperCase();
      const ok = await runRequest(
        'ws-save',
        `${apiUrl}/setup/workstations`,
        {
          method: 'POST',
          body: JSON.stringify({ id: cleanId, nama_ws: wsName.trim(), tipe: wsType }),
        },
        `Workstation ${cleanId} berhasil ditambahkan.`,
      );
      if (ok) resetWsForm();
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodCode.trim() || !prodName.trim()) {
      setError('Kode dan Nama Produk wajib diisi.');
      return;
    }
    const payload = {
      kode_produk: prodCode.trim(),
      nama_produk: prodName.trim(),
    };
    if (editingProdId !== null) {
      const ok = await runRequest(
        'prod-save',
        `${apiUrl}/setup/products/${editingProdId}`,
        { method: 'PUT', body: JSON.stringify(payload) },
        `Produk "${payload.nama_produk}" berhasil diperbarui.`,
      );
      if (ok) resetProdForm();
    } else {
      const ok = await runRequest(
        'prod-save',
        `${apiUrl}/setup/products`,
        { method: 'POST', body: JSON.stringify(payload) },
        `Produk "${payload.nama_produk}" berhasil ditambahkan.`,
      );
      if (ok) resetProdForm();
    }
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    const pack = parseInt(matPackQty, 10);
    const price = parseFloat(matPrice);
    if (!matName.trim() || Number.isNaN(pack) || pack < 1 || Number.isNaN(price) || price < 0) {
      setError('Nama bahan wajib diisi, Qty/Pack minimal 1, dan Harga minimal 0.');
      return;
    }
    const payload = {
      nama_bahan: matName.trim(),
      kuantitas_pack: pack,
      harga_satuan: price,
    };
    if (editingMatId !== null) {
      const ok = await runRequest(
        'mat-save',
        `${apiUrl}/setup/materials/${editingMatId}`,
        { method: 'PUT', body: JSON.stringify(payload) },
        `Bahan "${payload.nama_bahan}" berhasil diperbarui.`,
      );
      if (ok) resetMatForm();
    } else {
      const ok = await runRequest(
        'mat-save',
        `${apiUrl}/setup/materials`,
        { method: 'POST', body: JSON.stringify(payload) },
        `Bahan "${payload.nama_bahan}" berhasil ditambahkan.`,
      );
      if (ok) resetMatForm();
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div role="status" aria-live="polite" className="empty:hidden">
        {statusMessage && (
          <Alert>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <AlertDescription>{statusMessage}</AlertDescription>
          </Alert>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* 1. Master Workstations */}
      <Frame stacked>
        <FrameHeader>
          <FrameTitle className="flex items-center gap-2 text-base">
            <Factory className="h-4 w-4" aria-hidden="true" />
            Master Workstation
          </FrameTitle>
          <FrameDescription>
            Daftar stasiun kerja yang tersedia untuk dipilih ke dalam skenario (misalnya WS1, WS2, WS5, WH).
          </FrameDescription>
        </FrameHeader>
        <FramePanel className="flex flex-col gap-4">
          <form onSubmit={handleSaveWorkstation} className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-4 sm:items-end">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="master-ws-id">
                ID Workstation <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="master-ws-id"
                name="ws_id"
                value={wsId}
                onChange={(e) => setWsId(e.target.value)}
                placeholder="Contoh: WS5"
                disabled={editingWsId !== null}
                className="min-h-11 font-mono uppercase"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="master-ws-name">
                Nama Workstation <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="master-ws-name"
                name="ws_name"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                placeholder="Contoh: Finishing"
                className="min-h-11"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="master-ws-type">Tipe</Label>
              <select
                id="master-ws-type"
                name="ws_type"
                value={wsType}
                onChange={(e) => setWsType(e.target.value as WorkstationType)}
                className="min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {(Object.keys(WORKSTATION_TYPE_LABELS) as WorkstationType[]).map((type) => (
                  <option key={type} value={type}>
                    {WORKSTATION_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" disabled={busyKey === 'ws-save'} className="min-h-11 flex-1">
                {busyKey === 'ws-save' ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 h-4 w-4" />
                )}
                {editingWsId ? 'Simpan' : 'Tambah'}
              </Button>
              {editingWsId && (
                <Button type="button" variant="outline" onClick={resetWsForm} className="min-h-11">
                  <X className="h-4 w-4" />
                  <span className="sr-only">Batal edit</span>
                </Button>
              )}
            </div>
          </form>

          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {workstations.map((ws) => (
              <li
                key={ws.id}
                className="flex items-center justify-between gap-2 rounded-lg border bg-card p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono">
                      {ws.id}
                    </Badge>
                    <span className="truncate font-medium text-sm">{ws.nama_ws}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {WORKSTATION_TYPE_LABELS[ws.tipe] ?? ws.tipe}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit workstation ${ws.id}`}
                    onClick={() => {
                      clearNotices();
                      setEditingWsId(ws.id);
                      setWsId(ws.id);
                      setWsName(ws.nama_ws);
                      setWsType(ws.tipe);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Hapus workstation ${ws.id}`}
                    disabled={busyKey === `ws-del-${ws.id}`}
                    onClick={() =>
                      runRequest(
                        `ws-del-${ws.id}`,
                        `${apiUrl}/setup/workstations/${encodeURIComponent(ws.id)}`,
                        { method: 'DELETE' },
                        `Workstation ${ws.id} berhasil dihapus.`,
                      )
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </FramePanel>
      </Frame>

      {/* 2. Master Products */}
      <Frame stacked>
        <FrameHeader>
          <FrameTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4" aria-hidden="true" />
            Master Produk
          </FrameTitle>
          <FrameDescription>
            Varian produk jadi maupun sub-rakitan generik (kode GENERIC) yang dirakit di lini produksi.
          </FrameDescription>
        </FrameHeader>
        <FramePanel className="flex flex-col gap-4">
          <form onSubmit={handleSaveProduct} className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-3 sm:items-end">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="master-prod-code">
                Kode Produk <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="master-prod-code"
                name="prod_code"
                value={prodCode}
                onChange={(e) => setProdCode(e.target.value)}
                placeholder="Contoh: F/A-004"
                className="min-h-11 font-mono"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="master-prod-name">
                Nama Produk <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="master-prod-name"
                name="prod_name"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Contoh: Mobil SUV"
                className="min-h-11"
                required
              />
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" disabled={busyKey === 'prod-save'} className="min-h-11 flex-1">
                {busyKey === 'prod-save' ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 h-4 w-4" />
                )}
                {editingProdId !== null ? 'Simpan' : 'Tambah'}
              </Button>
              {editingProdId !== null && (
                <Button type="button" variant="outline" onClick={resetProdForm} className="min-h-11">
                  <X className="h-4 w-4" />
                  <span className="sr-only">Batal edit</span>
                </Button>
              )}
            </div>
          </form>

          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((prod) => (
              <li
                key={prod.id}
                className="flex items-center justify-between gap-2 rounded-lg border bg-card p-3"
              >
                <div className="min-w-0">
                  <Badge variant="secondary" className="font-mono">
                    {prod.kode_produk}
                  </Badge>
                  <p className="mt-1 truncate font-medium text-sm">{prod.nama_produk}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit produk ${prod.nama_produk}`}
                    onClick={() => {
                      clearNotices();
                      setEditingProdId(prod.id);
                      setProdCode(prod.kode_produk);
                      setProdName(prod.nama_produk);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Hapus produk ${prod.nama_produk}`}
                    disabled={busyKey === `prod-del-${prod.id}`}
                    onClick={() =>
                      runRequest(
                        `prod-del-${prod.id}`,
                        `${apiUrl}/setup/products/${prod.id}`,
                        { method: 'DELETE' },
                        `Produk "${prod.nama_produk}" berhasil dihapus.`,
                      )
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </FramePanel>
      </Frame>

      {/* 3. Master Materials */}
      <Frame stacked>
        <FrameHeader>
          <FrameTitle className="flex items-center gap-2 text-base">
            <Wrench className="h-4 w-4" aria-hidden="true" />
            Master Bahan (Material)
          </FrameTitle>
          <FrameDescription>
            Komponen material beserta ukuran kemasan (pack) untuk permintaan replenishment gudang.
          </FrameDescription>
        </FrameHeader>
        <FramePanel className="flex flex-col gap-4">
          <form onSubmit={handleSaveMaterial} className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-4 sm:items-end">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="master-mat-name">
                Nama Bahan <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="master-mat-name"
                name="mat_name"
                value={matName}
                onChange={(e) => setMatName(e.target.value)}
                placeholder="Contoh: Spoiler (12345-012)"
                className="min-h-11"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="master-mat-pack">
                Qty / Pack <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="master-mat-pack"
                name="mat_pack"
                type="text"
                inputMode="numeric"
                value={matPackQty}
                onChange={(e) => setMatPackQty(e.target.value.replace(/[^\d]/g, ''))}
                className="min-h-11"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="master-mat-price">Harga Satuan (Rp)</Label>
              <Input
                id="master-mat-price"
                name="mat_price"
                type="text"
                inputMode="numeric"
                value={matPrice}
                onChange={(e) => setMatPrice(e.target.value.replace(/[^\d]/g, ''))}
                className="min-h-11"
              />
            </div>
            <div className="flex items-center gap-2 sm:col-span-4 sm:justify-end">
              {editingMatId !== null && (
                <Button type="button" variant="outline" onClick={resetMatForm} className="min-h-11">
                  Batal Edit
                </Button>
              )}
              <Button type="submit" disabled={busyKey === 'mat-save'} className="min-h-11">
                {busyKey === 'mat-save' ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 h-4 w-4" />
                )}
                {editingMatId !== null ? 'Simpan Bahan' : 'Tambah Bahan'}
              </Button>
            </div>
          </form>

          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {materials.map((mat) => (
              <li
                key={mat.id}
                className="flex items-center justify-between gap-2 rounded-lg border bg-card p-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-sm">{mat.nama_bahan}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {mat.kuantitas_pack} pcs/pack &middot;{' '}
                    {currencyFormatter.format(mat.harga_satuan)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit bahan ${mat.nama_bahan}`}
                    onClick={() => {
                      clearNotices();
                      setEditingMatId(mat.id);
                      setMatName(mat.nama_bahan);
                      setMatPackQty(String(mat.kuantitas_pack));
                      setMatPrice(String(mat.harga_satuan));
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Hapus bahan ${mat.nama_bahan}`}
                    disabled={busyKey === `mat-del-${mat.id}`}
                    onClick={() =>
                      runRequest(
                        `mat-del-${mat.id}`,
                        `${apiUrl}/setup/materials/${mat.id}`,
                        { method: 'DELETE' },
                        `Bahan "${mat.nama_bahan}" berhasil dihapus.`,
                      )
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </FramePanel>
      </Frame>
    </div>
  );
}
