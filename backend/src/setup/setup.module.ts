import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ScenariosModule } from '../scenarios/scenarios.module';
import { SetupController } from './setup.controller';
import { SetupService } from './setup.service';

@Module({
  imports: [PrismaModule, ScenariosModule],
  controllers: [SetupController],
  providers: [SetupService],
})
export class SetupModule {}
