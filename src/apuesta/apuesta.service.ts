import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CorreoService } from '../common/notificacion/correo.service';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { UsuarioToken } from '../common/seguridad/usuario-token';
import { MetodoPagoAficionado } from '../pago/entities/metodo-pago-aficionado.entity';
import { AficionadoPagoService } from '../pago/services/aficionado-pago.service';
import { Partido } from '../partido/entities/partido.entity';
import { EstadoPartido } from '../partido/entities/estado-partido.enum';
import { ApuestaResponseDto } from './dto/apuesta-response.dto';
import { CrearApuestaDto } from './dto/crear-apuesta.dto';
import { CrearCuotaPartidoDto } from './dto/crear-cuota-partido.dto';
import { FiltrosApuestaDto } from './dto/filtros-apuesta.dto';
import { LiquidacionApuestaResponseDto } from './dto/liquidacion-apuesta-response.dto';
import { PartidoDisponibleApuestaResponseDto } from './dto/partido-disponible-apuesta-response.dto';
import { Apuesta } from './entities/apuesta.entity';
import { CuotaPartido } from './entities/cuota-partido.entity';
import { EstadoApuesta } from './entities/estado-apuesta.enum';
import { ApuestaMapper } from './mappers/apuesta.mapper';
import { liquidarApuesta } from './utils/liquidacion-apuesta';

@Injectable()
export class ApuestaService {
  constructor(
    @InjectRepository(Apuesta)
    private readonly apuestaRepository: Repository<Apuesta>,
    @InjectRepository(CuotaPartido)
    private readonly cuotaRepository: Repository<CuotaPartido>,
    @InjectRepository(Partido)
    private readonly partidoRepository: Repository<Partido>,
    @InjectRepository(MetodoPagoAficionado)
    private readonly metodoAficionadoRepository: Repository<MetodoPagoAficionado>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly aficionadoService: AficionadoPagoService,
    private readonly correoService: CorreoService,
    private readonly configService: ConfigService,
  ) {}

