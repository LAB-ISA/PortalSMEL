# Plano de Engenharia e Arquitetura — Festival de Verão de Saquarema

> [!IMPORTANT]
> Este plano segue o **Modo Plan (Tech Lead Mode)** das suas diretrizes globais e consolida todas as regras de negócio, fluxos (Use Cases), modelagem de dados e arquitetura alinhados a partir dos serviços do Colab (`2025` e `2027`) e das definições da Secretaria Municipal de Esporte e Lazer.

---

## 1. Entendimento & Escopo

### 1.1. O Problema que Estamos Resolvendo
No modelo antigo (Colab), a Secretaria Municipal de Esporte e Lazer enfrentava três gargalos operacionais críticos:
1. **Ausência de controle automático de vagas e fila de espera:** Quando uma categoria lotava, era necessário editar o formulário manualmente para esconder opções e mover excedentes na mão para "Lista de Espera".
2. **Recusa destrutiva e uploads duplicados:** Se 1 único documento estivesse ilegível, a inscrição inteira era cancelada; além disso, quem era capitão precisava enviar RG e comprovante duas vezes (como responsável e como 1º integrante).
3. **Fragmentação de modalidades:** Por falta de automação, 7 modalidades de água/praia (*Surf, Bodyboard, Skimboard, Canoa OC6, SUP, Canoagem de Velocidade, Bodysurf*) acabaram empurradas para o WhatsApp pessoal de coordenadores.

### 1.2. Regras de Negócio (RN) Consolidadas

| Código | Regra de Negócio | Como o Sistema Vai Garantir |
| :--- | :--- | :--- |
| **RN-01** | **Inscrição 100% Gratuita** | Nenhuma etapa de pagamento/PIX. Todas as categorias são gratuitas. |
| **RN-02** | **1 Categoria por Modalidade por Atleta** | Um mesmo CPF **não pode** estar em duas inscrições ativas (nem ocupando vaga, nem em `LISTA_DE_ESPERA`) da **mesma modalidade**, mas **pode** competir em modalidades diferentes (ex: *Vôlei* e *Altinha*). |
| **RN-03** | **Formatos de Equipe (Base 2027: `1`, `2`, `4` e `6`)** | Cada categoria define `tamanhoEquipe` entre `1` e `6`: **Individual** (`1`), **Dupla** (`2`), **Quarteto** (`4` — Altinha) ou **Sexteto** (`6` — Canoa OC6). |
| **RN-04** | **Reserva Imediata de Vaga vs. Lista de Espera + Janela de Horário** | Categorias possuem `inscricoesAbertas` + `inscricoesInicio` e `inscricoesFim` (abertura/fechamento automático para teste e edital). Na transação de envio: se `vagasOcupadas < limiteVagas`, reserva a vaga; se `>= limiteVagas`, entra em `LISTA_DE_ESPERA` (ordenada dinamicamente por `createdAt ASC`). |
| **RN-05** | **Subida Automática da Lista de Espera e Exclusão de Arquivos no Cancelamento** | Quando uma inscrição que ocupava vaga é `CANCELADA` (pelo representante ou pelo gestor), o sistema **apaga fisicamente os arquivos dela do disco (`storage/`)**, mantém apenas o registro leve `CANCELADA` no banco (histórico do protocolo) e promove automaticamente o 1º da `LISTA_DE_ESPERA`. Se o `ADMIN` aumentar o `limiteVagas` no painel, exibe **aviso explícito de confirmação** antes de subir os primeiros da fila. |
| **RN-06** | **Documentos Obrigatórios na Inscrição (Limite 1 MB) + Reaproveitamento do Representante** | Todos os documentos obrigatórios devem ser anexados para concluir a inscrição, limitados a **`1 MB` por arquivo** e **1 único arquivo de `IDENTIDADE`** + **`COMPROVANTE_RESIDENCIA`** por pessoa. Na **Etapa 1**, o Representante preenche seus dados/documentos e marca se **"Faz parte da equipe"**; se marcar, na **Etapa 2** o `Integrante 1` já puxa tudo pronto e reaproveita os arquivos dele sem duplicar upload. Em caso de recusa pelo gestor (`PENDENTE_CORRECAO`), reenvia apenas o arquivo recusado em `/minhas-inscricoes`. *(Obs: `DECLARACAO_CATEGORIA` fica pré-mapeada caso confirmada pela chefia).* |
| **RN-07** | **Cálculo de Idade por Ano (Categoria) vs. Data de Abertura (Menor `< 18`)** | **1) Faixa etária esportiva (`idadeMinima`/`idadeMaxima`, ex: Sub-18, Master 40+):** calculada **pelo ano** (`anoEvento - anoNascimento`; quem completa 18 no ano entra no Sub-18). **2) Exigência de Responsável + `TERMO_MENOR`:** ativa automaticamente se a categoria já for `idadeMaxima < 18` (*Sub 12, Sub 16, Escolinha*) **OU** se a idade exata do atleta na **data de início das inscrições** for `< 18 anos` (pedindo `responsavelNome`, `responsavelCpf`, contato do responsável, `TERMO_MENOR` e `DOC_RESPONSAVEL`). |
| **RN-08** | **Login do Representante (`User` 18+) separado de `AdminUser`** | Apenas maiores de 18 anos criam conta em `users` (`nomeCompleto`, `email` `@unique`, `dataNascimento`, `senha`), com recuperação de senha por e-mail. Isolado da tabela `admin_users` da prefeitura. Toda `Inscricao` tem `userId` obrigatório. |
| **RN-09** | **Marcador de Presença no Dia (`PRESENTE` / `FALTOU`)** | No dia do campeonato, o gestor marca apenas `PRESENTE` ou `FALTOU` na listagem (sem cancelar inscrição nem acionar lista de espera automática no dia). |

