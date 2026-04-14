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
}
