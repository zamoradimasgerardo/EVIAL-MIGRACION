import { Module } from '@nestjs/common';
import { EventoEvialController } from './evento-evial.controller';
import { EventoEvialService } from './evento-evial.service';
import { EventoEvialRepository } from './evento-evial.repository';

@Module({
  controllers: [EventoEvialController],
  providers: [EventoEvialService, EventoEvialRepository],
})
export class EventoEvialModule {}
