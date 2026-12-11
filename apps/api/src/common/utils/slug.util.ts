import { BadRequestException } from '@nestjs/common';

/** Slug em minúsculas, sem acentos, com hífens, de no máximo `max` caracteres. */
export function gerarSlug(texto: string, max: number): string {
  const slug = texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');

  if (!slug) {
    throw new BadRequestException('Informe um nome ou slug válido.');
  }

  return slug;
}
