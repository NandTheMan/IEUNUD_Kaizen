export type WorkstationType = 'ASSEMBLY' | 'INSPECTION' | 'LOGISTICS';

export interface WorkstationMaster {
  id: string;
  nama_ws: string;
  tipe: WorkstationType;
}

export interface ProductMaster {
  id: number;
  kode_produk: string;
  nama_produk: string;
  gambar_url?: string | null;
}

export interface MaterialMaster {
  id: number;
  nama_bahan: string;
  kuantitas_pack: number;
  harga_satuan: number;
  gambar_url?: string | null;
}

export interface ScenarioSummary {
  id: number;
  nama_skenario: string;
  deskripsi: string | null;
  workstation_count: number;
  step_count: number;
  session_count: number;
}

export interface ScenarioWorkstationConfig {
  id_workstation: string;
  nama_ws: string;
  tipe: WorkstationType;
  is_pacemaker: boolean;
}

export interface ScenarioWorkstationProductConfig {
  id_workstation: string;
  id_produk: number;
  safety_stock: number;
  total_waktu_standar_detik: number;
}

export interface ScenarioBomConfig {
  id_bahan: number;
  qty_dibutuhkan: number;
  safety_stock: number;
}

export interface ScenarioStepConfig {
  clientKey: string;
  id_workstation: string;
  id_produk: number;
  urutan_langkah: number;
  deskripsi_tugas: string;
  catatan_tambahan: string;
  gambar_utama_url: string;
  bom: ScenarioBomConfig[];
}

export interface ScenarioDraft {
  id: number | null;
  nama_skenario: string;
  deskripsi: string;
  session_count: number;
  workstations: ScenarioWorkstationConfig[];
  workstation_products: ScenarioWorkstationProductConfig[];
  steps: ScenarioStepConfig[];
}

export interface ScenarioDetailResponse {
  id: number;
  nama_skenario: string;
  deskripsi: string | null;
  session_count: number;
  workstations: ScenarioWorkstationConfig[];
  workstation_products: ScenarioWorkstationProductConfig[];
  steps: Array<{
    id?: number;
    id_workstation: string;
    id_produk: number;
    urutan_langkah: number;
    deskripsi_tugas: string;
    catatan_tambahan: string | null;
    gambar_utama_url: string | null;
    gambar_tambahan_url?: string | null;
    bom: Array<{
      id_bahan: number;
      qty_dibutuhkan: number;
      safety_stock: number | null;
    }>;
  }>;
}

export function sortWorkstationsNaturally<T extends { id_workstation?: string; id?: string }>(
  list: T[],
): T[] {
  return [...list].sort((a, b) => {
    const idA = a.id_workstation ?? a.id ?? '';
    const idB = b.id_workstation ?? b.id ?? '';
    return idA.localeCompare(idB, undefined, { numeric: true });
  });
}

export function createClientKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `step-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function toScenarioDraft(detail: ScenarioDetailResponse): ScenarioDraft {
  return {
    id: detail.id,
    nama_skenario: detail.nama_skenario,
    deskripsi: detail.deskripsi ?? '',
    session_count: detail.session_count ?? 0,
    workstations: sortWorkstationsNaturally(detail.workstations),
    workstation_products: detail.workstation_products.map((wp) => ({
      id_workstation: wp.id_workstation,
      id_produk: wp.id_produk,
      safety_stock: wp.safety_stock ?? 0,
      total_waktu_standar_detik: wp.total_waktu_standar_detik ?? 0,
    })),
    steps: detail.steps.map((s) => ({
      clientKey: createClientKey(),
      id_workstation: s.id_workstation,
      id_produk: s.id_produk,
      urutan_langkah: s.urutan_langkah,
      deskripsi_tugas: s.deskripsi_tugas,
      catatan_tambahan: s.catatan_tambahan ?? '',
      gambar_utama_url: s.gambar_utama_url ?? '',
      bom: (s.bom ?? []).map((b) => ({
        id_bahan: b.id_bahan,
        qty_dibutuhkan: b.qty_dibutuhkan,
        safety_stock: b.safety_stock ?? 0,
      })),
    })),
  };
}

export function createBlankScenarioDraft(
  availableWorkstations: WorkstationMaster[],
): ScenarioDraft {
  const productionStations = sortWorkstationsNaturally(
    availableWorkstations.filter((w) => w.tipe !== 'LOGISTICS'),
  );
  const initialStation = productionStations[0];

  return {
    id: null,
    nama_skenario: '',
    deskripsi: '',
    session_count: 0,
    workstations: initialStation
      ? [
          {
            id_workstation: initialStation.id,
            nama_ws: initialStation.nama_ws,
            tipe: initialStation.tipe,
            is_pacemaker: true,
          },
        ]
      : [],
    workstation_products: [],
    steps: [],
  };
}

export const WORKSTATION_TYPE_LABELS: Record<WorkstationType, string> = {
  ASSEMBLY: 'Perakitan (Assembly)',
  INSPECTION: 'Inspeksi (Quality)',
  LOGISTICS: 'Logistik / Gudang',
};
