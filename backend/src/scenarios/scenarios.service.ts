import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertScenarioDto } from './dto/upsert-scenario.dto';

const DEFAULT_MATERIALS = [
  { nama_bahan: 'Chassis (12345-001)', kuantitas_pack: 2, harga_satuan: 150000 },
  { nama_bahan: 'Axle (12345-002)', kuantitas_pack: 10, harga_satuan: 25000 },
  { nama_bahan: 'Axle Holder (12345-003)', kuantitas_pack: 8, harga_satuan: 10000 },
  { nama_bahan: 'Short Bolt (12345-004)', kuantitas_pack: 20, harga_satuan: 500 },
  { nama_bahan: 'Wheel (12345-005)', kuantitas_pack: 8, harga_satuan: 15000 },
  { nama_bahan: 'Nut Wheel (12345-006)', kuantitas_pack: 8, harga_satuan: 1000 },
  { nama_bahan: 'Front Cabin (12345-007)', kuantitas_pack: 1, harga_satuan: 50000 },
  { nama_bahan: 'PU Cabin (12345-008)', kuantitas_pack: 2, harga_satuan: 40000 },
  { nama_bahan: 'Rear Cabin (12345-009)', kuantitas_pack: 2, harga_satuan: 45000 },
  { nama_bahan: 'Center Cabin (12345-010)', kuantitas_pack: 2, harga_satuan: 45000 },
  { nama_bahan: 'Long Bolt (12345-011)', kuantitas_pack: 4, harga_satuan: 1000 },
];

const DEFAULT_PRODUCTS = [
  { id: 99, kode_produk: 'GENERIC', nama_produk: 'Generic Rolling Chassis' },
  { id: 1, kode_produk: 'F/A-001', nama_produk: 'Mobil Pick Up' },
  { id: 2, kode_produk: 'F/A-003', nama_produk: 'Mobil D-CAB' },
  { id: 3, kode_produk: 'A-002', nama_produk: 'Mobil MPV' },
];

const DEFAULT_WORKSTATIONS = [
  { id: 'WS1', nama_ws: 'Assy Axle', tipe: 'ASSEMBLY' },
  { id: 'WS2', nama_ws: 'Assy Wheel', tipe: 'ASSEMBLY' },
  { id: 'WS3', nama_ws: 'Final Assy', tipe: 'ASSEMBLY' },
  { id: 'WS4', nama_ws: 'Quality Inspection', tipe: 'INSPECTION' },
  { id: 'WH', nama_ws: 'Gudang (Warehouse)', tipe: 'LOGISTICS' },
];

