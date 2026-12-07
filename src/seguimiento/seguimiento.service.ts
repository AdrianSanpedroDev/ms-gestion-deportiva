import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  FindOptionsWhere,
  In,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { EquipoJugador } from '../jugador/entities/equipo-jugador.entity';
import { EstadoPartido } from '../partido/entities/estado-partido.enum';
import { Partido } from '../partido/entities/partido.entity';
import { FiltrosPosicionesDto } from './dto/filtros-posiciones.dto';
import { PelotaRequestDto } from './dto/pelota-request.dto';
import { PelotaResponseDto } from './dto/pelota-response.dto';
import { PizarraResponseDto } from './dto/pizarra-response.dto';
import { PosicionResponseDto } from './dto/posicion-response.dto';
import {
  PosicionesRequestDto,
  PosicionItemDto,
} from './dto/posiciones-request.dto';
import { Pelota } from './entities/pelota.entity';
import { PosicionEspacial } from './entities/posicion-espacial.entity';
import { TipoPosicion } from './entities/tipo-posicion.enum';
import { SeguimientoMapper } from './mappers/seguimiento.mapper';
import { PosicionRepository } from './repositories/posicion.repository';
import { SeguimientoGateway } from './seguimiento.gateway';

const DESCRIPCION_PELOTA_POR_DEFECTO = 'Balón oficial';

// HU-GC-09 · ACUERDOS 15.5, 15.6, 17.4 y 18.1. Reglas del seguimiento del partido (pizarra).
@Injectable()
export class SeguimientoService {
  private readonly logger = new Logger(SeguimientoService.name);

  constructor(
    @InjectRepository(Partido)
    private readonly partidoRepository: Repository<Partido>,
    @InjectRepository(Pelota)
    private readonly pelotaRepository: Repository<Pelota>,
    @InjectRepository(PosicionEspacial)
    private readonly posicionRepository: Repository<PosicionEspacial>,
    // SQL especial: ids de la última posición de cada jugador y de la pelota.
    private readonly posicionEspacialRepository: PosicionRepository,
    // Contratos (GD-05): solo se LEEN para saber con qué equipo juega cada jugador.
    @InjectRepository(EquipoJugador)
    private readonly equipoJugadorRepository: Repository<EquipoJugador>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    // Dependencia circular: el service necesita al gateway (para emitir) y el gateway necesita al
    // service (para validar el partido). forwardRef le dice a Nest "esta clase aún no existe en este
    // instante, resuélvela después". Se escribe en LOS DOS lados.
    // Relation<T> es el mismo tipo T, pero así TypeScript no nombra la clase al decorar (en ESM aún
    // no estaría inicializada y fallaría con "Cannot access ... before initialization").
    @Inject(forwardRef(() => SeguimientoGateway))
    private readonly seguimientoGateway: Relation<SeguimientoGateway>,
  ) {}

  // POST /api/partidos/{partidoId}/posiciones (lo llama el script de Python)
  async registrarPosiciones(
    partidoId: number,
    clave: string | undefined,
    dto: PosicionesRequestDto,
  ): Promise<PosicionResponseDto[]> {
    // 1. Quién llama (401): la ruta es @Public(), así que la protege la clave del simulador.
    this.validarClave(clave);

    // 2. Existencia (404) y estado (400) del partido.
    const partido = await this.buscarPartido(partidoId);
    this.validarEnJuego(partido);

    // 3. Reglas de cada posición (400): la pelota no lleva jugador y cada jugador tiene contrato activo.
    this.validarPelotasSinJugador(dto.posiciones);
    const jugadorIds = this.idsDeJugadores(dto.posiciones);
    const equipoPorJugador = await this.equipoPorJugador(partido, jugadorIds);
    for (const jugadorId of jugadorIds) {
      if (!equipoPorJugador.has(jugadorId)) {
        throw new ApplicationException(
          ErrorCase.INVALID_OPERATION,
          `El jugador ${jugadorId} no tiene contrato activo con '${partido.equipoLocal.nombre}' ni con '${partido.equipoVisitante.nombre}'`,
        );
      }
    }

    // 4. Guardar todo o nada: si una fila falla, ninguna queda. TODO se hace con "manager".
    const guardadas = await this.dataSource.transaction(async (manager) => {
      let pelota = await manager.findOne(Pelota, {
        where: { partido: { id: partido.id } },
      });
      // Regla: la pelota se crea sola la primera vez que llega una posición PELOTA (17.4).
      const llegaPelota = dto.posiciones.some(
        (item) => item.tipo === TipoPosicion.PELOTA,
      );
      if (pelota === null && llegaPelota) {
        pelota = await manager.save(
          manager.create(Pelota, {
            partido,
            descripcion: DESCRIPCION_PELOTA_POR_DEFECTO,
          }),
        );
      }

      const filas = dto.posiciones.map((item) =>
        manager.create(
          PosicionEspacial,
          SeguimientoMapper.aDatosEntidad(item, partido, pelota),
        ),
      );
      return manager.save(filas);
    });

    // 5. Ya se hizo commit: se arma la respuesta y se retransmite a la sala del partido (18.1).
    const respuesta: PosicionResponseDto[] = [];
    for (const fila of guardadas) {
      respuesta.push(this.aResponse(fila, partido.id, equipoPorJugador));
    }
    // Lo guardado ya se guardó: si el socket falla, solo se avisa en el log (no se convierte en 500).
    try {
      this.seguimientoGateway.emitirPosiciones(partido.id, respuesta);
    } catch (error) {
      this.logger.warn(`No se pudo emitir las posiciones del partido ${partido.id}: ${String(error)}`);
    }
    return respuesta;
  }