### 1.3. Requisitos Funcionais (RF)

#### Módulo do Cidadão / Representante (`User`)
* **RF-01 (Vitrine de Modalidades e Categorias):** Cards das 12 modalidades com filtro/busca, detalhes de data/horário/local/contato e contador de vagas em tempo real por categoria (respeitando `inscricoesInicio`, `inscricoesFim` e `inscricoesAbertas`).
* **RF-02 (Cadastro, Login e Recuperação de Senha por E-mail — `18+`):** Cadastro na tabela `users` (`Nome completo`, `E-mail` único, `Data de nascimento` `>= 18` e `Senha`), login JWT (`USER_JWT_SECRET`) e fluxo *"Esqueci minha senha"* via SMTP (`Nodemailer`).
* **RF-03 (Wizard de Inscrição em 2 Etapas + Upload Anti-Queda):**
  * **Etapa 1 (Representante):** Confirma dados da conta, informa `CPF` e `Telefone`, seleciona `IDENTIDADE` + `COMPROVANTE_RESIDENCIA` (até `1 MB` cada) e marca o checkbox **"Faço parte da equipe"** se for competir.
  * **Etapa 2 (Integrantes `1..N`):** Se marcou o checkbox, `Integrante 1` já vem preenchido e reaproveita os arquivos da Etapa 1. Demais cards pedem `Nome`, `CPF`, `Data de nascimento`, `Telefone de contato` e `E-mail de contato` (no modo menor automático para categorias abaixo de 18 anos — `idadeMaxima < 18`, ex.: Sub-12, Sub-16 — ou quando o atleta tiver `< 18` anos na data de início das inscrições).
  * **Envio técnico em 2 passos:** Envia `POST /api/inscricoes` (JSON leve garantindo vaga e protocolo) seguido imediatamente do envio 1 a 1 dos arquivos selecionados (`PUT /api/inscricoes/:id/documentos`).
* **RF-04 (Área Logada `/minhas-inscricoes`):** Visualização das inscrições do Representante, posição dinâmica na fila, reenvio individual de documento `RECUSADO`, substituição de parceiro de equipe (voltando para análise documental) e cancelamento/desistência.

