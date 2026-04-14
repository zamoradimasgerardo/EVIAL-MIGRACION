import { BadRequestException, Injectable } from '@nestjs/common';
import { EventoEvialRepository } from './evento-evial.repository';

@Injectable()
export class EventoEvialService {
  constructor(private readonly repository: EventoEvialRepository) {}

  private validarEvento(evento: string): number {
    if (!/^\d+$/.test(evento)) {
      throw new BadRequestException('El parámetro evento debe ser numérico');
    }

    return Number(evento);
  }

  async obtenerResumen(eventoParam: string) {
    const evento = this.validarEvento(eventoParam);
    return this.repository.obtenerResumen(evento);
  }

  async obtenerDetalle(eventoParam: string) {
    const evento = this.validarEvento(eventoParam);
    return this.repository.obtenerDetalle(evento);
  }

  async obtenerDashboard(eventoParam: string) {
    const evento = this.validarEvento(eventoParam);

    const resumen = await this.repository.obtenerResumen(evento);
    const detalle = await this.repository.obtenerDetalle(evento);

    const remPagadas = Number(resumen?.REMISIONES_PAGADAS || 0);
    const remNoPagadas = Number(resumen?.REMISIONES_NO_PAGADAS || 0);
    const totalRemisionesGrafica = remPagadas + remNoPagadas;

    const porcentajePagadas =
      totalRemisionesGrafica > 0
        ? Number(((remPagadas / totalRemisionesGrafica) * 100).toFixed(2))
        : 0;

    const porcentajeNoPagadas =
      totalRemisionesGrafica > 0
        ? Number(((remNoPagadas / totalRemisionesGrafica) * 100).toFixed(2))
        : 0;

    return {
  resumen,
  totalDetalle: detalle.length,
  detalle,
  graficas: {
    curso: {
      labels: ['Ganaron', 'No ganaron'],
      data: [
        Number(resumen?.GANARON || 0),
        Number(resumen?.NO_GANARON || 0),
      ],
    },
    remisiones: {
      labels: ['Pagadas', 'No pagadas'],
      data: [porcentajePagadas, porcentajeNoPagadas],
    },
  },
};


  }
}
