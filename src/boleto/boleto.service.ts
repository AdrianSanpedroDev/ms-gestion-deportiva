import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { CorreoService } from '../common/notificacion/correo.service';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { UsuarioToken } from '../common/seguridad/usuario-token';
import { MetodoPagoAficionado } from '../pago/entities/metodo-pago-aficionado.entity';
import { AficionadoPagoService } from '../pago/services/aficionado-pago.service';
import { Partido } from '../partido/entities/partido.entity';
import { EstadoPartido } from '../partido/entities/estado-partido.enum';
import { BoletoResponseDto } from './dto/boleto-response.dto';
import { CompraBoletoResponseDto } from './dto/compra-boleto-response.dto';
import { CrearBoletoDto } from './dto/crear-boleto.dto';
import { EpaycoConfirmacionDto } from './dto/epayco-confirmacion.dto';
import { LocalidadDisponibleResponseDto } from './dto/localidad-disponible-response.dto';
import { Boleto } from './entities/boleto.entity';
import { EstadoBoleto } from './entities/estado-boleto.enum';
import { EpaycoClient } from './epayco-client';
import { BoletoMapper } from './mappers/boleto.mapper';
import { BoletoRepository, LocalidadPago } from './repositories/boleto.repository';

@Injectable()
export class BoletoService {
  constructor(
    @InjectRepository(Boleto)
    private readonly boletoRepository: Repository<Boleto>,
    @InjectRepository(Partido)
    private readonly partidoRepository: Repository<Partido>,
    @InjectRepository(MetodoPagoAficionado)
    private readonly metodoAficionadoRepository: Repository<MetodoPagoAficionado>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly boletoDataRepository: BoletoRepository,
    private readonly aficionadoService: AficionadoPagoService,
    private readonly epaycoClient: EpaycoClient,
    private readonly correoService: CorreoService,
    private readonly configService: ConfigService,
  ) {}

  async listarPartidosDisponibles() {
    const partidos = await this.partidoRepository.find({
      where: { estado: EstadoPartido.PROGRAMADO },
      relations: { equipoLocal: true, equipoVisitante: true, escenario: true },
      order: { fechaHora: 'ASC' },
    });
    const disponibles = [];
    for (const partido of partidos) {
      if (!this.partidoEnVenta(partido) || !partido.escenario) continue;
      if (!(await this.boletoDataRepository.escenarioActivo(partido.escenario.id))) {
        continue;
      }
      const localidades =
        await this.boletoDataRepository.listarLocalidadesActivas(
          partido.id,
          partido.escenario.id,
        );
      if (localidades.some((localidad) => this.disponibles(localidad) > 0)) {
        disponibles.push(BoletoMapper.partidoResumen(partido));
      }
    }
    return disponibles;
  }

