// Notícias de exemplo (copiadas de apps/frontend/src/lib/dados.ts). Só para desenvolvimento e testes de tela.
import { DadosNoticia } from '../semear';

export const NOTICIAS_EXEMPLO: DadosNoticia[] = [
  {
    slug: 'inscricoes-festival-de-verao-2027',
    titulo: 'Abertas as inscrições para o Festival de Verão 2027',
    data: '2026-12-01',
    resumo: 'Surf, futevôlei, vôlei de praia, beach tennis e outras provas, de 9 a 31 de janeiro. Inscrição gratuita.',
    paragrafos: [
      'A Secretaria de Esporte e Lazer abriu as inscrições para o Festival de Verão Saquarema 2027, com provas de 9 a 31 de janeiro nas praias da cidade.',
      'As inscrições são gratuitas e vão até 20 de dezembro. Cada modalidade tem vagas limitadas; quando a categoria lota, a inscrição entra na lista de espera.',
    ],
    eventoSlug: 'festival-de-verao-2027',
    publicada: true,
  },
  {
    slug: 'resultado-copa-de-futsal-2026',
    titulo: 'Bacaxá FC é campeão da Copa Saquarema de Futsal',
    data: '2026-10-26',
    resumo: 'A final no Ginásio de Bacaxá reuniu mais de 800 torcedores. Veja a classificação completa.',
    paragrafos: [
      'O Bacaxá FC venceu a Unidos de Itaúna na final da Copa Saquarema de Futsal 2026, disputada no Ginásio Poliesportivo de Bacaxá.',
      'Na categoria Sub-17, o título ficou com a Escolinha Saquá. A classificação completa está na página de resultados.',
    ],
    eventoSlug: 'copa-de-futsal-2026',
    publicada: true,
  },
  {
    slug: 'novas-turmas-escolinha-de-surf',
    titulo: 'Escolinha de Surf abre nova turma para adolescentes',
    data: '2026-11-18',
    resumo: 'A nova turma, para jovens de 12 a 17 anos, tem aulas às quartas e sextas na Praia de Itaúna.',
    paragrafos: [
      'A Escolinha de Surf ganhou uma turma para adolescentes de 12 a 17 anos, com aulas às quartas e sextas, das 8h às 9h30.',
      'As pranchas e lycras são fornecidas pela Secretaria. As matrículas são feitas pelo portal.',
    ],
    eventoSlug: null,
    publicada: true,
  },
  {
    slug: 'corrida-de-saquarema-2027',
    titulo: 'Corrida de Saquarema volta em março de 2027',
    data: '2026-11-05',
    resumo: 'A prova terá percursos de 5 km e 10 km pela orla de Itaúna. Inscrições a partir de fevereiro.',
    paragrafos: [
      'A Corrida de Saquarema acontece em 14 de março de 2027, com largada e chegada no Casarão, na orla de Itaúna.',
      'As inscrições abrem em fevereiro, aqui no portal.',
    ],
    eventoSlug: 'corrida-de-saquarema-2027',
    publicada: true,
  },
];