#### Módulo Administrativo (`AdminUser`)
* **RF-05 (Autenticação e Perfis de Acesso):** Login em `/admin/login` (`admin_users` + `ADMIN_JWT_SECRET`) com `ADMIN` (credenciais fixas na `.env` sincronizadas no boot) e `GESTOR_MODALIDADE` (restrito às suas modalidades).
* **RF-06 (CRUD de Modalidades, Categorias e Gestores):** Gerenciar modalidades, categorias (`tamanhoEquipe` 1..6, `limiteVagas`, `idadeMinima`, `idadeMaxima`, `inscricoesInicio`, `inscricoesFim`, `inscricoesAbertas`) e gestores. Ao aumentar `limiteVagas` havendo fila de espera, exibir **modal de aviso explícito** informando quantas equipes subirão da fila antes de confirmar.
* **RF-07 (Mesa de Avaliação Documental):** Avaliar cada arquivo individualmente (`APROVADO` ou `RECUSADO` com motivo) ou cancelar inscrição (excluindo arquivos físicos do disco e promovendo o 1º da fila).
* **RF-08 (Fila de Espera, Marcador `PRESENTE`/`FALTOU` e Exportação):** Visualizar fila ordenada, marcar `PRESENTE` / `FALTOU` no dia da competição e exportar em **CSV/PDF**.

### 1.4. O Que Fica Expressamente Fora do Escopo (Fase 1)
* **Fora do escopo:** Pagamento / PIX (evento gratuito).
* **Fora do escopo:** Login individual ou convite por e-mail para todos os colegas da equipe (apenas o Representante `18+` possui conta).
* **Fora do escopo:** Disparo de SMS pago. (O chaveamento com sorteio no check-in, placares e modo telão entrou depois: ver `packages/shared-types/src/chaveamento.ts`.)
* **Fora do escopo (por enquanto):** Endereço digitado e **preferência para moradores de Saquarema** na ordenação da fila (fila já preparada sem posição fixa no banco para receber essa regra depois).
* **Fora do escopo (por enquanto):** Tabela de auditoria geral de ações (mantemos apenas `avaliadoPorId` no documento).

---

## 2. Arquitetura & Arquivos

### 2.1. Padrão Arquitetural: Monolito Modular em NestJS (`FestivalVerao-Back`) + Next.js (`FestivalVerao-Front`)

```mermaid
flowchart TB
    subgraph Front["FestivalVerao-Front (Next.js + Tailwind + shadcn/ui + RHF + Zod)"]
        P1["/ (Vitrine de Modalidades)"]
        P2["/login, /cadastro, /recuperar-senha (User 18+)"]
        P3["/modalidades/[slug] (Wizard Etapa 1 Rep + Etapa 2 Equipe)"]
        P4["/minhas-inscricoes (Status, Troca de Atleta e Reenvio de Doc)"]
        P5["/admin/* (Modalidades, Mesa de Aprovação, Fila e Presença)"]
    end

    subgraph Back["FestivalVerao-Back (NestJS + Prisma ORM)"]
        M1["AdminAuthModule\n(AdminUser: Admin .env + Gestor JWT)"]
        M5["UsersModule\n(User 18+: Cadastro, Login e Reset por E-mail)"]
        M6["MailModule\n(Nodemailer SMTP p/ Recuperação de Senha)"]
        M2["ModalidadesModule\n(CRUD Modalidades/Categorias + Vagas)"]
        M3["InscricoesModule\n(Transação de Vagas + Fila Dinâmica + Troca/Cancelamento)"]
        M4["DocumentosModule\n(Upload Privado <= 1MB + Aprovação/Recusa)"]
        PS["PrismaService"]
    end

    DB[("MySQL\n(Banco de Dados)")]
    FS[("Storage Privado\n(/storage/documentos)")]

    Front <-->|"REST API (JSON + Upload 1 a 1 <= 1MB)"| Back
    M1 & M5 & M2 & M3 & M4 --> PS
    M5 --> M6
    PS <--> DB
    M4 & M3 <--> FS
```

### 2.2. Estrutura de Pastas Planejada