  // GET /api/partidos/{partidoId}/pizarra (en cualquier estado del partido)
  async obtenerPizarra(partidoId: number): Promise<PizarraResponseDto> {
    const partido = await this.buscarPartido(partidoId); // 404
    const deporte = partido.fase.torneo.deporte;

    // Contratos activos del local y del visitante: UNA consulta. Un arreglo en "where" = OR.
    const contratos = await this.equipoJugadorRepository.find({
      where: [
        { equipo: { id: partido.equipoLocal.id }, activo: true },
        { equipo: { id: partido.equipoVisitante.id }, activo: true },
      ],
      relations: { jugador: true, equipo: true },
      order: { jugador: { apellidos: 'ASC', nombres: 'ASC' }, id: 'ASC' },
    });
    const contratosLocal: EquipoJugador[] = [];
    const contratosVisitante: EquipoJugador[] = [];
    const equipoPorJugador = new Map<number, number>();
    for (const contrato of contratos) {
      if (contrato.equipo.id === partido.equipoLocal.id) {
        contratosLocal.push(contrato);
      } else {
        contratosVisitante.push(contrato);
      }
      equipoPorJugador.set(contrato.jugador.id, contrato.equipo.id);
    }

    const pelota = await this.pelotaRepository.findOne({
      where: { partido: { id: partidoId } },
    });

    // La última posición de cada jugador y de la pelota: el repositorio (SQL) dice QUÉ ids son
    // y aquí se traen las filas completas con find + In.
    const ids = await this.posicionEspacialRepository.idsUltimasPosiciones(partidoId);
    const ultimasPosiciones: PosicionResponseDto[] = [];
    if (ids.length > 0) {
      const ultimas = await this.posicionRepository.find({
        where: { id: In(ids) },
        relations: { jugador: true },
        order: { id: 'ASC' },
      });
      for (const posicion of ultimas) {
        ultimasPosiciones.push(
          this.aResponse(posicion, partidoId, equipoPorJugador),
        );
      }
    }

    return SeguimientoMapper.aPizarraResponse(
      partido,
      deporte,
      contratosLocal,
      contratosVisitante,
      pelota,
      ultimasPosiciones,
    );
  }

  // GET /api/partidos/{partidoId}/posiciones?desde= (historial, de la más vieja a la más nueva)
  async listarPosiciones(
    partidoId: number,
    filtros: FiltrosPosicionesDto,
  ): Promise<PosicionResponseDto[]> {
    const partido = await this.buscarPartido(partidoId); // 404 (si no, un partido inexistente daría [])

    const where: FindOptionsWhere<PosicionEspacial> = {
      partido: { id: partidoId },
    };
    // El filtro se agrega SOLO si vino. La columna es DATETIME: se compara con texto
    // "yyyy-MM-dd HH:mm:ss" (la "T" del ISO se cambia por un espacio y se cortan los 19 primeros).
    if (filtros.desde) {
      const desdeTexto = filtros.desde.replace('T', ' ').substring(0, 19);
      where.registradaEn = MoreThanOrEqual(desdeTexto as unknown as Date);
    }

    const posiciones = await this.posicionRepository.find({
      where,
      relations: { jugador: true },
      order: { registradaEn: 'ASC', id: 'ASC' },
    });

    const jugadorIds: number[] = [];
    for (const posicion of posiciones) {
      if (posicion.jugador) {
        jugadorIds.push(posicion.jugador.id);
      }
    }
    const equipoPorJugador = await this.equipoPorJugador(partido, jugadorIds);
    return posiciones.map((posicion) =>
      this.aResponse(posicion, partidoId, equipoPorJugador),
    );
  }

  // PUT /api/partidos/{partidoId}/pelota: crea la pelota del partido o cambia su descripción (200).
  async asignarPelota(
    partidoId: number,
    dto: PelotaRequestDto,
  ): Promise<PelotaResponseDto> {
    const partido = await this.buscarPartido(partidoId); // 404

    let pelota = await this.pelotaRepository.findOne({
      where: { partido: { id: partidoId } },
    });
    if (pelota === null) {
      pelota = this.pelotaRepository.create({
        partido,
        descripcion: dto.descripcion,
      });
    } else {
      pelota.descripcion = dto.descripcion;
    }
    await this.pelotaRepository.save(pelota);
    return SeguimientoMapper.aPelotaResponse(pelota);
  }

