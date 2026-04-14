import { Test, TestingModule } from '@nestjs/testing';
import { EventoEvialController } from './evento-evial.controller';

describe('EventoEvialController', () => {
  let controller: EventoEvialController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EventoEvialController],
    }).compile();

    controller = module.get<EventoEvialController>(EventoEvialController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
