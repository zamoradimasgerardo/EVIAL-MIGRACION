import { Controller, Get, Param } from '@nestjs/common';
import { EventoEvialService } from './evento-evial.service';

@Controller('evento-evial')
export class EventoEvialController {
  constructor(private readonly eventoEvialService: EventoEvialService) {}

  @Get(':evento/resumen')
  async obtenerResumen(@Param('evento') evento: string) {
    return this.eventoEvialService.obtenerResumen(evento);
  }

  @Get(':evento/detalle')
  async obtenerDetalle(@Param('evento') evento: string) {
    return this.eventoEvialService.obtenerDetalle(evento);
  }

  @Get(':evento/dashboard')
  async obtenerDashboard(@Param('evento') evento: string) {
    return this.eventoEvialService.obtenerDashboard(evento);
  }
}