  // La usa el gateway al unirse a la sala: el partido debe existir y estar EN_JUEGO.
  async validarPartidoParaSeguimiento(partidoId: number): Promise<void> {
    // Regla: partidoId debe ser un entero positivo (el gateway manda Number(...), que puede ser NaN).
    if (!Number.isInteger(partidoId) || partidoId <= 0) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'partidoId debe ser un entero positivo',
      );
    }
    const partido = await this.buscarPartido(partidoId);
    this.validarEnJuego(partido);
  }

  // ---------------------------------------------------------------------------------------------
  // Reglas (401 y 400)
  // ---------------------------------------------------------------------------------------------

  // Regla: la clave del encabezado X-Simulador-Key debe ser igual a SIMULADOR_API_KEY (.env).
  // Si la variable no está configurada, nadie pasa (nunca se acepta "sin clave").
  private validarClave(clave: string | undefined): void {
    const claveEsperada = this.configService.get<string>('SIMULADOR_API_KEY');
    if (!claveEsperada || !clave || clave !== claveEsperada) {
      throw new ApplicationException(
        ErrorCase.UNAUTHORIZED,
        'Clave del simulador inválida o ausente (encabezado X-Simulador-Key)',
      );
    }
  }

  // Regla: solo se sigue un partido EN_JUEGO (15.6).
  private validarEnJuego(partido: Partido): void {
    if (partido.estado !== EstadoPartido.EN_JUEGO) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        `Solo se registran posiciones de un partido EN_JUEGO; este partido está ${partido.estado}`,
      );
    }
  }

  // Regla: una posición PELOTA no lleva jugadorId.
  private validarPelotasSinJugador(items: PosicionItemDto[]): void {
    for (const item of items) {
      const traeJugador = item.jugadorId !== undefined && item.jugadorId !== null;
      if (item.tipo === TipoPosicion.PELOTA && traeJugador) {
        throw new ApplicationException(
          ErrorCase.INVALID_OPERATION,
          'Una posición de tipo PELOTA no puede llevar jugadorId',
        );
      }
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Consultas y armado de respuestas
  // ---------------------------------------------------------------------------------------------

  private idsDeJugadores(items: PosicionItemDto[]): number[] {
    const ids: number[] = [];
    for (const item of items) {
      if (item.tipo === TipoPosicion.JUGADOR && item.jugadorId !== undefined) {
        ids.push(item.jugadorId);
      }
    }
    return ids;
  }

  // jugadorId → equipoId con UNA consulta: contratos ACTIVOS con el local O el visitante
  // (un arreglo en "where" = OR, como en AnotacionService.validarJugadorDelPartido).
  // Si un jugador no sale en el Map, no tiene contrato activo con ninguno de los dos equipos.
  private async equipoPorJugador(
    partido: Partido,
    jugadorIds: number[],
  ): Promise<Map<number, number>> {
    const equipoPorJugador = new Map<number, number>();
    if (jugadorIds.length === 0) {
      return equipoPorJugador; // sin jugadores no hay nada que buscar
    }

    const contratos = await this.equipoJugadorRepository.find({
      where: [
        {
          jugador: { id: In(jugadorIds) },
          equipo: { id: partido.equipoLocal.id },
          activo: true,
        },
        {
          jugador: { id: In(jugadorIds) },
          equipo: { id: partido.equipoVisitante.id },
          activo: true,
        },
      ],
      relations: { jugador: true, equipo: true },
      order: { fechaInicio: 'DESC', id: 'DESC' }, // el contrato más reciente primero
    });
    for (const contrato of contratos) {
      if (!equipoPorJugador.has(contrato.jugador.id)) {
        equipoPorJugador.set(contrato.jugador.id, contrato.equipo.id);
      }
    }
    return equipoPorJugador;
  }

  // Una fila + el Map de equipos → PosicionResponse. La pelota no tiene jugador ni equipo (null).
  private aResponse(
    posicion: PosicionEspacial,
    partidoId: number,
    equipoPorJugador: Map<number, number>,
  ): PosicionResponseDto {
    let equipoId: number | null = null;
    if (posicion.jugador) {
      equipoId = equipoPorJugador.get(posicion.jugador.id) ?? null;
    }
    return SeguimientoMapper.aPosicionResponse(posicion, partidoId, equipoId);
  }

  // findOne devuelve null (no lanza) → el 404 lo lanzamos nosotros. Trae lo que piden el mapper
  // y las reglas: los dos equipos y, por fase → torneo, el deporte.
  private async buscarPartido(id: number): Promise<Partido> {
    const partido = await this.partidoRepository.findOne({
      where: { id },
      relations: {
        fase: { torneo: { deporte: true } },
        equipoLocal: true,
        equipoVisitante: true,
      },
    });
    if (!partido) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe el partido con id ${id}`,
      );
    }
    return partido;
  }
}