@Injectable()
export class ScenariosService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    const scenarios = await this.prisma.skenarioGame.findMany({
      orderBy: { id: 'asc' },
      include: {
        _count: {
          select: {
            workstations: true,
            langkah_kerja: true,
            sesi: true,
          },
        },
      },
    });

    return scenarios.map((s) => ({
      id: s.id,
      nama_skenario: s.nama_skenario,
      deskripsi: s.deskripsi,
      workstation_count: s._count.workstations,
      step_count: s._count.langkah_kerja,
      session_count: s._count.sesi,
    }));
  }

  async findOne(id: number) {
    const scenario = await this.prisma.skenarioGame.findUnique({
      where: { id },
      include: {
        workstations: {
          include: { workstation: true },
        },
        target_safety_stock: true,
        langkah_kerja: {
          include: { bom: true },
          orderBy: [
            { id_workstation: 'asc' },
            { id_produk: 'asc' },
            { urutan_langkah: 'asc' },
          ],
        },
        _count: {
          select: { sesi: true },
        },
      },
    });

    if (!scenario) {
      throw new NotFoundException(`Skenario dengan ID ${id} tidak ditemukan.`);
    }

    const sortedWorkstations = [...scenario.workstations].sort((a, b) =>
      a.id_workstation.localeCompare(b.id_workstation, undefined, { numeric: true }),
    );

    return {
      id: scenario.id,
      nama_skenario: scenario.nama_skenario,
      deskripsi: scenario.deskripsi,
      session_count: scenario._count.sesi,
      workstations: sortedWorkstations.map((sw) => ({
        id_workstation: sw.id_workstation,
        nama_ws: sw.workstation.nama_ws,
        tipe: sw.workstation.tipe,
        is_pacemaker: sw.is_pacemaker,
      })),
      workstation_products: scenario.target_safety_stock.map((wp) => ({
        id_workstation: wp.id_workstation,
        id_produk: wp.id_produk,
        safety_stock: wp.safety_stock,
        total_waktu_standar_detik: wp.total_waktu_standar_detik ?? 0,
      })),
      steps: scenario.langkah_kerja.map((step) => ({
        id: step.id,
        id_workstation: step.id_workstation,
        id_produk: step.id_produk,
        urutan_langkah: step.urutan_langkah,
        deskripsi_tugas: step.deskripsi_tugas,
        catatan_tambahan: step.catatan_tambahan,
        gambar_utama_url: step.gambar_utama_url,
        gambar_tambahan_url: step.gambar_tambahan_url,
        bom: step.bom.map((b) => ({
          id_bahan: b.id_bahan,
          qty_dibutuhkan: b.qty_dibutuhkan,
          safety_stock: b.safety_stock ?? 0,
        })),
      })),
    };
  }

  private validateScenarioPayload(dto: UpsertScenarioDto) {
    const pacemakerCount = dto.workstations.filter((w) => w.is_pacemaker).length;
    if (pacemakerCount > 1) {
      throw new BadRequestException('Hanya boleh ada 1 workstation sebagai Pacemaker.');
    }

    const wsIds = new Set(dto.workstations.map((w) => w.id_workstation));
    if (wsIds.size !== dto.workstations.length) {
      throw new BadRequestException('Terdapat duplikasi workstation dalam skenario.');
    }

    for (const wp of dto.workstation_products) {
      if (!wsIds.has(wp.id_workstation)) {
        throw new BadRequestException(
          `Workstation ${wp.id_workstation} pada konfigurasi produk belum terdaftar di skenario.`,
        );
      }
    }

    for (const step of dto.steps) {
      if (!wsIds.has(step.id_workstation)) {
        throw new BadRequestException(
          `Workstation ${step.id_workstation} pada langkah kerja belum terdaftar di skenario.`,
        );
      }
    }
  }

  private async writeScenarioRelations(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    scenarioId: number,
    dto: UpsertScenarioDto,
  ) {
    if (dto.workstations.length > 0) {
      await tx.skenarioWorkstation.createMany({
        data: dto.workstations.map((ws) => ({
          id_skenario: scenarioId,
          id_workstation: ws.id_workstation,
          is_pacemaker: ws.is_pacemaker,
        })),
      });
    }

    if (dto.workstation_products.length > 0) {
      await tx.skenarioWorkstationProduk.createMany({
        data: dto.workstation_products.map((wp) => ({
          id_skenario: scenarioId,
          id_workstation: wp.id_workstation,
          id_produk: wp.id_produk,
          safety_stock: wp.safety_stock,
          total_waktu_standar_detik: wp.total_waktu_standar_detik ?? null,
        })),
      });
    }

    for (const step of dto.steps) {
      const createdStep = await tx.skenarioLangkahKerja.create({
        data: {
          id_skenario: scenarioId,
          id_workstation: step.id_workstation,
          id_produk: step.id_produk,
          urutan_langkah: step.urutan_langkah,
          deskripsi_tugas: step.deskripsi_tugas,
          catatan_tambahan: step.catatan_tambahan || null,
          gambar_utama_url: step.gambar_utama_url || null,
          gambar_tambahan_url: step.gambar_tambahan_url || null,
        },
      });

      if (step.bom && step.bom.length > 0) {
        // Deduplicate material IDs per step to satisfy composite PK (id_langkah, id_bahan)
        const bomByMaterial = new Map<
          number,
          { qty_dibutuhkan: number; safety_stock: number | null }
        >();
        for (const bomItem of step.bom) {
          const existing = bomByMaterial.get(bomItem.id_bahan);
          if (existing) {
            existing.qty_dibutuhkan += bomItem.qty_dibutuhkan;
            if (bomItem.safety_stock != null) {
              existing.safety_stock = bomItem.safety_stock;
            }
          } else {
            bomByMaterial.set(bomItem.id_bahan, {
              qty_dibutuhkan: bomItem.qty_dibutuhkan,
              safety_stock: bomItem.safety_stock ?? null,
            });
          }
        }

        await tx.bomLangkah.createMany({
          data: Array.from(bomByMaterial.entries()).map(([id_bahan, vals]) => ({
            id_langkah: createdStep.id,
            id_bahan,
            qty_dibutuhkan: vals.qty_dibutuhkan,
            safety_stock: vals.safety_stock,
          })),
        });
      }
    }
  }

  async create(dto: UpsertScenarioDto) {
    this.validateScenarioPayload(dto);

    const createdId = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"SkenarioGame"', 'id'), COALESCE((SELECT MAX(id) FROM "SkenarioGame"), 1), (SELECT COUNT(*) > 0 FROM "SkenarioGame"))`,
      );
      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"SkenarioLangkahKerja"', 'id'), COALESCE((SELECT MAX(id) FROM "SkenarioLangkahKerja"), 1), (SELECT COUNT(*) > 0 FROM "SkenarioLangkahKerja"))`,
      );

      const scenario = await tx.skenarioGame.create({
        data: {
          nama_skenario: dto.nama_skenario.trim(),
          deskripsi: dto.deskripsi?.trim() || null,
        },
      });

      await this.writeScenarioRelations(tx, scenario.id, dto);
      return scenario.id;
    });

    return this.findOne(createdId);
  }

  async update(id: number, dto: UpsertScenarioDto) {
    this.validateScenarioPayload(dto);

    const existing = await this.prisma.skenarioGame.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Skenario dengan ID ${id} tidak ditemukan.`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"SkenarioLangkahKerja"', 'id'), COALESCE((SELECT MAX(id) FROM "SkenarioLangkahKerja"), 1), (SELECT COUNT(*) > 0 FROM "SkenarioLangkahKerja"))`,
      );

      await tx.skenarioGame.update({
        where: { id },
        data: {
          nama_skenario: dto.nama_skenario.trim(),
          deskripsi: dto.deskripsi?.trim() || null,
        },
      });

      // BomLangkah and SkenarioLangkahKerja do not cascade-delete in schema.prisma
      await tx.bomLangkah.deleteMany({
        where: { langkah: { id_skenario: id } },
      });
      await tx.skenarioLangkahKerja.deleteMany({
        where: { id_skenario: id },
      });
      await tx.skenarioWorkstationProduk.deleteMany({
        where: { id_skenario: id },
      });
      await tx.skenarioWorkstation.deleteMany({
        where: { id_skenario: id },
      });

      await this.writeScenarioRelations(tx, id, dto);
    });

    return this.findOne(id);
  }

  async remove(id: number) {
    const existing = await this.prisma.skenarioGame.findUnique({
      where: { id },
      include: { _count: { select: { sesi: true } } },
    });

    if (!existing) {
      throw new NotFoundException(`Skenario dengan ID ${id} tidak ditemukan.`);
    }

    if (existing._count.sesi > 0) {
      throw new BadRequestException(
        'Skenario tidak dapat dihapus karena sudah pernah digunakan oleh sesi praktikum.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.bomLangkah.deleteMany({
        where: { langkah: { id_skenario: id } },
      });
      await tx.skenarioLangkahKerja.deleteMany({
        where: { id_skenario: id },
      });
      await tx.skenarioWorkstationProduk.deleteMany({
        where: { id_skenario: id },
      });
      await tx.skenarioWorkstation.deleteMany({
        where: { id_skenario: id },
      });
      await tx.skenarioGame.delete({ where: { id } });
    });

    return { success: true, id };
  }

  /**
   * Non-destructively ensures default TPS Lab master data exists and creates a
   * ready-to-use default scenario matching seed.ts ("Main Configuration").
   */
  async seedDefaultPreset() {
    const createdScenarioId = await this.prisma.$transaction(async (tx) => {
      // 1. Ensure default workstations exist
      for (const ws of DEFAULT_WORKSTATIONS) {
        await tx.workstation.upsert({
          where: { id: ws.id },
          update: {},
          create: ws,
        });
      }

      // 2. Ensure default products exist (matching by kode_produk)
      const productIdByCode = new Map<string, number>();
      for (const prod of DEFAULT_PRODUCTS) {
        const existingProd = await tx.produk.findUnique({
          where: { kode_produk: prod.kode_produk },
        });
        if (existingProd) {
          productIdByCode.set(prod.kode_produk, existingProd.id);
        } else {
          const existingById = await tx.produk.findUnique({ where: { id: prod.id } });
          if (existingById) {
            const created = await tx.produk.create({
              data: { kode_produk: prod.kode_produk, nama_produk: prod.nama_produk },
            });
            productIdByCode.set(prod.kode_produk, created.id);
          } else {
            const created = await tx.produk.create({ data: prod });
            productIdByCode.set(prod.kode_produk, created.id);
          }
        }
      }

      // Sync Produk sequence after potential explicit IDs
      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"Produk"', 'id'), COALESCE((SELECT MAX(id) FROM "Produk"), 1), (SELECT COUNT(*) > 0 FROM "Produk"))`,
      );

      // 3. Ensure default materials exist (matching by nama_bahan)
      const materialIdByName = new Map<string, number>();
      const allExistingMaterials = await tx.bahan.findMany();
      for (const m of allExistingMaterials) {
        materialIdByName.set(m.nama_bahan, m.id);
      }

      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"Bahan"', 'id'), COALESCE((SELECT MAX(id) FROM "Bahan"), 1), (SELECT COUNT(*) > 0 FROM "Bahan"))`,
      );

      for (const mat of DEFAULT_MATERIALS) {
        if (!materialIdByName.has(mat.nama_bahan)) {
          const created = await tx.bahan.create({ data: mat });
          materialIdByName.set(mat.nama_bahan, created.id);
        }
      }

      // Sync SkenarioGame and SkenarioLangkahKerja sequences
      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"SkenarioGame"', 'id'), COALESCE((SELECT MAX(id) FROM "SkenarioGame"), 1), (SELECT COUNT(*) > 0 FROM "SkenarioGame"))`,
      );
      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"SkenarioLangkahKerja"', 'id'), COALESCE((SELECT MAX(id) FROM "SkenarioLangkahKerja"), 1), (SELECT COUNT(*) > 0 FROM "SkenarioLangkahKerja"))`,
      );

      // 4. Create a fresh default configuration
      const existingCount = await tx.skenarioGame.count({
        where: { nama_skenario: { startsWith: 'Main Configuration' } },
      });
      const scenarioName =
        existingCount === 0
          ? 'Main Configuration'
          : `Main Configuration (${existingCount + 1})`;

      const scenario = await tx.skenarioGame.create({
        data: {
          nama_skenario: scenarioName,
          deskripsi:
            'Skenario default TPS Lab Kanban Pull System (4 Workstation + Gudang, 3 Varian Produk).',
        },
      });

      const genericId = productIdByCode.get('GENERIC')!;
      const pickUpId = productIdByCode.get('F/A-001')!;
      const dCabId = productIdByCode.get('F/A-003')!;
      const mpvId = productIdByCode.get('A-002')!;

      const matId = (name: string) => materialIdByName.get(name)!;

      await tx.skenarioWorkstation.createMany({
        data: [
          { id_skenario: scenario.id, id_workstation: 'WS1', is_pacemaker: true },
          { id_skenario: scenario.id, id_workstation: 'WS2', is_pacemaker: false },
          { id_skenario: scenario.id, id_workstation: 'WS3', is_pacemaker: false },
          { id_skenario: scenario.id, id_workstation: 'WS4', is_pacemaker: false },
          { id_skenario: scenario.id, id_workstation: 'WH', is_pacemaker: false },
        ],
      });

      await tx.skenarioWorkstationProduk.createMany({
        data: [
          { id_skenario: scenario.id, id_workstation: 'WS1', id_produk: genericId, safety_stock: 2, total_waktu_standar_detik: 90 },
          { id_skenario: scenario.id, id_workstation: 'WS2', id_produk: genericId, safety_stock: 2, total_waktu_standar_detik: 90 },
          { id_skenario: scenario.id, id_workstation: 'WS3', id_produk: pickUpId, safety_stock: 1, total_waktu_standar_detik: 90 },
          { id_skenario: scenario.id, id_workstation: 'WS3', id_produk: dCabId, safety_stock: 1, total_waktu_standar_detik: 90 },
          { id_skenario: scenario.id, id_workstation: 'WS3', id_produk: mpvId, safety_stock: 1, total_waktu_standar_detik: 90 },
          { id_skenario: scenario.id, id_workstation: 'WS4', id_produk: pickUpId, safety_stock: 1, total_waktu_standar_detik: 90 },
          { id_skenario: scenario.id, id_workstation: 'WS4', id_produk: dCabId, safety_stock: 1, total_waktu_standar_detik: 90 },
          { id_skenario: scenario.id, id_workstation: 'WS4', id_produk: mpvId, safety_stock: 1, total_waktu_standar_detik: 90 },
        ],
      });

      const stepDefs: Array<{
        id_workstation: string;
        id_produk: number;
        deskripsi_tugas: string;
        gambar_utama_url: string;
        bom: Array<{ name: string; qty: number; safety: number }>;
      }> = [
        {
          id_workstation: 'WS1',
          id_produk: genericId,
          deskripsi_tugas:
            '- Ambil Chassis & tempatkan pada meja kerja.\n- Ambil Axle Shaft dan Axle Holder dengan tangan kiri (kedua sisi).\n- Pasangkan Holder dengan Axle pada sisi kiri & kanan (Assy Axle).\n- Pasangkan Holder & Axle ke Chassis sisi Front (FR) dengan Short Bolt.\n- Ulangi langkah 2-4 pada sisi yang lain.',
          gambar_utama_url: '/images/s2_ws1.png',
          bom: [
            { name: 'Chassis (12345-001)', qty: 1, safety: 2 },
            { name: 'Axle (12345-002)', qty: 2, safety: 10 },
            { name: 'Axle Holder (12345-003)', qty: 4, safety: 8 },
            { name: 'Short Bolt (12345-004)', qty: 8, safety: 16 },
          ],
        },
        {
          id_workstation: 'WS2',
          id_produk: genericId,
          deskripsi_tugas:
            '- Ambil WIP Assy Holder dengan tangan kiri.\n- Ambil Wheel dan pasang pada axle sisi FR Kanan terlebih dahulu.\n- Ambil Nut Wheel & pasang pada wheel sisi FR Kanan.\n- Ulangi langkah 2-3 pada seluruh sisi.\n- Letakkan Assy Tire di meja kerja dengan sisi Down menghadap ke atas.\n- Kencangkan Bolt Holder (8 Pcs) dengan Kunci L (size 3).',
          gambar_utama_url: '/images/s2_ws2.png',
          bom: [
            { name: 'Wheel (12345-005)', qty: 4, safety: 8 },
            { name: 'Nut Wheel (12345-006)', qty: 4, safety: 8 },
          ],
        },
        {
          id_workstation: 'WS3',
          id_produk: pickUpId,
          deskripsi_tugas:
            '- Ambil Front Cabin dengan tangan kanan & letakkan di meja kerja.\n- Ambil WIP dari proses Assy Tire (WS2).\n- Pasangkan Front Cabin & WIP Assy Tire dengan Short Bolt.\n- Ambil PU Cabin (PU Box) dengan tangan kanan.\n- Pasangkan PU Cabin pada Chassis sisi RR dengan Short Bolt.\n- Simpan hasil Final Assy di meja kerja.\n- Kencangkan Bolt Holder (8 Pcs) dengan Kunci L (size 3).',
          gambar_utama_url: '/images/s2_ws3.png',
          bom: [
            { name: 'Front Cabin (12345-007)', qty: 1, safety: 1 },
            { name: 'PU Cabin (12345-008)', qty: 1, safety: 2 },
            { name: 'Short Bolt (12345-004)', qty: 2, safety: 10 },
          ],
        },
        {
          id_workstation: 'WS3',
          id_produk: dCabId,
          deskripsi_tugas:
            '- Ambil Front Cabin & letakkan di meja kerja.\n- Ambil WIP dari proses Assy Tire (WS2).\n- Pasangkan Front Cabin & WIP Assy Tire dengan Short Bolt.\n- Ambil PU Cabin (PU Box).\n- Pasangkan PU Cabin pada Chassis sisi RR dengan Short Bolt.\n- Ambil Rear Cabin (Cabin 2) - untuk membuat D-Cab.\n- Pasang Rear Cabin & PU Cabin dengan Long Bolt.\n- Simpan hasil Final Assy di meja kerja.\n- Kencangkan Bolt Holder (8 Pcs) dengan Kunci L (size 3).',
          gambar_utama_url: '/images/s2_ws3.png',
          bom: [
            { name: 'Front Cabin (12345-007)', qty: 1, safety: 2 },
            { name: 'PU Cabin (12345-008)', qty: 1, safety: 2 },
            { name: 'Rear Cabin (12345-009)', qty: 1, safety: 2 },
            { name: 'Long Bolt (12345-011)', qty: 1, safety: 4 },
            { name: 'Short Bolt (12345-004)', qty: 2, safety: 10 },
          ],
        },
        {
          id_workstation: 'WS3',
          id_produk: mpvId,
          deskripsi_tugas:
            '- Ambil Front Cabin & letakkan di meja kerja.\n- Ambil WIP dari proses Assy Tire (WS2).\n- Pasangkan Front Cabin & WIP Assy Tire dengan Short Bolt.\n- Ambil PU Cabin (PU Box).\n- Pasangkan PU Cabin pada Chassis sisi RR dengan Short Bolt.\n- Ambil Center Cabin - untuk membuat MPV.\n- Pasang Center Cabin & PU Cabin dengan Long Bolt.\n- Simpan hasil Final Assy di meja kerja.\n- Kencangkan Bolt Holder (8 Pcs) dengan Kunci L (size 3).',
          gambar_utama_url: '/images/s2_ws3.png',
          bom: [
            { name: 'Front Cabin (12345-007)', qty: 1, safety: 2 },
            { name: 'PU Cabin (12345-008)', qty: 1, safety: 2 },
            { name: 'Center Cabin (12345-010)', qty: 1, safety: 2 },
            { name: 'Long Bolt (12345-011)', qty: 1, safety: 4 },
            { name: 'Short Bolt (12345-004)', qty: 2, safety: 10 },
          ],
        },
        {
          id_workstation: 'WS4',
          id_produk: pickUpId,
          deskripsi_tugas:
            '- Cek pemasangan Bolt (10 pcs).\n- Cek pemasangan Holder & Cabin dengan Checking Fixture (CF).\n- Cek pemasangan Tire dengan mendorong ke 4 tuas pada CF.',
          gambar_utama_url: '/images/s2_ws4.png',
          bom: [],
        },
        {
          id_workstation: 'WS4',
          id_produk: dCabId,
          deskripsi_tugas:
            '- Cek pemasangan Bolt (11 pcs).\n- Cek pemasangan Holder & Cabin dengan Checking Fixture (CF).\n- Cek pemasangan Tire dengan mendorong ke 4 tuas pada CF.',
          gambar_utama_url: '/images/s2_ws4.png',
          bom: [],
        },
        {
          id_workstation: 'WS4',
          id_produk: mpvId,
          deskripsi_tugas:
            '- Cek pemasangan Bolt (11 pcs).\n- Cek pemasangan Holder & Cabin dengan Checking Fixture (CF).\n- Cek pemasangan Tire dengan mendorong ke 4 tuas pada CF.',
          gambar_utama_url: '/images/s2_ws4.png',
          bom: [],
        },
      ];

      for (const def of stepDefs) {
        const createdStep = await tx.skenarioLangkahKerja.create({
          data: {
            id_skenario: scenario.id,
            id_workstation: def.id_workstation,
            id_produk: def.id_produk,
            urutan_langkah: 1,
            deskripsi_tugas: def.deskripsi_tugas,
            gambar_utama_url: def.gambar_utama_url,
          },
        });
        if (def.bom.length > 0) {
          await tx.bomLangkah.createMany({
            data: def.bom.map((b) => ({
              id_langkah: createdStep.id,
              id_bahan: matId(b.name),
              qty_dibutuhkan: b.qty,
              safety_stock: b.safety,
            })),
          });
        }
      }

      return scenario.id;
    });

    return this.findOne(createdScenarioId);
  }
}
