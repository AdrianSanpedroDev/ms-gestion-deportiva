import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

type Entrada = { value: unknown };

const recortar = ({ value }: Entrada) =>
  typeof value === 'string' ? value.trim() : value;

// Body de POST /api/chat/conversaciones/:id/mensajes (ACUERDOS 17.7).
export class EnviarMensajeDto {
  @Transform(recortar)
  @MaxLength(1000, { message: 'El mensaje admite máximo 1000 caracteres' })
  @IsString({ message: 'El mensaje debe ser texto' })
  @IsNotEmpty({ message: 'El mensaje no puede estar vacío' })
  contenido!: string;
}