  async actualizarCuotas(
    partidoId: number,
    dto: CrearCuotaPartidoDto,
  ) {
    const partido = await this.buscarPartido(partidoId);
    if (partido.estado !== EstadoPartido.PROGRAMADO) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'Las cuotas solo se pueden crear o cambiar mientras el partido está PROGRAMADO',
      );
    }

    let cuotas = await this.cuotaRepository.findOne({
      where: { partido: { id: partidoId } },
      relations: { partido: true },
    });
    if (!cuotas) {
      cuotas = this.cuotaRepository.create({ partido });
    }
    cuotas.cuotaLocal = dto.cuotaLocal.toFixed(2);
    cuotas.cuotaEmpate = dto.cuotaEmpate.toFixed(2);
    cuotas.cuotaVisitante = dto.cuotaVisitante.toFixed(2);
    cuotas.apuestasAbiertas = dto.apuestasAbiertas;
    return ApuestaMapper.aCuota(await this.cuotaRepository.save(cuotas));
  }

  async listarPartidosDisponibles(): Promise<
    PartidoDisponibleApuestaResponseDto[]
  > {
    const cuotas = await this.cuotaRepository.find({
      where: {
        apuestasAbiertas: true,
        partido: { estado: EstadoPartido.PROGRAMADO },
      },
      relations: {
        partido: {
          equipoLocal: true,
          equipoVisitante: true,
        },
      },
      order: { partido: { fechaHora: 'ASC' } },
    });
    return cuotas
      .filter((cuota) => this.esFuturo(cuota.partido.fechaHora))
      .map((cuota) => ({
        partido: ApuestaMapper.partidoResumen(cuota.partido),
        cuotas: {
          cuotaLocal: Number(cuota.cuotaLocal),
          cuotaEmpate: Number(cuota.cuotaEmpate),
          cuotaVisitante: Number(cuota.cuotaVisitante),
          apuestasAbiertas: cuota.apuestasAbiertas,
        },
      }));
  }

  async crear(
    usuario: UsuarioToken | undefined,
    dto: CrearApuestaDto,
  ): Promise<ApuestaResponseDto> {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const minimo = this.limite('APUESTA_MINIMA', 1000);
    const maximo = this.limite('APUESTA_MAXIMA', 1000000);
    if (dto.valor < minimo || dto.valor > maximo) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        `El valor de la apuesta debe estar entre ${minimo} y ${maximo}`,
      );
    }

    const partido = await this.buscarPartido(dto.partidoId);
    this.validarPartidoApostable(partido);

    const cuotas = await this.cuotaRepository.findOne({
      where: { partido: { id: partido.id }, apuestasAbiertas: true },
      relations: { partido: true },
    });
    if (!cuotas) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El partido no tiene cuotas activas para apostar',
      );
    }

    const metodoPago = await this.metodoAficionadoRepository.findOne({
      where: {
        id: dto.metodoPagoId,
        aficionadoId: aficionado.id,
        activo: true,
      },
      relations: { metodoPago: true },
    });
    if (!metodoPago) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        'No existe un método de pago activo asociado a su perfil',
      );
    }

    const cuota = this.cuotaParaSeleccion(cuotas, dto.seleccion);
    const apuesta = await this.apuestaRepository.save(
      this.apuestaRepository.create({
        aficionadoId: aficionado.id,
        partido,
        metodoPagoAficionado: metodoPago,
        seleccion: dto.seleccion,
        valor: dto.valor.toFixed(2),
        cuota,
        estado: EstadoApuesta.PENDIENTE,
        valorPagado: null,
        fechaLiquidacion: null,
      }),
    );

    this.correoService.enviar(
      [aficionado.correo],
      `Apuesta registrada: ${partido.equipoLocal.nombre} vs ${partido.equipoVisitante.nombre}`,
      `<p>Tu apuesta fue registrada.</p><p>Selección: ${dto.seleccion}<br>Valor: ${dto.valor.toFixed(2)}<br>Cuota: ${cuota}</p>`,
    );
    return ApuestaMapper.aRespuesta(apuesta, partido);
  }

  async listarMisApuestas(
    usuario: UsuarioToken | undefined,
    filtros: FiltrosApuestaDto,
  ): Promise<ApuestaResponseDto[]> {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const apuestas = await this.apuestaRepository.find({
      where: {
        aficionadoId: aficionado.id,
        ...(filtros.estado === undefined ? {} : { estado: filtros.estado }),
      },
      relations: {
        partido: { equipoLocal: true, equipoVisitante: true },
        metodoPagoAficionado: true,
      },
      order: { fechaApuesta: 'DESC' },
    });
    return apuestas.map((apuesta) => ApuestaMapper.aRespuesta(apuesta));
  }

  async cancelar(
    usuario: UsuarioToken | undefined,
    apuestaId: number,
  ): Promise<ApuestaResponseDto> {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const apuesta = await this.apuestaRepository.findOne({
      where: { id: apuestaId, aficionadoId: aficionado.id },
      relations: {
        partido: { equipoLocal: true, equipoVisitante: true },
        metodoPagoAficionado: true,
      },
    });
    if (!apuesta) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe la apuesta con id ${apuestaId}`,
      );
    }
    if (
      apuesta.estado !== EstadoApuesta.PENDIENTE ||
      apuesta.partido.estado !== EstadoPartido.PROGRAMADO ||
      !this.esFuturo(apuesta.partido.fechaHora)
    ) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'Solo puede cancelar una apuesta pendiente antes del inicio del partido',
      );
    }

    apuesta.estado = EstadoApuesta.CANCELADA;
    apuesta.valorPagado = '0.00';
    apuesta.fechaLiquidacion = new Date();
    return ApuestaMapper.aRespuesta(await this.apuestaRepository.save(apuesta));
  }

  async listarPorPartido(partidoId: number): Promise<ApuestaResponseDto[]> {
    await this.buscarPartido(partidoId);
    const apuestas = await this.apuestaRepository.find({
      where: { partido: { id: partidoId } },
      relations: {
        partido: { equipoLocal: true, equipoVisitante: true },
        metodoPagoAficionado: true,
      },
      order: { fechaApuesta: 'ASC' },
    });
    return apuestas.map((apuesta) => ApuestaMapper.aRespuesta(apuesta));
  }

  async liquidar(partidoId: number): Promise<LiquidacionApuestaResponseDto> {
    const partido = await this.buscarPartido(partidoId);
    if (
      partido.estado !== EstadoPartido.CANCELADO &&
      (partido.estado !== EstadoPartido.FINALIZADO ||
        partido.marcadorLocal === null ||
        partido.marcadorVisitante === null)
    ) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El partido debe estar FINALIZADO con resultado oficial o CANCELADO',
      );
    }

    const pendientes = await this.apuestaRepository.find({
      where: {
        partido: { id: partidoId },
        estado: EstadoApuesta.PENDIENTE,
      },
    });
    const perfiles = new Map<
      number,
      Awaited<ReturnType<AficionadoPagoService['buscarPorId']>>
    >();
    for (const aficionadoId of new Set(
      pendientes.map((apuesta) => apuesta.aficionadoId),
    )) {
      perfiles.set(
        aficionadoId,
        await this.aficionadoService.buscarPorId(aficionadoId),
      );
    }

    const resultados = await this.dataSource.transaction(async (manager) => {
      const apuestas = await manager.getRepository(Apuesta).find({
        where: {
          partido: { id: partidoId },
          estado: EstadoApuesta.PENDIENTE,
        },
        lock: { mode: 'pessimistic_write' },
      });
      const liquidadas: {
        apuesta: Apuesta;
        estado: EstadoApuesta;
        valorPagado: string;
      }[] = [];

      for (const apuesta of apuestas) {
        const resultado = liquidarApuesta(
          partido.estado,
          partido.marcadorLocal,
          partido.marcadorVisitante,
          apuesta.seleccion,
          apuesta.valor,
          apuesta.cuota,
        );
        const actualizacion = await manager.getRepository(Apuesta).update(
          { id: apuesta.id, estado: EstadoApuesta.PENDIENTE },
          {
            estado: resultado.estado,
            valorPagado: resultado.valorPagado,
            fechaLiquidacion: new Date(),
          },
        );
        if (actualizacion.affected === 1) {
          liquidadas.push({
            apuesta,
            estado: resultado.estado,
            valorPagado: resultado.valorPagado,
          });
        }
      }
      return liquidadas;
    });

    const resumen: LiquidacionApuestaResponseDto = {
      liquidadas: resultados.length,
      ganadas: 0,
      perdidas: 0,
      anuladas: 0,
    };
    for (const { apuesta, estado, valorPagado } of resultados) {
      if (estado === EstadoApuesta.GANADA) resumen.ganadas += 1;
      if (estado === EstadoApuesta.PERDIDA) resumen.perdidas += 1;
      if (estado === EstadoApuesta.ANULADA) resumen.anuladas += 1;

      const perfil = perfiles.get(apuesta.aficionadoId);
      if (!perfil) continue;
      const local = partido.equipoLocal.nombre;
      const visitante = partido.equipoVisitante.nombre;
      this.correoService.enviar(
        [perfil.correo],
        `Tu apuesta quedó ${estado}`,
        `<p>Tu apuesta para ${this.html(local)} vs ${this.html(visitante)} quedó ${estado}.</p><p>Valor pagado o devuelto: ${valorPagado}</p>`,
      );
    }
    return resumen;
  }

  private async buscarPartido(id: number): Promise<Partido> {
    const partido = await this.partidoRepository.findOne({
      where: { id },
      relations: {
        fase: { torneo: true },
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

  private validarPartidoApostable(partido: Partido): void {
    if (
      partido.estado !== EstadoPartido.PROGRAMADO ||
      !this.esFuturo(partido.fechaHora)
    ) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El partido ya inició o no está PROGRAMADO para recibir apuestas',
      );
    }
  }

  private cuotaParaSeleccion(
    cuotas: CuotaPartido,
    seleccion: CrearApuestaDto['seleccion'],
  ): string {
    switch (seleccion) {
      case 'LOCAL':
        return cuotas.cuotaLocal;
      case 'EMPATE':
        return cuotas.cuotaEmpate;
      case 'VISITANTE':
        return cuotas.cuotaVisitante;
      default:
        throw new ApplicationException(
          ErrorCase.INVALID_OPERATION,
          'La selección de la apuesta no es válida',
        );
    }
  }

  private esFuturo(fechaHora: Date): boolean {
    return new Date(fechaHora).getTime() > Date.now();
  }

  private limite(variable: string, predeterminado: number): number {
    const valor = Number(this.configService.get<string>(variable, String(predeterminado)));
    if (!Number.isFinite(valor) || valor < 0) {
      throw new Error(`La variable ${variable} debe contener un número válido`);
    }
    return valor;
  }

  private html(texto: string): string {
    return texto
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
