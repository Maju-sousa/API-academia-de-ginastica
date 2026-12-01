import { version } from '../config/version.js';

// openapi 3.1 contract served at /docs (swagger ui) and /docs/openapi.json
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const res = (name: string) => ({ $ref: `#/components/responses/${name}` });
const json = (schema: object) => ({ content: { 'application/json': { schema } } });
const data = (schema: object) => json({ type: 'object', properties: { data: schema } });
const page = (item: string) => json({
  type: 'object',
  properties: { data: { type: 'array', items: ref(item) }, meta: ref('PageMeta') },
});
const uuidParam = (name: string, where = 'path') => ({
  name, in: where, required: where === 'path', schema: { type: 'string', format: 'uuid' },
});
const pagination = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
];
const secured = [{ bearerAuth: [] }];
const errors = (...codes: number[]) => Object.fromEntries(codes.map((c) => [c, res(String(c))]));

const exercise = {
  type: 'object',
  required: ['name', 'sets', 'reps'],
  properties: {
    name: { type: 'string', maxLength: 100, example: 'Agachamento livre' },
    sets: { type: 'integer', minimum: 1, maximum: 20, example: 4 },
    reps: { type: 'integer', minimum: 1, maximum: 200, example: 10 },
    load: { type: 'number', minimum: 0, maximum: 1000, example: 60 },
  },
};

