import { IsInt, Min } from 'class-validator';

// Body del POST /torneos/{torneoId}/escenarios (ACUERDOS 17.2). Solo la FORMA del dato;
// que el escenario exista y esté activo lo decide el service (consulta la BD).
export class AsignarEscenarioDto {
  @Min(1, { message: 'El escenarioId debe ser mayor o igual a 1' })
  @IsInt({ message: 'El escenarioId debe ser un número entero' })
  escenarioId!: number;
}
