import { problemaDaSenha } from '@festival-de-verao/shared-types';
import { registerDecorator, ValidationOptions } from 'class-validator';

/** Senha nova: a mesma regra do site (`problemaDaSenha`), com a mensagem certa de cada caso. */
export function SenhaForte(opcoes?: ValidationOptions): PropertyDecorator {
  return (alvo, propriedade) => {
    registerDecorator({
      name: 'senhaForte',
      target: alvo.constructor,
      propertyName: propriedade as string,
      options: opcoes,
      validator: {
        validate: (valor: unknown) => typeof valor === 'string' && problemaDaSenha(valor) === null,
        defaultMessage: (args) =>
          typeof args?.value === 'string'
            ? (problemaDaSenha(args.value) ?? '')
            : 'Informe uma senha em formato de texto.',
      },
    });
  };
}
