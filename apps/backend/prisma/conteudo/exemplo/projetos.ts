// Projetos de exemplo (copiados de apps/frontend/src/lib/dados.ts). Só para desenvolvimento e testes de tela.
import { DadosProjeto } from '../semear';

export const PROJETOS_EXEMPLO: DadosProjeto[] = [
  {
    slug: 'escolinha-de-surf',
    nome: 'Escolinha de Surf',
    resumo: 'Aulas de surf para crianças e adolescentes, com prancha e lycra fornecidas.',
    descricao:
      'A escolinha ensina desde a entrada no mar e a segurança na água até as primeiras manobras. As aulas acontecem pela manhã, com professores e guarda-vidas.',
    publico: 'Crianças e adolescentes de 7 a 17 anos',
    responsavel: 'Prof. André Lima',
    contatoWhatsapp: '5522999990001',
    icone: 'ondas',
    ativo: true,
    turmas: [
      { nome: 'Iniciantes (7 a 11 anos)', diasSemana: ['terça', 'quinta'], horario: '8h às 9h30', local: 'Praia de Itaúna', faixaEtaria: '7 a 11 anos', idadeMinima: 7, idadeMaxima: 11, vagas: 20, matriculasAbertas: true, documentos: ['identidade', 'atestado-medico'] },
      { nome: 'Iniciantes (12 a 17 anos)', diasSemana: ['quarta', 'sexta'], horario: '8h às 9h30', local: 'Praia de Itaúna', faixaEtaria: '12 a 17 anos', idadeMinima: 12, idadeMaxima: 17, vagas: 20, matriculasAbertas: true, documentos: ['identidade', 'atestado-medico'] },
    ],
  },
  {
    slug: 'volei-de-praia-infantil',
    nome: 'Vôlei de Praia Infantil',
    resumo: 'Treinos de fundamentos e jogos para crianças, na areia da Praia da Vila.',
    descricao: 'Turmas por idade, com foco em coordenação, trabalho em equipe e fundamentos do vôlei de praia.',
    publico: 'Crianças de 8 a 14 anos',
    responsavel: 'Profª Juliana Rocha',
    contatoWhatsapp: '5522999990002',
    icone: 'bola',
    ativo: true,
    turmas: [
      { nome: '8 a 10 anos', diasSemana: ['segunda', 'quarta'], horario: '16h às 17h', local: 'Praia da Vila', faixaEtaria: '8 a 10 anos', idadeMinima: 8, idadeMaxima: 10, vagas: 24, matriculasAbertas: true },
      { nome: '11 a 14 anos', diasSemana: ['terça', 'quinta'], horario: '16h às 17h30', local: 'Praia da Vila', faixaEtaria: '11 a 14 anos', idadeMinima: 11, idadeMaxima: 14, vagas: 24, matriculasAbertas: false },
    ],
  },
  {
    slug: 'ginastica-melhor-idade',
    nome: 'Ginástica na Melhor Idade',
    resumo: 'Alongamento, fortalecimento e caminhada orientada para pessoas a partir de 60 anos.',
    descricao: 'Atividade física leve e acompanhada por profissionais de educação física, em praças e orlas da cidade.',
    publico: 'Pessoas a partir de 60 anos',
    responsavel: 'Prof. Roberto Alves',
    contatoWhatsapp: '5522999990003',
    icone: 'pessoas',
    ativo: true,
    turmas: [
      { nome: 'Orla de Itaúna', diasSemana: ['segunda', 'quarta', 'sexta'], horario: '7h às 8h', local: 'Orla de Itaúna', faixaEtaria: '60+', idadeMinima: 60, idadeMaxima: null, vagas: 40, matriculasAbertas: true },
      { nome: 'Praça de Bacaxá', diasSemana: ['terça', 'quinta'], horario: '7h às 8h', local: 'Praça de Bacaxá', faixaEtaria: '60+', idadeMinima: 60, idadeMaxima: null, vagas: 40, matriculasAbertas: true },
    ],
  },
];
