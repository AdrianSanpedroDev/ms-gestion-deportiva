export class LocalidadDisponibleResponseDto {
  localidad!: { id: number; nombre: string };
  precio!: number;
  capacidad!: number;
  vendidos!: number;
  disponibles!: number;
}