```text
festival-verao/
├── FestivalVerao-Back/                  # API Backend (NestJS + Prisma + MySQL)
│   ├── prisma/
│   │   ├── schema.prisma                # Modelagem consolidada das 7 tabelas
│   │   └── seed.ts                      # Popula as 12 modalidades, 54 categorias e admin
│   ├── storage/                         # Pasta PRIVADA (arquivos <= 1MB; limpos ao cancelar)
│   └── src/
│       ├── main.ts                      # ValidationPipe global, Helmet, CORS, Swagger e logs
│       ├── app.module.ts                # Conecta todos os módulos abaixo
│       ├── prisma/                      # Conexão única com o banco MySQL
│       ├── common/                      # Validador CPF, cálculo de idade, constantes e guards
│       ├── mail/                        # Envio de e-mail (recuperação de senha via Nodemailer)
│       ├── admin-auth/                  # Login Admin Geral (bootstrap .env) e Gestores (RBAC)
│       ├── users/                       # Cadastro/Login/Reset do Representante 18+
│       ├── modalidades/                 # Listagem pública + CRUD Admin (com aviso de fila)
│       ├── inscricoes/                  # Criação em transação, fila dinâmica, troca, presença e cancelamento
│       └── documentos/                  # Upload privado <= 1MB (Magic Bytes) e avaliação individual
│
└── FestivalVerao-Front/                 # Interface Web (Next.js App Router + Tailwind + shadcn/ui)
    └── src/
        ├── app/
        │   ├── page.tsx                 # Vitrine de Modalidades
        │   ├── login/page.tsx           # Login / Cadastro / Esqueci a Senha (User 18+)
        │   ├── modalidades/[slug]/      # Detalhes + Wizard de Inscrição (Etapa 1 e Etapa 2)
        │   ├── minhas-inscricoes/       # Gestão pelo Representante
        │   └── admin/                   # Login, Dashboard, Modalidades e Mesa de Avaliação
        ├── components/                  # Componentes compartilhados (@/components/ui/)
        └── services/                    # Clientes da API NestJS
```

### 2.3. Modelagem do Banco de Dados (`schema.prisma`)

```mermaid
erDiagram
    AdminUser ||--o{ Modalidade : "coordena (GESTOR_MODALIDADE)"
    Modalidade ||--|{ Categoria : "possui"
    User ||--o{ Inscricao : "é dono / representante"
    Categoria ||--o{ Inscricao : "recebe"
    Inscricao ||--|{ IntegranteInscricao : "composta por (1 a 6)"
    Inscricao ||--o{ DocumentoInscricao : "possui docs"
    IntegranteInscricao ||--o{ DocumentoInscricao : "vincula docs do atleta"

    AdminUser {
        string id PK
        string nome
        string email UK
        string passwordHash
        enum role "ADMIN | GESTOR_MODALIDADE"
        boolean ativo
    }

    User {
        string id PK
        string nomeCompleto
        string email UK "Único no login"
        string passwordHash
        date dataNascimento "Validado >= 18 anos"
        string resetPasswordTokenHash "SHA-256 temporário (opcional)"
        datetime resetPasswordExpiresAt
        boolean ativo
    }

    Modalidade {
        string id PK
        string nome
        string slug UK
        string local
        string dataResumo
        string horarioResumo
        string contatoNome
        string contatoWhatsapp
        string coordenadorId FK
        boolean ativa
    }

    Categoria {
        string id PK
        string modalidadeId FK
        string nome
        string slug UK
        int tamanhoEquipe "1, 2, 4 ou 6 (base 2027)"
        int limiteVagas
        int idadeMinima "Calculada por ano (opcional)"
        int idadeMaxima "Calculada por ano (se < 18, form abre modo menor)"
        datetime dataHoraInicio
        datetime inscricoesInicio "Abertura automática (opcional)"
        datetime inscricoesFim "Fechamento automático (opcional)"
        boolean inscricoesAbertas
    }

    Inscricao {
        string id PK
        string protocolo UK "Ex: FV2027-00142"
        string userId FK "Representante dono"
        string categoriaId FK
        boolean representanteNaEquipe "Se true, Integrante 1 reaproveita Rep"
        string representanteCpf "CPF informado na Etapa 1"
        string representanteTelefone "Telefone informado na Etapa 1"
        string nomeEquipe "Opcional p/ Dupla, Obrigatório p/ Quarteto/Sexteto"
        enum status "PENDENTE_DOCUMENTOS | PENDENTE_ANALISE | PENDENTE_CORRECAO | CONFIRMADA | LISTA_DE_ESPERA | CANCELADA"
        string motivoCancelamento "Preenchido se CANCELADA"
        enum presencaDia "PENDENTE | PRESENTE | FALTOU"
        datetime createdAt "Ordena a Lista de Espera"
    }

    IntegranteInscricao {
        string id PK
        string inscricaoId FK
        int ordem "1..6"
        string nomeCompleto
        string cpf "Único na inscrição e na modalidade"
        date dataNascimento
        string telefoneContato "Sem @unique (do responsável se menor)"
        string emailContato "Sem @unique (do responsável se menor)"
        boolean isMenorIdade "True se categoria Sub-18 ou < 18 no início das inscrições"
        string responsavelNome "Obrigatório se isMenorIdade"
        string responsavelCpf "Obrigatório se isMenorIdade"
    }

    DocumentoInscricao {
        string id PK
        string inscricaoId FK
        string integranteId FK "Null quando for doc do Representante externo"
        string alvoChave "REPRESENTANTE ou integranteId (garante UNIQUE no MySQL)"
        enum tipo "IDENTIDADE | COMPROVANTE_RESIDENCIA | TERMO_MENOR | DOC_RESPONSAVEL | DECLARACAO_CATEGORIA"
        string caminhoArquivo "Excluído do disco caso inscrição vire CANCELADA"
        int tamanhoBytes "Máximo 1.048.576 bytes (1 MB)"
        enum status "PENDENTE | APROVADO | RECUSADO"
        string motivoRecusa
        string avaliadoPorId
    }
```