export const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'Start Life API',
    version,
    description:
      'API RESTful para gestão de academia de ginástica — Trabalho Final de Programação para a Web II (UFPI/CSHNB).\n\n'
      + 'Use `POST /auth/login` com um usuário do seed, copie o `accessToken` e clique em **Authorize**.',
  },
  servers: [{ url: '/api/v1', description: 'Mesma origem (via Nginx ou API direta)' }],
  tags: [
    { name: 'Auth', description: 'Cadastro e login' },
    { name: 'Users', description: 'Equipe (ADMIN e TRAINER) — somente ADMIN' },
    { name: 'Members', description: 'Cadastro e consulta de membros' },
    { name: 'Workouts', description: 'Treinos (com cache Redis)' },
    { name: 'Check-ins', description: 'Registro e consulta de frequência' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            required: ['code', 'message', 'requestId'],
            properties: {
              code: { type: 'string', example: 'BAD_REQUEST' },
              message: { type: 'string', example: 'Dados de entrada inválidos' },
              details: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    location: { type: 'string', example: 'body' },
                    field: { type: 'string', example: 'email' },
                    message: { type: 'string', example: 'E-mail inválido' },
                  },
                },
              },
              requestId: { type: 'string', format: 'uuid' },
            },
          },
        },
      },
      PageMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 20 },
          total: { type: 'integer', example: 42 },
          totalPages: { type: 'integer', example: 3 },
        },
      },
      Role: { type: 'string', enum: ['ADMIN', 'TRAINER', 'MEMBER'] },
      MemberStatus: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'] },
      WorkoutFocus: { type: 'string', enum: ['FULL_BODY', 'LOWER', 'UPPER', 'ARMS_CORE'], description: 'Grupo muscular principal' },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Ana Souza' },
          email: { type: 'string', format: 'email', example: 'ana@startlife.dev' },
          role: ref('Role'),
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Session: {
        type: 'object',
        properties: { user: ref('User'), accessToken: { type: 'string', description: 'JWT HS256, 15 min' } },
      },
      Member: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          userId: { type: 'string', format: 'uuid' },
          phone: { type: ['string', 'null'], example: '(89) 99999-0000' },
          birthDate: { type: ['string', 'null'], format: 'date' },
          status: ref('MemberStatus'),
          user: {
            type: 'object',
            properties: { id: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' } },
          },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Exercise: exercise,
      Workout: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          title: { type: 'string', example: 'Treino A — Inferiores' },
          description: { type: ['string', 'null'] },
          exercises: { type: 'array', items: ref('Exercise') },
          focus: ref('WorkoutFocus'),
          memberId: { type: 'string', format: 'uuid' },
          trainerId: { type: 'string', format: 'uuid' },
          trainer: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } } },
          member: { type: 'object', properties: { id: { type: 'string' }, user: { type: 'object' } } },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      CheckIn: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          memberId: { type: 'string', format: 'uuid' },
          recordedById: { type: ['string', 'null'], format: 'uuid' },
          member: { type: 'object', properties: { id: { type: 'string' }, user: { type: 'object' } } },
          recordedBy: {
            type: ['object', 'null'],
            properties: { id: { type: 'string' }, name: { type: 'string' }, role: ref('Role') },
          },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
    },
    responses: {
      400: { description: 'Entrada inválida', ...json(ref('Error')) },
      401: { description: 'Token ausente, inválido ou expirado', ...json(ref('Error')) },
      403: { description: 'Papel ou dono do recurso sem permissão', ...json(ref('Error')) },
      404: { description: 'Recurso não encontrado', ...json(ref('Error')) },
      409: { description: 'Conflito (e-mail já cadastrado, check-in repetido)', ...json(ref('Error')) },
      429: { description: 'Limite de requisições excedido', ...json(ref('Error')) },
    },
  },
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Cadastro público (sempre cria um MEMBER)',
        requestBody: json({
          type: 'object',
          required: ['name', 'email', 'password'],
          properties: {
            name: { type: 'string', example: 'Ana Souza' },
            email: { type: 'string', format: 'email', example: 'ana@email.com' },
            password: { type: 'string', minLength: 8, maxLength: 128, example: 'uma senha longa qualquer' },
          },
        }),
        responses: { 201: { description: 'Criado', ...data(ref('Session')) }, ...errors(400, 409, 429) },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login (retorna o JWT)',
        requestBody: json({
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email', example: 'admin@startlife.dev' },
            password: { type: 'string', example: 'startlife-admin-123' },
          },
        }),
        responses: { 200: { description: 'OK', ...data(ref('Session')) }, ...errors(400, 401, 429) },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Usuário autenticado',
        security: secured,
        responses: { 200: { description: 'OK', ...data(ref('User')) }, ...errors(401, 404) },
      },
    },
    '/users': {
      get: {
        tags: ['Users'],
        summary: 'Lista usuários',
        security: secured,
        parameters: [...pagination, { name: 'role', in: 'query', schema: ref('Role') }],
        responses: { 200: { description: 'OK', ...page('User') }, ...errors(400, 401, 403) },
      },
      post: {
        tags: ['Users'],
        summary: 'Cria um ADMIN ou TRAINER',
        security: secured,
        requestBody: json({
          type: 'object',
          required: ['name', 'email', 'password', 'role'],
          properties: {
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
            role: { type: 'string', enum: ['ADMIN', 'TRAINER'] },
          },
        }),
        responses: { 201: { description: 'Criado', ...data(ref('User')) }, ...errors(400, 401, 403, 409) },
      },
    },
    '/members': {
      get: {
        tags: ['Members'],
        summary: 'Lista membros (ADMIN, TRAINER)',
        security: secured,
        parameters: [
          ...pagination,
          { name: 'status', in: 'query', schema: ref('MemberStatus') },
          { name: 'search', in: 'query', description: 'Nome ou e-mail', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'OK', ...page('Member') }, ...errors(400, 401, 403) },
      },
      post: {
        tags: ['Members'],
        summary: 'Cadastra membro (ADMIN)',
        security: secured,
        requestBody: json({
          type: 'object',
          required: ['name', 'email', 'password'],
          properties: {
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
            phone: { type: ['string', 'null'] },
            birthDate: { type: ['string', 'null'], format: 'date' },
          },
        }),
        responses: { 201: { description: 'Criado', ...data(ref('Member')) }, ...errors(400, 401, 403, 409) },
      },
    },
    '/members/me': {
      get: {
        tags: ['Members'],
        summary: 'Perfil do membro logado (MEMBER)',
        security: secured,
        responses: { 200: { description: 'OK', ...data(ref('Member')) }, ...errors(401, 403) },
      },
    },
    '/members/{id}': {
      get: {
        tags: ['Members'],
        summary: 'Detalhe (MEMBER só o próprio)',
        security: secured,
        parameters: [uuidParam('id')],
        responses: { 200: { description: 'OK', ...data(ref('Member')) }, ...errors(400, 401, 403, 404) },
      },
      patch: {
        tags: ['Members'],
        summary: 'Atualiza (MEMBER: telefone e nascimento; ADMIN: também status)',
        security: secured,
        parameters: [uuidParam('id')],
        requestBody: json({
          type: 'object',
          properties: {
            phone: { type: ['string', 'null'] },
            birthDate: { type: ['string', 'null'], format: 'date' },
            status: { ...ref('MemberStatus'), description: 'Somente ADMIN' },
          },
        }),
        responses: { 200: { description: 'OK', ...data(ref('Member')) }, ...errors(400, 401, 403, 404) },
      },
    },
    '/workouts': {
      get: {
        tags: ['Workouts'],
        summary: 'Lista treinos (cache 60 s; escopo por papel)',
        security: secured,
        parameters: [
          ...pagination,
          uuidParam('memberId', 'query'),
          { name: 'search', in: 'query', description: 'Título do treino ou nome do aluno', schema: { type: 'string' } },
          { name: 'focus', in: 'query', schema: ref('WorkoutFocus') },
        ],
        responses: { 200: { description: 'OK', ...page('Workout') }, ...errors(400, 401, 403) },
      },
      post: {
        tags: ['Workouts'],
        summary: 'Cria treino para um membro (ADMIN, TRAINER)',
        security: secured,
        requestBody: json({
          type: 'object',
          required: ['title', 'memberId'],
          properties: {
            title: { type: 'string' },
            description: { type: ['string', 'null'] },
            memberId: { type: 'string', format: 'uuid' },
            focus: ref('WorkoutFocus'),
            exercises: { type: 'array', maxItems: 50, items: ref('Exercise') },
          },
        }),
        responses: { 201: { description: 'Criado', ...data(ref('Workout')) }, ...errors(400, 401, 403, 404) },
      },
    },
    '/workouts/{id}': {
      get: {
        tags: ['Workouts'],
        summary: 'Detalhe do treino (cache 60 s)',
        security: secured,
        parameters: [uuidParam('id')],
        responses: { 200: { description: 'OK', ...data(ref('Workout')) }, ...errors(400, 401, 403, 404) },
      },
      patch: {
        tags: ['Workouts'],
        summary: 'Atualiza (ADMIN ou trainer autor) — invalida o cache',
        security: secured,
        parameters: [uuidParam('id')],
        requestBody: json({
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: ['string', 'null'] },
            focus: ref('WorkoutFocus'),
            exercises: { type: 'array', items: ref('Exercise') },
          },
        }),
        responses: { 200: { description: 'OK', ...data(ref('Workout')) }, ...errors(400, 401, 403, 404) },
      },
      delete: {
        tags: ['Workouts'],
        summary: 'Remove (ADMIN ou trainer autor) — invalida o cache',
        security: secured,
        parameters: [uuidParam('id')],
        responses: { 204: { description: 'Removido' }, ...errors(400, 401, 403, 404) },
      },
    },
    '/check-ins': {
      get: {
        tags: ['Check-ins'],
        summary: 'Lista check-ins (MEMBER só os próprios)',
        security: secured,
        parameters: [
          ...pagination,
          uuidParam('memberId', 'query'),
          { name: 'from', in: 'query', description: 'AAAA-MM-DD ou ISO 8601', schema: { type: 'string' } },
          { name: 'to', in: 'query', description: 'AAAA-MM-DD ou ISO 8601', schema: { type: 'string' } },
          { name: 'search', in: 'query', description: 'Nome ou e-mail do aluno (equipe)', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'OK', ...page('CheckIn') }, ...errors(400, 401, 403) },
      },
      post: {
        tags: ['Check-ins'],
        summary: 'Registra presença (MEMBER: a própria; equipe: informa memberId)',
        security: secured,
        requestBody: json({
          type: 'object',
          properties: { memberId: { type: 'string', format: 'uuid', description: 'Obrigatório para ADMIN/TRAINER' } },
        }),
        responses: { 201: { description: 'Criado', ...data(ref('CheckIn')) }, ...errors(400, 401, 403, 404, 409) },
      },
    },
  },
};
