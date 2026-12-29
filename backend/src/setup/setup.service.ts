import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ScenariosService } from '../scenarios/scenarios.service';
import {
  CreateWorkstationDto,
  UpdateWorkstationDto,
  UpsertMaterialDto,
  UpsertProductDto,
} from './dto/master-data.dto';

@Injectable()
export class SetupService {
  constructor(
    private prisma: PrismaService,
    private scenariosService: ScenariosService,
  ) {}

  async getBootstrap() {
    const [workstations, products, materials, scenarios] = await Promise.all([
      this.prisma.workstation.findMany(),
      this.prisma.produk.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.bahan.findMany({ orderBy: { id: 'asc' } }),
      this.scenariosService.findAll(),
    ]);

    workstations.sort((a, b) =>
      a.id.localeCompare(b.id, undefined, { numeric: true }),
    );

    return {
      workstations,
      products,
      materials: materials.map((m) => ({
        ...m,
        harga_satuan: Number(m.harga_satuan),
      })),
      scenarios,
    };
  }

  // ---------- Workstations ----------

  async createWorkstation(dto: CreateWorkstationDto) {
    const cleanId = dto.id.trim().toUpperCase();
    const existing = await this.prisma.workstation.findUnique({
      where: { id: cleanId },
    });
    if (existing) {
      throw new ConflictException(`Workstation dengan ID "${cleanId}" sudah ada.`);
    }

    return this.prisma.workstation.create({
      data: {
        id: cleanId,
        nama_ws: dto.nama_ws.trim(),
        tipe: dto.tipe,
      },
    });
  }

  async updateWorkstation(id: string, dto: UpdateWorkstationDto) {
    const existing = await this.prisma.workstation.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Workstation "${id}" tidak ditemukan.`);
    }

    return this.prisma.workstation.update({
      where: { id },
      data: {
        nama_ws: dto.nama_ws.trim(),
        tipe: dto.tipe,
      },
    });
  }

  async deleteWorkstation(id: string) {
    const ws = await this.prisma.workstation.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            skenario_workstation: true,
            langkah_kerja: true,
            stok_live: true,
            log_siklus: true,
            log_andon: true,
            log_logistik: true,
            log_ng: true,
            target_safety_stock: true,
          },
        },
      },
    });
    if (!ws) {
      throw new NotFoundException(`Workstation "${id}" tidak ditemukan.`);
    }

    const totalRefs = Object.values(ws._count).reduce((sum, n) => sum + n, 0);
    if (totalRefs > 0) {
      throw new BadRequestException(
        `Workstation "${id}" tidak dapat dihapus karena masih digunakan di skenario atau riwayat sesi.`,
      );
    }

    await this.prisma.workstation.delete({ where: { id } });
    return { success: true, id };
  }

  // ---------- Products ----------

  async createProduct(dto: UpsertProductDto) {
    const cleanCode = dto.kode_produk.trim();
    const existing = await this.prisma.produk.findUnique({
      where: { kode_produk: cleanCode },
    });
    if (existing) {
      throw new ConflictException(`Kode produk "${cleanCode}" sudah digunakan.`);
    }

    await this.prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"Produk"', 'id'), COALESCE((SELECT MAX(id) FROM "Produk"), 1), (SELECT COUNT(*) > 0 FROM "Produk"))`,
    );

    return this.prisma.produk.create({
      data: {
        kode_produk: cleanCode,
        nama_produk: dto.nama_produk.trim(),
        gambar_url: dto.gambar_url?.trim() || null,
      },
    });
  }

  async updateProduct(id: number, dto: UpsertProductDto) {
    const existing = await this.prisma.produk.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Produk dengan ID ${id} tidak ditemukan.`);
    }

    const cleanCode = dto.kode_produk.trim();
    const duplicate = await this.prisma.produk.findFirst({
      where: { kode_produk: cleanCode, NOT: { id } },
    });
    if (duplicate) {
      throw new ConflictException(`Kode produk "${cleanCode}" sudah digunakan.`);
    }

    return this.prisma.produk.update({
      where: { id },
      data: {
        kode_produk: cleanCode,
        nama_produk: dto.nama_produk.trim(),
        gambar_url: dto.gambar_url?.trim() || null,
      },
    });
  }

  async deleteProduct(id: number) {
    const prod = await this.prisma.produk.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            langkah_kerja: true,
            target_produksi: true,
            log_siklus: true,
            log_ng: true,
            antrian_heijunka: true,
            target_safety_stock: true,
          },
        },
      },
    });
    if (!prod) {
      throw new NotFoundException(`Produk dengan ID ${id} tidak ditemukan.`);
    }

    const totalRefs = Object.values(prod._count).reduce((sum, n) => sum + n, 0);
    if (totalRefs > 0) {
      throw new BadRequestException(
        `Produk "${prod.nama_produk}" tidak dapat dihapus karena masih digunakan di skenario atau riwayat sesi.`,
      );
    }

    await this.prisma.produk.delete({ where: { id } });
    return { success: true, id };
  }

  // ---------- Materials (Bahan) ----------

  async createMaterial(dto: UpsertMaterialDto) {
    await this.prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"Bahan"', 'id'), COALESCE((SELECT MAX(id) FROM "Bahan"), 1), (SELECT COUNT(*) > 0 FROM "Bahan"))`,
    );

    const created = await this.prisma.bahan.create({
      data: {
        nama_bahan: dto.nama_bahan.trim(),
        kuantitas_pack: dto.kuantitas_pack,
        harga_satuan: dto.harga_satuan,
        gambar_url: dto.gambar_url?.trim() || null,
      },
    });

    return { ...created, harga_satuan: Number(created.harga_satuan) };
  }

  async updateMaterial(id: number, dto: UpsertMaterialDto) {
    const existing = await this.prisma.bahan.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Bahan dengan ID ${id} tidak ditemukan.`);
    }

    const updated = await this.prisma.bahan.update({
      where: { id },
      data: {
        nama_bahan: dto.nama_bahan.trim(),
        kuantitas_pack: dto.kuantitas_pack,
        harga_satuan: dto.harga_satuan,
        gambar_url: dto.gambar_url?.trim() || null,
      },
    });

    return { ...updated, harga_satuan: Number(updated.harga_satuan) };
  }

  async deleteMaterial(id: number) {
    const mat = await this.prisma.bahan.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            bom_langkah: true,
            stok_live: true,
            log_andon: true,
            log_logistik: true,
          },
        },
      },
    });
    if (!mat) {
      throw new NotFoundException(`Bahan dengan ID ${id} tidak ditemukan.`);
    }

    const totalRefs = Object.values(mat._count).reduce((sum, n) => sum + n, 0);
    if (totalRefs > 0) {
      throw new BadRequestException(
        `Bahan "${mat.nama_bahan}" tidak dapat dihapus karena masih digunakan di BoM atau riwayat sesi.`,
      );
    }

    await this.prisma.bahan.delete({ where: { id } });
    return { success: true, id };
  }
}
