import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ScenarioWorkstationInputDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  id_workstation!: string;

  @IsBoolean()
  is_pacemaker!: boolean;
}

export class ScenarioWorkstationProductInputDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  id_workstation!: string;

  @IsInt()
  id_produk!: number;

  @IsInt()
  @Min(0)
  safety_stock!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  total_waktu_standar_detik?: number | null;
}

export class ScenarioBomInputDto {
  @IsInt()
  id_bahan!: number;

  @IsInt()
  @Min(1)
  qty_dibutuhkan!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  safety_stock?: number | null;
}

export class ScenarioStepInputDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  id_workstation!: string;

  @IsInt()
  id_produk!: number;

  @IsInt()
  @Min(1)
  urutan_langkah!: number;

  @IsString()
  @IsNotEmpty()
  deskripsi_tugas!: string;

  @IsOptional()
  @IsString()
  catatan_tambahan?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  gambar_utama_url?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  gambar_tambahan_url?: string | null;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScenarioBomInputDto)
  bom!: ScenarioBomInputDto[];
}

export class UpsertScenarioDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  nama_skenario!: string;

  @IsOptional()
  @IsString()
  deskripsi?: string | null;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ScenarioWorkstationInputDto)
  workstations!: ScenarioWorkstationInputDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScenarioWorkstationProductInputDto)
  workstation_products!: ScenarioWorkstationProductInputDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScenarioStepInputDto)
  steps!: ScenarioStepInputDto[];
}
