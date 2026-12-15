import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export const WORKSTATION_TYPES = ['ASSEMBLY', 'INSPECTION', 'LOGISTICS'] as const;

export class CreateWorkstationDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  nama_ws!: string;

  @IsString()
  @IsIn(WORKSTATION_TYPES)
  tipe!: (typeof WORKSTATION_TYPES)[number];
}

export class UpdateWorkstationDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  nama_ws!: string;

  @IsString()
  @IsIn(WORKSTATION_TYPES)
  tipe!: (typeof WORKSTATION_TYPES)[number];
}

export class UpsertProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  kode_produk!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  nama_produk!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  gambar_url?: string | null;
}

export class UpsertMaterialDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  nama_bahan!: string;

  @IsInt()
  @Min(1)
  kuantitas_pack!: number;

  @IsNumber()
  @Min(0)
  harga_satuan!: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  gambar_url?: string | null;
}