---

## 3. Segurança & Boundaries (Security-First)

1. **Armazenamento Privado, Limite de `1 MB` e Expurgo no Cancelamento (LGPD):**
   * Arquivos gravados em `storage/documentos/` (fora de `/public`) com nome `UUID`, validação de *Magic Bytes* (JPG, PNG, WEBP, PDF) e trava estrita de **`1 MB`** (`1.048.576 bytes`).
   * Leitura/substituição permitida apenas ao `ADMIN`, ao `GESTOR_MODALIDADE` dono da modalidade ou ao `User` dono da inscrição (`inscricao.userId === req.user.id`).
   * Ao cancelar uma inscrição (`CANCELADA`), os arquivos físicos são removidos imediatamente do disco.
2. **Isolamento Total `admin_users` vs `users`:**
   * Segredos JWT separados (`ADMIN_JWT_SECRET` vs `USER_JWT_SECRET`). `ADMIN` geral sincronizado da `.env` no boot com `bcrypt`.
3. **Zero-Trust e Cálculo de Idade no Servidor:**
   * `ValidationPipe` global (`whitelist: true`, `forbidNonWhitelisted: true`), validação de dígitos de CPF, cálculo no servidor tanto da idade esportiva por ano quanto da menoridade na data de início das inscrições.
4. **Transação Atômica contra Race Condition de Vagas:**
   * Contagem de vagas, criação da inscrição e promoção da `LISTA_DE_ESPERA` executam com bloqueio da linha da `Categoria` dentro de `prisma.$transaction`.
5. **Autenticação e Recuperação de Senha Seguras:**
   * Mensagens idênticas contra enumeração de e-mails, *dummy hash* para tempo constante, token de reset salvo apenas como hash SHA-256 com expiração curta (30 min) e `@nestjs/throttler` contra força bruta.

---

## 4. Decisões Técnicas & Trade-offs

| Decisão | Escolha Adotada | Alternativa Descartada | Trade-off (Custo / Limitação) |
| :--- | :--- | :--- | :--- |
| **Arquitetura NestJS** | **Monolito Modular por Domínio** (`users/`, `admin-auth/`, `modalidades/`, `inscricoes/`, `documentos/`) | Camadas Horizontais do `ApaixoneSe-Back` | Service conversa direto com `PrismaService`, cortando 60% de arquivos repetitivos. |
| **Upload na Inscrição** | **Obrigatório na UI (<= 1 MB, 1 doc de identidade) com envio técnico em 2 passos** (JSON + uploads 1 a 1) | Upload opcional na largada ou `FormData` único pesado | Evita vagas fantasmas sem documentos e impede perder a vaga caso o 4G oscile durante o envio de um arquivo. |
| **Cancelamento** | **Apaga arquivos físicos do disco + mantém linha leve `CANCELADA` no MySQL** | `DELETE` total da linha no banco | Ocupa bytes mínimos de texto no MySQL, mas preserva histórico do protocolo contra reclamações de "inscrição sumiu". |

---

## 5. Casos de Uso Consolidados (Use Cases)

