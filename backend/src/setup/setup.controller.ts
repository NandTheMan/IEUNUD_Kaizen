import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  CreateWorkstationDto,
  UpdateWorkstationDto,
  UpsertMaterialDto,
  UpsertProductDto,
} from './dto/master-data.dto';
import { SetupService } from './setup.service';

@Controller('setup')
export class SetupController {
  constructor(private readonly setupService: SetupService) {}

  @Get('bootstrap')
  getBootstrap() {
    return this.setupService.getBootstrap();
  }

  @Post('workstations')
  createWorkstation(@Body() dto: CreateWorkstationDto) {
    return this.setupService.createWorkstation(dto);
  }

  @Put('workstations/:id')
  updateWorkstation(
    @Param('id') id: string,
    @Body() dto: UpdateWorkstationDto,
  ) {
    return this.setupService.updateWorkstation(id, dto);
  }

  @Delete('workstations/:id')
  deleteWorkstation(@Param('id') id: string) {
    return this.setupService.deleteWorkstation(id);
  }

  @Post('products')
  createProduct(@Body() dto: UpsertProductDto) {
    return this.setupService.createProduct(dto);
  }

  @Put('products/:id')
  updateProduct(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpsertProductDto,
  ) {
    return this.setupService.updateProduct(id, dto);
  }

  @Delete('products/:id')
  deleteProduct(@Param('id', ParseIntPipe) id: number) {
    return this.setupService.deleteProduct(id);
  }

  @Post('materials')
  createMaterial(@Body() dto: UpsertMaterialDto) {
    return this.setupService.createMaterial(dto);
  }

  @Put('materials/:id')
  updateMaterial(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpsertMaterialDto,
  ) {
    return this.setupService.updateMaterial(id, dto);
  }

  @Delete('materials/:id')
  deleteMaterial(@Param('id', ParseIntPipe) id: number) {
    return this.setupService.deleteMaterial(id);
  }
}
