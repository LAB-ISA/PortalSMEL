import { conferirVariaveisDeProducao } from './ambiente-producao.util';

describe('conferirVariaveisDeProducao', () => {
  it('recusa MAIL_CAPTURA_ARQUIVO em produção (os e-mails iriam para um arquivo em vez de sair)', () => {
    expect(() =>
      conferirVariaveisDeProducao({ NODE_ENV: 'production', MAIL_CAPTURA_ARQUIVO: '/tmp/emails.jsonl' }),
    ).toThrow(/MAIL_CAPTURA_ARQUIVO/);
  });

  it('recusa THROTTLE_LIMIT em produção (afrouxaria o limite de tentativas)', () => {
    expect(() => conferirVariaveisDeProducao({ NODE_ENV: 'production', THROTTLE_LIMIT: '2000' })).toThrow(
      /THROTTLE_LIMIT/,
    );
  });

  it('cita as duas quando as duas estão preenchidas', () => {
    expect(() =>
      conferirVariaveisDeProducao({ NODE_ENV: 'production', MAIL_CAPTURA_ARQUIVO: 'x', THROTTLE_LIMIT: '9' }),
    ).toThrow(/MAIL_CAPTURA_ARQUIVO.*THROTTLE_LIMIT/);
  });

  it('aceita produção com as variáveis vazias ou só com espaços', () => {
    expect(() =>
      conferirVariaveisDeProducao({ NODE_ENV: 'production', MAIL_CAPTURA_ARQUIVO: '  ', THROTTLE_LIMIT: '' }),
    ).not.toThrow();
  });

  it('não mexe em desenvolvimento nem nos testes', () => {
    expect(() =>
      conferirVariaveisDeProducao({ NODE_ENV: 'test', MAIL_CAPTURA_ARQUIVO: 'x', THROTTLE_LIMIT: '2000' }),
    ).not.toThrow();
    expect(() => conferirVariaveisDeProducao({ NODE_ENV: 'development', THROTTLE_LIMIT: '2000' })).not.toThrow();
  });
});
