import { ValidationError } from '@nestjs/common';
import { criarExcecaoValidacaoPt } from './validation-exception.factory';

describe('validation-exception.factory', () => {
  it('traduz campos desconhecidos (forbidNonWhitelisted) e extrai erros aninhados', () => {
    const erros: ValidationError[] = [
      {
        property: 'role',
        constraints: {
          whitelistValidation: 'property role should not exist',
        },
      },
      {
        property: 'integrantes',
        children: [
          {
            property: '0',
            children: [
              {
                property: 'campoExtra',
                constraints: {
                  whitelistValidation:
                    'each value in nested property campoExtra should not exist',
                },
              },
              {
                property: 'cpf',
                constraints: {
                  isNotEmpty: 'CPF do integrante é obrigatório.',
                },
              },
            ],
          },
        ],
      },
    ];

    const excecao = criarExcecaoValidacaoPt(erros);
    expect(excecao.getResponse()).toEqual({
      message: [
        'O campo "role" não é permitido.',
        'O campo "campoExtra" não é permitido.',
        'CPF do integrante é obrigatório.',
      ],
      error: 'Bad Request',
      statusCode: 400,
    });
  });

  it('retorna string direta quando há apenas um erro e fallback quando lista está vazia', () => {
    const unico = criarExcecaoValidacaoPt([
      {
        property: 'email',
        constraints: { isEmail: 'Informe um e-mail válido.' },
      },
    ]);
    expect(unico.getResponse()).toEqual({
      message: 'Informe um e-mail válido.',
      error: 'Bad Request',
      statusCode: 400,
    });

    const vazio = criarExcecaoValidacaoPt([]);
    expect(vazio.getResponse()).toEqual({
      message:
        'Dados inválidos. Confira os campos preenchidos e tente novamente.',
      error: 'Bad Request',
      statusCode: 400,
    });
  });
});
