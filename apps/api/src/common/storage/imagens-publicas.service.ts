import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';

const LIMITE_FOTO_BYTES = 5 * 1024 * 1024;
const LARGURA_MAXIMA = 1920;
const LARGURA_MINIATURA = 640;
const NOME_VALIDO = /^[0-9a-f-]{36}\.webp$/;
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function ehImagemReal(buffer: Buffer): boolean {
  const jpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const png = buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE);
  const webp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  return jpeg || png || webp;
}

@Injectable()
export class ImagensPublicasService {
  private readonly logger = new Logger(ImagensPublicasService.name);
  private readonly baseDir: string;
  private readonly urlBase: string;

  constructor(config: ConfigService) {
    const pasta = (
      config.get<string>('PUBLIC_STORAGE_PATH') || './storage/publico'
    ).trim();
    this.baseDir = path.resolve(process.cwd(), pasta);
    this.urlBase = (
      config.get<string>('PUBLIC_FILES_URL') || '/arquivos/publicos'
    )
      .trim()
      .replace(/\/+$/, '');
  }

  async salvar(buffer: Buffer): Promise<string> {
    return this.gravar(await this.converter(buffer, LARGURA_MAXIMA));
  }

  /** Foto da galeria: a grande (1920 px) e a miniatura da grade (640 px), cada uma com o seu nome. */
  async salvarComMiniatura(buffer: Buffer): Promise<{ arquivo: string; miniatura: string }> {
    const [grande, pequena] = [
      await this.converter(buffer, LARGURA_MAXIMA),
      await this.converter(buffer, LARGURA_MINIATURA),
    ];
    const arquivo = await this.gravar(grande);
    try {
      return { arquivo, miniatura: await this.gravar(pequena) };
    } catch (erro) {
      await this.excluir(arquivo);
      throw erro;
    }
  }

  private async converter(buffer: Buffer, largura: number): Promise<Buffer> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('O arquivo está vazio.');
    }
    if (buffer.length > LIMITE_FOTO_BYTES) {
      throw new PayloadTooLargeException(
        'A foto passa de 5 MB. Reduza o tamanho e tente de novo.',
      );
    }
    if (!ehImagemReal(buffer)) {
      throw new BadRequestException('Envie uma foto em JPG, PNG ou WebP.');
    }
    try {
      return await sharp(buffer)
        .rotate()
        .resize({ width: largura, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Envie uma foto em JPG, PNG ou WebP.');
    }
  }

  private async gravar(saida: Buffer): Promise<string> {
    await fs.promises.mkdir(this.baseDir, { recursive: true });
    const nome = `${crypto.randomUUID()}.webp`;
    await fs.promises.writeFile(path.join(this.baseDir, nome), saida);
    return nome;
  }

  async excluir(nome: string | null): Promise<void> {
    if (!nome || !NOME_VALIDO.test(nome)) return;
    try {
      await fs.promises.unlink(path.join(this.baseDir, nome));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn(
          `Falha ao excluir imagem pública (${nome}): ${(err as Error).message}`,
        );
      }
    }
  }

  url(nome: string | null): string | null {
    return nome ? `${this.urlBase}/${nome}` : null;
  }

  abrir(nome: string): fs.ReadStream {
    if (!NOME_VALIDO.test(nome)) {
      throw new NotFoundException('Arquivo não encontrado.');
    }
    const caminho = path.join(this.baseDir, nome);
    if (!fs.existsSync(caminho)) {
      throw new NotFoundException('Arquivo não encontrado.');
    }
    return fs.createReadStream(caminho);
  }
}
