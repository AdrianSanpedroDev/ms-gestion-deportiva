import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApplicationException } from '../common/errores/application.exception';
import { ErrorCase } from '../common/errores/error-case.enum';
import { UsuarioToken } from '../common/seguridad/usuario-token';
import { EstadoDto } from '../common/dto/estado.dto';
import { CrearMetodoPagoAficionadoDto } from './dto/crear-metodo-pago-aficionado.dto';
import { FiltrosMetodoPagoDto } from './dto/filtros-metodo-pago.dto';
import { MetodoPagoAficionado } from './entities/metodo-pago-aficionado.entity';
import { MetodoPago } from './entities/metodo-pago.entity';
import { MetodoPagoMapper } from './mappers/metodo-pago.mapper';
import { AficionadoPagoService } from './services/aficionado-pago.service';
import { PagoRepository } from './repositories/pago.repository';

@Injectable()
export class PagoService {
  constructor(
    @InjectRepository(MetodoPago)
    private readonly metodoPagoRepository: Repository<MetodoPago>,
    @InjectRepository(MetodoPagoAficionado)
    private readonly metodoAficionadoRepository: Repository<MetodoPagoAficionado>,
    private readonly aficionadoService: AficionadoPagoService,
    private readonly pagoRepository: PagoRepository,
  ) {}

  async listarCatalogo() {
    const metodos = await this.metodoPagoRepository.find({
      where: { activo: true },
      order: { id: 'ASC' },
    });
    return metodos.map((metodo) => MetodoPagoMapper.aCatalogo(metodo));
  }

  async listarMisMetodos(
    usuario: UsuarioToken | undefined,
    filtros: FiltrosMetodoPagoDto,
  ) {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const metodos = await this.metodoAficionadoRepository.find({
      where: {
        aficionado: { id: aficionado.id },
        ...(filtros.activo === undefined ? {} : { activo: filtros.activo }),
      },
      relations: { metodoPago: true },
      order: { id: 'ASC' },
    });
    return metodos.map((metodo) => MetodoPagoMapper.aAficionado(metodo));
  }

  async crear(
    usuario: UsuarioToken | undefined,
    dto: CrearMetodoPagoAficionadoDto,
  ) {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const metodoPago = await this.buscarMetodoPagoActivo(dto.metodoPagoId);
    this.validarDatosSegunTipo(metodoPago.codigo, dto);

    const metodo = await this.metodoAficionadoRepository.save(
      this.metodoAficionadoRepository.create({
        aficionado: { id: aficionado.id },
        metodoPago,
        alias: dto.alias,
        titular: dto.titular,
        ultimosDigitos: this.ultimosDigitos(metodoPago.codigo, dto),
        banco: this.banco(metodoPago.codigo, dto),
        telefono: this.telefono(metodoPago.codigo, dto),
        activo: true,
      }),
    );
    metodo.metodoPago = metodoPago;
    return MetodoPagoMapper.aAficionado(metodo);
  }

  async obtener(usuario: UsuarioToken | undefined, id: number) {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const metodo = await this.buscarPropio(id, aficionado.id);
    return MetodoPagoMapper.aAficionado(metodo);
  }

  async actualizar(
    usuario: UsuarioToken | undefined,
    id: number,
    dto: CrearMetodoPagoAficionadoDto,
  ) {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const actual = await this.buscarPropio(id, aficionado.id);
    const metodoPago = await this.buscarMetodoPagoActivo(dto.metodoPagoId);
    this.validarDatosSegunTipo(metodoPago.codigo, dto);

    actual.metodoPago = metodoPago;
    actual.alias = dto.alias;
    actual.titular = dto.titular;
    actual.ultimosDigitos = this.ultimosDigitos(metodoPago.codigo, dto);
    actual.banco = this.banco(metodoPago.codigo, dto);
    actual.telefono = this.telefono(metodoPago.codigo, dto);
    const actualizado = await this.metodoAficionadoRepository.save(actual);
    return MetodoPagoMapper.aAficionado(actualizado);
  }

  async cambiarEstado(
    usuario: UsuarioToken | undefined,
    id: number,
    dto: EstadoDto,
  ) {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const metodo = await this.buscarPropio(id, aficionado.id);
    metodo.activo = dto.activo;
    const actualizado = await this.metodoAficionadoRepository.save(metodo);
    return MetodoPagoMapper.aAficionado(actualizado);
  }

  async eliminar(usuario: UsuarioToken | undefined, id: number): Promise<void> {
    const aficionado = await this.aficionadoService.requerido(usuario);
    const metodo = await this.buscarPropio(id, aficionado.id);
    if (await this.pagoRepository.tieneOperaciones(metodo.id)) {
      throw new ApplicationException(
        ErrorCase.HAS_ASSOCIATIONS,
        'El método ya se usó en apuestas o boletos; desactívelo para conservar el historial',
      );
    }
    await this.metodoAficionadoRepository.remove(metodo);
  }

  async buscarPropio(
    id: number,
    aficionadoId: number,
  ): Promise<MetodoPagoAficionado> {
    const metodo = await this.metodoAficionadoRepository.findOne({
      where: { id, aficionado: { id: aficionadoId } },
      relations: { metodoPago: true },
    });
    if (!metodo) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe el método de pago con id ${id}`,
      );
    }
    return metodo;
  }

  async buscarMetodoPagoActivo(id: number): Promise<MetodoPago> {
    const metodo = await this.metodoPagoRepository.findOneBy({
      id,
      activo: true,
    });
    if (!metodo) {
      throw new ApplicationException(
        ErrorCase.NOT_FOUND,
        `No existe un método de pago activo con id ${id}`,
      );
    }
    return metodo;
  }

  private validarDatosSegunTipo(
    codigo: string,
    dto: CrearMetodoPagoAficionadoDto,
  ): void {
    if (
      (codigo === 'TARJETA_CREDITO' || codigo === 'TARJETA_DEBITO') &&
      !dto.ultimosDigitos
    ) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'Los últimos 4 dígitos son obligatorios para una tarjeta',
      );
    }
    if (codigo === 'PSE' && !dto.banco) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El banco es obligatorio para PSE',
      );
    }
    if (codigo === 'NEQUI' && !dto.telefono) {
      throw new ApplicationException(
        ErrorCase.INVALID_OPERATION,
        'El teléfono es obligatorio para Nequi',
      );
    }
  }

  private ultimosDigitos(
    codigo: string,
    dto: CrearMetodoPagoAficionadoDto,
  ): string | null {
    return codigo === 'TARJETA_CREDITO' || codigo === 'TARJETA_DEBITO'
      ? (dto.ultimosDigitos ?? null)
      : null;
  }

  private banco(
    codigo: string,
    dto: CrearMetodoPagoAficionadoDto,
  ): string | null {
    return codigo === 'PSE' ? (dto.banco ?? null) : null;
  }

  private telefono(
    codigo: string,
    dto: CrearMetodoPagoAficionadoDto,
  ): string | null {
    return codigo === 'NEQUI' ? (dto.telefono ?? null) : null;
  }
}