  async listarLocalidadesDisponibles(
    partidoId: number,
  ): Promise<LocalidadDisponibleResponseDto[]> {
    const partido = await this.buscarPartido(partidoId);
    this.validarPartidoEnVenta(partido);
    if (!partido.escenario) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El partido no tiene un escenario asignado',
      );
    }
    if (!(await this.boletoDataRepository.escenarioActivo(partido.escenario.id))) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El escenario del partido está inactivo',
      );
    }

    const localidades =
      await this.boletoDataRepository.listarLocalidadesActivas(
        partido.id,
        partido.escenario.id,
      );
    return localidades
      .map((localidad) => {
        const capacidad = Number(localidad.capacidad);
        const vendidos = Number(localidad.vendidos);
        return {
          localidad: { id: Number(localidad.id), nombre: localidad.nombre },
          precio: Number(localidad.precio),
          capacidad,
          vendidos,
          disponibles: Math.max(capacidad - vendidos, 0),
        };
      })
      .filter((localidad) => localidad.disponibles > 0);
  }

  async comprar(
    usuario: UsuarioToken | undefined,
    dto: CrearBoletoDto,
  ): Promise<CompraBoletoResponseDto> {
    const aficionado = await this.aficionadoService.requerido(usuario);
    this.validarConfiguracionCheckout();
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

    const compra = await this.dataSource.transaction(async (manager) => {
      const partido = await manager.getRepository(Partido).findOne({
        where: { id: dto.partidoId },
        relations: {
          equipoLocal: true,
          equipoVisitante: true,
          escenario: true,
        },
      });
      if (!partido) {
        throw new ApplicationException(
          ErrorCase.NOT_FOUND,
          `No existe el partido con id ${dto.partidoId}`,
        );
      }
      this.validarPartidoEnVenta(partido);
      if (!partido.escenario) {
        throw new ApplicationException(
          ErrorCase.INVALID_OPERATION,
          'El partido no tiene un escenario asignado',
        );
      }
      if (
        !(await this.boletoDataRepository.escenarioActivo(
          partido.escenario.id,
          manager,
        ))
      ) {
        throw new ApplicationException(
          ErrorCase.INVALID_OPERATION,
          'El escenario del partido está inactivo',
        );
      }

      const localidad = await this.boletoDataRepository.buscarLocalidad(
        dto.localidadId,
        manager,
        true,
      );
      this.validarLocalidad(localidad, partido.escenario.id);

      const vendidos = await manager.getRepository(Boleto).count({
        where: {
          partido: { id: partido.id },
          localidadId: dto.localidadId,
          estado: In([EstadoBoleto.PENDIENTE_PAGO, EstadoBoleto.PAGADO]),
        },
      });
      const capacidad = Number(localidad.capacidad);
      if (vendidos >= capacidad) {
        throw new ApplicationException(
          ErrorCase.INVALID_OPERATION,
          'La localidad está agotada',
        );
      }

      const repositorio = manager.getRepository(Boleto);
      const boleto = await repositorio.save(
        repositorio.create({
          aficionadoId: aficionado.id,
          partido,
          localidadId: dto.localidadId,
          metodoPagoAficionado: metodoPago,
          valor: Number(localidad.precio).toFixed(2),
          estado: EstadoBoleto.PENDIENTE_PAGO,
          referencia: `TMP-${randomUUID()}`,
          refPayco: null,
          codigoRespuesta: null,
          fechaPago: null,
        }),
      );
      boleto.referencia = `BOL-${boleto.id}-${Math.floor(Date.now() / 1000)}`;
      await repositorio.save(boleto);
      return { boleto, partido, localidad };
    });

    return {
      boleto: {
        id: compra.boleto.id,
        estado: compra.boleto.estado,
        valor: Number(compra.boleto.valor),
        referencia: compra.boleto.referencia,
      },
      epayco: this.configuracionCheckout(compra),
    };
  }

  async listarMisBoletos(
    usuario: UsuarioToken | undefined,
  ): Promise<BoletoResponseDto[]> {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const boletos = await this.boletoRepository.find({
      where: { aficionadoId: aficionado.id },
      relations: {
        partido: { equipoLocal: true, equipoVisitante: true },
        metodoPagoAficionado: true,
      },
      order: { fechaCompra: 'DESC' },
    });
    return Promise.all(
      boletos.map((boleto) =>
        this.mapearBoleto(boleto, aficionado),
      ),
    );
  }

  async obtenerMiBoleto(
    usuario: UsuarioToken | undefined,
    id: number,
  ): Promise<BoletoResponseDto> {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const boleto = await this.boletoRepository.findOne({
      where: { id, aficionadoId: aficionado.id },
      relations: {
        partido: { equipoLocal: true, equipoVisitante: true },
        metodoPagoAficionado: true,
      },
    });
    if (!boleto) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe el boleto con id ${id}`,
      );
    }
    return this.mapearBoleto(boleto, aficionado);
  }

  async listarPorPartido(partidoId: number): Promise<BoletoResponseDto[]> {
    await this.buscarPartido(partidoId);
    const boletos = await this.boletoRepository.find({
      where: { partido: { id: partidoId } },
      relations: {
        partido: { equipoLocal: true, equipoVisitante: true },
        metodoPagoAficionado: true,
      },
      order: { fechaCompra: 'ASC' },
    });
    const respuestas: BoletoResponseDto[] = [];
    for (const boleto of boletos) {
      const aficionado = await this.aficionadoService.buscarPorId(
        boleto.aficionadoId,
      );
      const localidad = await this.boletoDataRepository.buscarLocalidad(
        boleto.localidadId,
      );
      if (aficionado && localidad) {
        respuestas.push(
          BoletoMapper.aRespuesta(boleto, localidad, aficionado),
        );
      }
    }
    return respuestas;
  }

  async confirmarPago(
    dto: EpaycoConfirmacionDto,
  ): Promise<{ recibido: true }> {
    const referencia = dto['x_ref_payco'];
    const factura = dto['x_id_invoice'];
    const transaccion = dto['x_transaction_id'];
    const monto = dto['x_amount'];
    const moneda = dto['x_currency_code'];
    const firma = dto['x_signature'];

    if (
      !this.epaycoClient.validarFirma(
        {
          referencia,
          idTransaccion: transaccion,
          valor: monto,
          moneda,
        },
        firma,
      )
    ) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'La firma de confirmación de ePayco no es válida',
      );
    }
    if (moneda.toLowerCase() !== 'cop') {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'La moneda de la transacción debe ser COP',
      );
    }

    const boleto = await this.boletoRepository.findOne({
      where: { referencia: factura },
      relations: {
        partido: { equipoLocal: true, equipoVisitante: true },
      },
    });
    if (!boleto) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe un boleto para la factura ${factura}`,
      );
    }
    if (this.centavos(monto) !== this.centavos(boleto.valor)) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El valor confirmado por ePayco no coincide con el boleto',
      );
    }
    if (dto['x_cod_response'] === 3) return { recibido: true };
    if (![1, 2, 4].includes(dto['x_cod_response'])) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El código de respuesta de ePayco no es válido',
      );
    }
    if (boleto.estado === EstadoBoleto.PAGADO) return { recibido: true };
    if (boleto.estado !== EstadoBoleto.PENDIENTE_PAGO) {
      return { recibido: true };
    }

    const perfil = await this.aficionadoService.buscarPorId(
      boleto.aficionadoId,
    );
    const aceptado = dto['x_cod_response'] === 1;
    const actualizacion = await this.boletoRepository.update(
      { id: boleto.id, estado: EstadoBoleto.PENDIENTE_PAGO },
      {
        estado: aceptado ? EstadoBoleto.PAGADO : EstadoBoleto.RECHAZADO,
        refPayco: referencia,
        codigoRespuesta: dto['x_cod_response'],
        fechaPago: aceptado ? new Date() : null,
      },
    );
    if (actualizacion.affected !== 1) return { recibido: true };

    if (aceptado && perfil) {
      this.correoService.enviar(
        [perfil.correo],
        `Tu entrada para ${boleto.partido.equipoLocal.nombre} vs ${boleto.partido.equipoVisitante.nombre}`,
        `<p>El pago de tu entrada fue confirmado.</p><p>Referencia ePayco: ${this.html(referencia)}</p>`,
      );
    }
    return { recibido: true };
  }

  private async mapearBoleto(
    boleto: Boleto,
    aficionado: NonNullable<
      Awaited<ReturnType<AficionadoPagoService['buscarPorId']>>
    >,
  ): Promise<BoletoResponseDto> {
    const localidad = await this.boletoDataRepository.buscarLocalidad(
      boleto.localidadId,
    );
    if (!localidad) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe la localidad asociada al boleto ${boleto.id}`,
      );
    }
    return BoletoMapper.aRespuesta(boleto, localidad, aficionado);
  }

  private async buscarPartido(id: number): Promise<Partido> {
    const partido = await this.partidoRepository.findOne({
      where: { id },
      relations: {
        fase: { torneo: true },
        equipoLocal: true,
        equipoVisitante: true,
        escenario: true,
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

  private validarPartidoEnVenta(partido: Partido): void {
    if (!this.partidoEnVenta(partido)) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'La venta requiere un partido PROGRAMADO cuya fecha y hora sea futura',
      );
    }
  }

  private partidoEnVenta(partido: Partido): boolean {
    return (
      partido.estado === EstadoPartido.PROGRAMADO &&
      new Date(partido.fechaHora).getTime() > Date.now()
    );
  }

  private validarLocalidad(
    localidad: LocalidadPago | null,
    escenarioId: number,
  ): asserts localidad is LocalidadPago {
    if (!localidad || !Number(localidad.activo)) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        'No existe una localidad activa con ese id',
      );
    }
    if (Number(localidad.escenarioId) !== escenarioId) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'La localidad no pertenece al escenario del partido',
      );
    }
  }

  private disponibles(
    localidad: { capacidad: number | string; vendidos: number | string },
  ): number {
    return Math.max(
      Number(localidad.capacidad) - Number(localidad.vendidos),
      0,
    );
  }

  private validarConfiguracionCheckout(): void {
    const publicKey = this.configService.get<string>('EPAYCO_PUBLIC_KEY')?.trim();
    const publicUrl = this.configService
      .get<string>('PUBLIC_URL')
      ?.trim()
      .replace(/\/+$/, '');
    if (!publicKey || !publicUrl) {
      throw new Error(
        'EPAYCO_PUBLIC_KEY y PUBLIC_URL deben estar configuradas para comprar boletos',
      );
    }
  }

  private configuracionCheckout(compra: {
    boleto: Boleto;
    partido: Partido;
    localidad: LocalidadPago;
  }) {
    const publicKey = this.configService.get<string>('EPAYCO_PUBLIC_KEY')!.trim();
    const publicUrl = this.configService
      .get<string>('PUBLIC_URL')!
      .trim()
      .replace(/\/+$/, '');
    const frontendUrl = this.configService
      .get<string>('FRONTEND_URL', 'http://localhost:5173')
      .replace(/\/+$/, '');

    return {
      publicKey,
      test: this.configService.get<string>('EPAYCO_TEST', 'true') === 'true',
      invoice: compra.boleto.referencia,
      amount: Number(compra.boleto.valor).toString(),
      currency: 'cop',
      name: `Entrada ${compra.partido.equipoLocal.nombre} vs ${compra.partido.equipoVisitante.nombre}`,
      description: `Localidad ${compra.localidad.nombre}`,
      confirmation: `${publicUrl}/api/pagos/epayco/confirmacion`,
      response: `${frontendUrl}/pagos/respuesta`,
    };
  }

  private centavos(valor: number | string): bigint {
    const texto = String(valor);
    if (!/^\d+(?:\.\d{1,2})?$/.test(texto)) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El monto recibido no tiene un formato válido',
      );
    }
    const [entero, decimal = ''] = texto.split('.');
    return BigInt(entero) * 100n + BigInt(decimal.padEnd(2, '0'));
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
