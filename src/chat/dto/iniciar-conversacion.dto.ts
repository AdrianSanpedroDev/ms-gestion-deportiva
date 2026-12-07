import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

type Entrada = { value: unknown };

const normalizarCorreo = ({ value }: Entrada) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

// Body de POST /api/chat/conversaciones (ACUERDOS 17.7).
export class IniciarConversacionDto {
  @Transform(normalizarCorreo)
  @MaxLength(150, {
    message: 'El correo del destinatario admite máximo 150 caracteres',
  })
  @IsEmail({}, { message: 'El correo del destinatario no es válido' })
  @IsString({ message: 'El correo del destinatario debe ser texto' })
  @IsNotEmpty({ message: 'El correo del destinatario es obligatorio' })
  correoDestinatario!: string;
}