* **UC-01 (Vitrine Pública):** Visitante consulta modalidades, locais, horários e vagas disponíveis/fila em tempo real (considerando `inscricoesAbertas` e janela `inscricoesInicio`/`inscricoesFim`).
* **UC-02 (Conta do Representante 18+ e Recuperação de Senha):** Cidadão `>= 18 anos` cria conta (`Nome, E-mail, Data de nascimento, Senha`), faz login e pode recuperar senha por e-mail.
* **UC-03 (Inscrição em 2 Etapas):**
  * *Etapa 1:* Representante informa CPF, Telefone, seleciona RG + Comprovante (`<= 1 MB`) e marca se *"Faz parte da equipe"*.
  * *Etapa 2:* Preenche integrantes (`1..6`), reaproveitando tudo no `Integrante 1` se marcou o check. Categorias abaixo de 18 anos (`idadeMaxima < 18`, ex.: Sub-12, Sub-16) já abrem no padrão de menor; nas demais categorias (incluindo Sub-18 e mistas), o modo menor ativa se o atleta tiver `< 18 anos` na data de início das inscrições. Valida faixa da categoria pelo ano, trava CPF repetido na modalidade (`RN-02`), reserva vaga ou envia para `LISTA_DE_ESPERA` e sobe os documentos obrigatórios.
* **UC-04 (Minhas Inscrições e Correção de Documento):** Representante acompanha status/fila e substitui individualmente qualquer arquivo marcado como `RECUSADO` (voltando a inscrição para `PENDENTE_ANALISE`).
* **UC-05 (Troca de Integrante ou Cancelamento pelo Representante):** Enquanto inscrições abertas, o Representante pode substituir um integrante da equipe (voltando para análise documental) ou cancelar a inscrição (apagando arquivos do disco e promovendo o 1º da fila).
* **UC-06 (Login Admin e Escopo por Modalidade):** `ADMIN` (bootstrap `.env`) acessa tudo; `GESTOR_MODALIDADE` acessa apenas suas modalidades.
* **UC-07 (CRUD de Modalidades/Categorias com Aviso de Fila):** `ADMIN` edita categorias, janelas de horário e vagas. Se aumentar `limiteVagas` havendo inscritos em `LISTA_DE_ESPERA`, o painel exige **confirmação explícita em aviso** antes de promover automaticamente os primeiros da fila.
* **UC-08 (Mesa Avaliadora de Documentos):** Gestor aprova/recusa cada arquivo (`100% aprovados -> CONFIRMADA`; `1+ recusado -> PENDENTE_CORRECAO`) ou cancela a inscrição.
* **UC-09 (Promoção Automática da Lista de Espera):** Ao abrir vaga (cancelamento ou aumento confirmado de limite), o 1º da `LISTA_DE_ESPERA` (`ORDER BY createdAt ASC`) assume a vaga automaticamente.
* **UC-10 (Presença no Dia e Exportação):** Exportação em CSV/PDF e marcação simples `PRESENTE` / `FALTOU` no dia da competição (sem cancelar nem rodar fila).

---

## 6. Roteiro de Construção Passo a Passo

1. **Fase 1 — Atualizar `schema.prisma` e Migrations:** Aplicar a modelagem final das 7 tabelas (`AdminUser`, `User`, `Modalidade`, `Categoria`, `Inscricao`, `IntegranteInscricao`, `DocumentoInscricao`) no MySQL e atualizar o `seed.ts`.
2. **Fase 2 — `UsersModule` + `MailModule` + `InscricoesModule`:** Cadastro/login/reset de senha do Representante `18+` e motor transacional de inscrições, fila dinâmica, troca de integrante e cancelamento com expurgo de arquivos.
3. **Fase 3 — `AdminAuthModule` + CRUD Modalidades + `DocumentosModule`:** Login Admin/Gestor, CRUD de categorias (com promoção da fila no aumento de vagas) e upload privado `<= 1 MB` + mesa de aprovação/recusa.
4. **Fase 4 — Frontend Público e Área do Representante (Next.js):** Vitrine, Login/Cadastro/Reset, Wizard de Inscrição (Etapa 1 + Etapa 2) e `/minhas-inscricoes`.
5. **Fase 5 — Frontend Painel Administrativo (Next.js):** Gestão de modalidades/vagas (com aviso explícito de fila), mesa rápida de avaliação documental, presença (`PRESENTE`/`FALTOU`) e exportação.
