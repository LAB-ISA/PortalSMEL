import { BadRequestException, ValidationError } from '@nestjs/common';

const REGEX_NON_WHITELISTED = /property\s+([^\s]+)\s+should not exist/i;

function traduzirMensagemConstraint(mensagem: string): string {
  const matchExtra = REGEX_NON_WHITELISTED.exec(mensagem);
  if (matchExtra) {
    return `O campo "${matchExtra[1]}" não é permitido.`;
  }
  return mensagem;
}

function extrairMensagens(erros: ValidationError[]): string[] {
  const resultado: string[] = [];

  for (const erro of erros) {
    if (erro.constraints) {
      for (const msg of Object.values(erro.constraints)) {
        resultado.push(traduzirMensagemConstraint(msg));
      }
    }
    if (erro.children && erro.children.length > 0) {
      resultado.push(...extrairMensagens(erro.children));
    }
  }

  return resultado;
}

export function criarExcecaoValidacaoPt(
  erros: ValidationError[],
): BadRequestException {
  const mensagens = extrairMensagens(erros);
  if (mensagens.length === 0) {
    return new BadRequestException(
      'Dados inválidos. Confira os campos preenchidos e tente novamente.',
    );
  }
  return new BadRequestException(
    mensagens.length === 1 ? mensagens[0] : mensagens,
  );
}
