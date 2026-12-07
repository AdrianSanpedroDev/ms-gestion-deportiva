import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Aficionado } from '../aficionado/entities/aficionado.entity';
// Entidad de B: solo lectura en ChatService (ACUERDOS 7 y 17.7).
import { Jugador } from '../jugador/entities/jugador.entity';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import { Conversacion } from './entities/conversacion.entity';
import { Mensaje } from './entities/mensaje.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Conversacion, Mensaje, Aficionado, Jugador]),
  ],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway],
})
export class ChatModule {}
