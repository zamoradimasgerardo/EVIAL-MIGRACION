import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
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

  @Get(':evento/exportar')
  async exportarExcel(
    @Param('evento') evento: string,
    @Res() res: Response,
  ) {
    const buffer = await this.eventoEvialService.exportarExcel(evento);

    const fecha = new Date()
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\..+/, '');

    const nombreArchivo = `evento_evial_${evento}_${fecha}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${nombreArchivo}"`,
    );

    res.send(buffer);
  }
}